"""Build the submission's one-page note from its versioned Markdown source."""
import re
from pathlib import Path
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from xml.sax.saxutils import escape

root = Path(__file__).resolve().parents[1]
text = (root / 'docs/DESIGN_NOTE.md').read_text()
ink, green, muted = HexColor('#183b34'), HexColor('#205d52'), HexColor('#52665f')
body = ParagraphStyle('body', fontName='Helvetica', fontSize=9.7, leading=13.2, textColor=ink, spaceAfter=12, alignment=TA_LEFT)
title = ParagraphStyle('title', parent=body, fontName='Helvetica-Bold', fontSize=24, leading=28, textColor=green, spaceAfter=7)
subtitle = ParagraphStyle('subtitle', parent=body, fontSize=9, leading=12, textColor=muted, spaceAfter=18)
doc = SimpleDocTemplate(str(root / 'docs/DESIGN_NOTE.pdf'), pagesize=A4, leftMargin=42, rightMargin=42, topMargin=36, bottomMargin=34, title='Carefully - design choices, limitations and session cost', author='Nityant Tiwari')
story = [Paragraph('Carefully', title), Paragraph('A conversation with Margaret | Design note | 25 December 2026', subtitle)]
for block in text.split('\n\n')[1:]:
    clean = escape(block.strip()).replace('**', '\x00')
    clean = re.sub(r'\x00(.*?)\x00', r'<b>\1</b>', clean)
    clean = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<link href="\2" color="#205d52">\1</link>', clean)
    story.append(Paragraph(clean, body))
def footer(canvas, doc):
    canvas.setStrokeColor(HexColor('#cdd8d1')); canvas.line(42, 29, A4[0]-42, 29)
    canvas.setFont('Helvetica', 8); canvas.setFillColor(muted); canvas.drawString(42, 18, 'Fictional training prototype - formative feedback, educator review required')
    canvas.drawRightString(A4[0]-42, 18, str(doc.page))
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(root / 'docs/DESIGN_NOTE.pdf')
