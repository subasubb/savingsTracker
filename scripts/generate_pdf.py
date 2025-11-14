from pathlib import Path
from fpdf import FPDF
import textwrap

md_path = Path('docs/ApplicationGuide.md')
pdf_path = Path('docs/ApplicationGuide.pdf')
lines = md_path.read_text(encoding='utf-8').splitlines()

pdf = FPDF()
pdf.set_auto_page_break(auto=True, margin=15)
pdf.add_page()

base_font = 'Helvetica'

for raw in lines:
    line = raw.strip('\ufeff')
    if not line:
        pdf.ln(5)
        continue
    if line.startswith('### '):
        pdf.set_font(base_font, 'B', 13)
        pdf.multi_cell(0, 8, line[4:])
        pdf.ln(2)
        continue
    if line.startswith('## '):
        pdf.set_font(base_font, 'B', 15)
        pdf.multi_cell(0, 9, line[3:])
        pdf.ln(2)
        continue
    if line.startswith('# '):
        pdf.set_font(base_font, 'B', 18)
        pdf.multi_cell(0, 10, line[2:])
        pdf.ln(4)
        continue
    if line.startswith('- '):
        pdf.set_font(base_font, '', 11)
        wrapped = textwrap.wrap(line[2:], width=95)
        for idx, segment in enumerate(wrapped):
            prefix = '\u2022 ' if idx == 0 else '   '
            pdf.multi_cell(0, 6, prefix + segment)
        continue
    if line[0].isdigit() and line.split('.', 1)[0].isdigit():
        pdf.set_font(base_font, 'B', 11)
        pdf.multi_cell(0, 6, line)
        continue
    pdf.set_font(base_font, '', 11)
    pdf.multi_cell(0, 6, line)

pdf.output(str(pdf_path))
