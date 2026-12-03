#!/usr/bin/env python3
"""Converte cartoes de ponto em PDF para o TXT de importacao de variaveis do Dominio Folha.

Layout de cada linha (43 posicoes):
  01-02  "10"                       fixo
  03-12  codigo do empregado         10 digitos
  13-18  competencia AAAAMM
  19-22  rubrica                     4 digitos
  23-24  tipo de processo            "11" = folha mensal
  25-33  valor                       9 digitos (horas hh:mm -> hhmm; dias/valores com 2 decimais)
  34-43  codigo da empresa           10 digitos

Uso:
  python3 converter.py cartao1.pdf [cartao2.pdf ...] -o saida.txt [-c config.json]

PDFs sem texto (ex.: gerados por "Microsoft Print to PDF") sao lidos por OCR
(requer pdftoppm e tesseract com idioma "por").
"""
import argparse, json, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HORA = r"-?\d+:\d{2}"


def texto_pdf(caminho):
    texto = subprocess.run(["pdftotext", "-layout", str(caminho), "-"],
                           capture_output=True, text=True, check=True).stdout
    if "Totais de horas" in texto:
        return texto
    # sem camada de texto -> OCR
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp) / "pg"
        subprocess.run(["pdftoppm", "-r", "300", "-png", str(caminho), str(base)],
                       capture_output=True, check=True)
        partes = []
        for png in sorted(Path(tmp).glob("pg*.png")):
            partes.append(subprocess.run(
                ["tesseract", str(png), "-", "-l", "por", "--psm", "4"],
                capture_output=True, text=True, check=True,
                env={"OMP_THREAD_LIMIT": "1", "PATH": "/usr/bin:/bin"}).stdout)
        return "\n".join(partes)


def ler_cartao(texto):
    m = re.search(r"Cart[aã]o Ponto - \d{2}/(\d{2})/(\d{4})", texto)
    if not m:
        raise ValueError("periodo do cartao nao encontrado")
    competencia = m.group(2) + m.group(1)
    matricula = re.search(r"Matr[ií]cula:\s*(\d+)", texto).group(1)
    nome = re.search(r"Empregado:\s*(.+?)\s*\|", texto).group(1).strip()

    bloco = texto.split("Totais de horas", 1)[1]
    totais, pendente, ultimo = {}, None, None
    for linha in bloco.splitlines():
        # remove textos de assinatura que ficam na mesma linha
        linha = re.sub(r"(^|\s+)(\S\s+)?Assinatura.*$", "", linha).strip()
        if not linha:
            continue
        m = re.match(rf"^(.*?)\s+({HORA}|-?\d+)$", linha)
        if linha.startswith("(") and (pendente or ultimo):
            # continuacao de descricao quebrada: "(dias)", "(noturno)"
            par = re.match(r"^(\([^)]*\))\s*(.*)$", linha)
            resto = par.group(2).strip()
            if pendente:
                ultimo = f"{pendente} {par.group(1)}"
                totais[ultimo] = resto if re.fullmatch(rf"{HORA}|-?\d+", resto) else "1"
                pendente = None
            else:
                novo = f"{ultimo} {par.group(1)}"
                totais[novo] = totais.pop(ultimo); ultimo = novo
        elif m and m.group(1).strip():
            ultimo = m.group(1).strip(); totais[ultimo] = m.group(2); pendente = None
        elif re.fullmatch(rf"{HORA}|-?\d+", linha) and pendente:
            # descricao quebrada em varias linhas (ex.: HORA EXTRA 100% NOTURNA / (noturno))
            ultimo = pendente; totais[ultimo] = linha; pendente = None
        else:
            pendente = linha
    # valores negativos (ex.: ATRASO -06:08) entram positivos no Dominio
    totais = {k: v.lstrip("-") for k, v in totais.items()}
    # OCR as vezes perde os ":" (ex.: 225:41 lido como 22541). Eventos em horas
    # (tudo que nao e contagem de dias) com 3+ digitos sem ":" sao reformatados.
    for k, v in totais.items():
        if ":" not in v and len(v) >= 3 and not eh_dias(k):
            totais[k] = f"{v[:-2]}:{v[-2:]}"
    # Faltas de dia inteiro vem em "dias" nos totais; o Dominio recebe em horas.
    # Converte somando as Horas Previstas dos dias marcados como FALTA.
    for chave in list(totais):
        if norm(chave) in ("FALTAS", "FALTA") and ":" not in totais[chave]:
            totais[chave] = horas_falta(texto) or totais[chave]
    return {"competencia": competencia, "matricula": matricula, "nome": nome,
            "totais": totais, "conferencia": conferir(texto, totais)}


