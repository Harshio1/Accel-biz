"""Slide 6 v2 (ppt/slides/slide5.xml): keep background and title; show all six bundle families the advisor builds,
two rows of three cards, prices from the app's rules engine. Usage: python make_bundles_v2.py <slide5.xml>"""
import re, sys

P = sys.argv[1]
src = open('arch_head_v6.py', encoding='utf-8').read()
src = src[:src.index('S = []')]
OUT = P
exec(src)
_id[0] = 500
S = []
TINT2, SUB, LINE3, SOFTB = "FDECEA", "6B7280", "E5E7EB", "F8F9FB"

s = open(P, encoding='utf-8').read()
keep = ('Google Shape;59;p14', 'Title')
s = re.sub(r'<p:sp>.*?</p:sp>', lambda m: m.group(0) if re.search(r'name="([^"]*)"', m.group(0)).group(1) in keep else '', s, flags=re.S)

rows = [
    ("FOR OFFICES  ·  clinics, CA and law firms, agencies", [
        ("Office Lite", "up to 8 staff", "₹2,222", "Fibre 100 · 2 business SIMs · email for 5", False),
        ("Office Standard", "9 to 15 staff", "₹4,337", "Fibre 300 · 2 SIMs · email for 10 · antivirus", True),
        ("Office Plus", "16+ staff", "₹10,775", "Fibre 1G (or 300) · 3 SIMs · email for 20 · antivirus · 1 TB backup", False)]),
    ("SAME RULES ENGINE  ·  shops, workshops and chains", [
        ("Shop Starter", "shops, salons, one location", "₹1,897", "Fibre 100 · business SIM · POS and UPI billing", False),
        ("Factory Connect", "workshops, small factories", "₹14,036", "Leased line · 3 premium lines · email · antivirus · firewall", False),
        ("Multi-site Pro", "3+ locations, priced per location", "₹28,068", "8 outlets: fibre + 4G backup, a line and POS at each", False)]),
]
cw, cg = (9.0 - 2 * 0.12) / 3, 0.12
y = 1.50
for head, cards in rows:
    S.append(text(f"Row {head[:8]}", 0.50, y, 9.0, 0.22, [[(head.split('  ·  ')[0], 820, True, RED), ("   " + head.split('  ·  ')[1], 820, False, SUB)]], anchor="t"))
    y += 0.26
    for k, (name, who, price, items, hot) in enumerate(cards):
        x = 0.50 + k * (cw + cg)
        S.append(box(f"Card {name}", x, y, cw, 1.30, [], fill=TINT2 if hot else WHITE, line=RED if hot else LINE3,
                     lw=19050 if hot else 9525, radius=6000))
        S.append(text(f"Name {name}", x + 0.16, y + 0.10, cw - 0.32, 0.26, [[(name, 1150, True, DARK)], [(who, 760, False, SUB)]], anchor="t"))
        S.append(text(f"Price {name}", x + 0.16, y + 0.56, cw - 0.32, 0.32, [[(price, 1700, True, RED), ("  /month", 780, False, SUB)]], anchor="ctr"))
        S.append(text(f"Items {name}", x + 0.16, y + 0.90, cw - 0.32, 0.36, [[(items, 800, False, DARK)]], anchor="t"))
    y += 1.30 + 0.16

S.append(text("Footnote", 0.50, y - 0.06, 8.2, 0.22, [[
    ("One monthly price, 12-month contract, low end of the catalogue. Every bundle passes the catalogue rules; GST-only add-ons unlock once GST is verified.",
     760, False, SUB, True)]], anchor="t"))

s = s.replace('</p:spTree>', ''.join(S) + '</p:spTree>', 1)
open(P, 'w', encoding='utf-8').write(s)
print('slide 6 rebuilt,', len(S), 'shapes; bottom at', round(y, 2))