def eh_dias(k):
    return "(DIAS)" in norm(k) or norm(k) in ("FALTAS", "FALTA")


def minutos(v):
    h, m = v.lstrip("-").split(":")
    return int(h) * 60 + int(m)


def conferir(texto, totais):
    """Confere cada total em horas com a soma dos lancamentos diarios do cartao."""
    corpo = texto.split("Totais de horas", 1)[0]
    divergencias = []
    for k, v in totais.items():
        if eh_dias(k) or norm(k) in ("HORAS PREVISTAS", "HORAS TRABALHADAS", "SALDO ATUAL"):
            continue
        if ":" not in v:
            divergencias.append(f"{k}: valor sem formato de horas ({v})")
            continue
        diarios = re.findall(re.escape(k) + rf":\s*({HORA})", corpo)
        soma = sum(minutos(d) for d in diarios)
        if norm(k).startswith("FALTA"):
            continue
        if soma != minutos(v):
            divergencias.append(f"{k}: total {v} x soma diaria {soma // 60:02d}:{soma % 60:02d}")
    return divergencias


def horas_falta(texto):
    corpo = texto.split("Totais de horas", 1)[0]
    dias = re.split(r"\n(?=\d{2}/\d{2} )", corpo)
    total = 0
    for d in dias:
        if re.search(r"\sFALTA\s*$", d, re.M):
            m = re.search(r"Horas Previstas:\s*(\d+):(\d{2})", d)
            if m:
                total += int(m.group(1)) * 60 + int(m.group(2))
    return f"{total // 60:02d}:{total % 60:02d}" if total else None


def valor_campo(valor):
    if ":" in valor:
        h, m = valor.split(":")
        return f"{int(h):07d}{int(m):02d}"
    return f"{int(valor) * 100:09d}"  # dias/quantidades com 2 casas decimais


def somar(a, b):
    if ":" in a:
        ha, ma = map(int, a.split(":")); hb, mb = map(int, b.split(":"))
        t = (ha + hb) * 60 + ma + mb
        return f"{t // 60}:{t % 60:02d}"
    return str(int(a) + int(b))


def norm(t):
    import unicodedata
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()
    return re.sub(r"\s+%", "%", " ".join(t.upper().split()))


def _ler(p):
    try:
        return texto_pdf(p)
    except Exception as e:
        return RuntimeError(f"PDF ilegivel ou corrompido: {e.__class__.__name__}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdfs", nargs="+")
    ap.add_argument("-o", "--saida", default="importacao_dominio.txt")
    ap.add_argument("-c", "--config", default=str(Path(__file__).with_name("config.json")))
    a = ap.parse_args()
    cfg = json.loads(Path(a.config).read_text(encoding="utf-8"))
    rubricas = {norm(k): v for k, v in cfg["rubricas"].items()}
    ignorar = {norm(k) for k in cfg["ignorar"]}

    linhas, avisos = [], []
    with ThreadPoolExecutor(max_workers=4) as ex:
        textos = list(ex.map(lambda p: (p, _ler(p)), a.pdfs))
    for pdf, texto in textos:
        try:
            if isinstance(texto, Exception):
                raise texto
            c = ler_cartao(texto)
        except Exception as e:
            avisos.append(f"{Path(pdf).name}: NAO CONVERTIDO ({e})")
            continue
        for d in c["conferencia"]:
            avisos.append(f"{c['nome']}: CONFERIR {d}")
        cod = cfg["empregados"].get(c["matricula"])
        if not cod:
            cod = c["matricula"]
            avisos.append(f"{c['nome']}: matricula {cod} sem de-para em config.json -> usando a propria matricula")
        por_rubrica = {}
        for evento, valor in c["totais"].items():
            if norm(evento) in ignorar:
                continue
            rub = rubricas.get(norm(evento))
            if not rub:
                avisos.append(f"{c['nome']}: evento sem rubrica configurada: '{evento}' = {valor}")
                continue
            por_rubrica[rub] = somar(por_rubrica[rub], valor) if rub in por_rubrica else valor
        print(f"{c['nome']} (matr. {c['matricula']}, comp. {c['competencia']})")
        for rub, valor in por_rubrica.items():
            if valor_campo(valor).strip("0") == "":
                continue
            linhas.append("10" + f"{int(cod):010d}" + c["competencia"] + rub +
                          cfg["tipo_processo"] + valor_campo(valor) + cfg["codigo_empresa"])
            print(f"   rubrica {rub}: {valor}")

    Path(a.saida).write_bytes("\r\n".join(linhas).encode("ascii"))
    print(f"\n{len(linhas)} linha(s) gravadas em {a.saida}")
    for av in avisos:
        print("AVISO:", av, file=sys.stderr)


if __name__ == "__main__":
    main()
