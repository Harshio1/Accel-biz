"""Slide 3 v2 (ppt/slides/slide2.xml): keep the title and the chart; replace the right-hand text with two number
cards and a conclusion bar, add a chart heading, shorten the caption. Usage: python make_problem_v2.py <slide2.xml>"""
import re, sys

P = sys.argv[1]
# reuse the diagram helpers (box, text, run, colours) without their slide content
src = open('arch_head_v6.py', encoding='utf-8').read()
src = src[:src.index('S = []')]
OUT = P
exec(src)
_id[0] = 300
S = []
TINT2, SUB = "FDECEA", "6B7280"

s = open(P, encoding='utf-8').read()
# drop the old right-hand panel and the old caption
s = re.sub(r'<p:sp><p:nvSpPr><p:cNvPr id="\d+" name="Problems panel"/>.*?</p:sp>', '', s, flags=re.S)
s = re.sub(r'<p:sp><p:nvSpPr><p:cNvPr id="\d+" name="Source"/>.*?</p:sp>', '', s, flags=re.S)
# chart: a little lower, to make room for its heading
s = s.replace('<p:xfrm><a:off x="457200" y="1600200"/><a:ext cx="5212080" cy="3017520"/></p:xfrm>',
              f'<p:xfrm><a:off x="{E(0.50)}" y="{E(1.95)}"/><a:ext cx="{E(5.70)}" cy="{E(3.00)}"/></p:xfrm>')
assert f'y="{E(1.95)}"' in s, 'chart frame not found'

S.append(text("Chart head", 0.50, 1.72, 5.7, 0.22, [[("WHY 4,632 OF 5,000 LEADS WERE LOST", 850, True, RED)]], anchor="t"))
S.append(text("Chart caption", 0.50, 5.00, 5.9, 0.2, [[
    ("Red: ", 780, True, RED), ("the five “not now” moments, 59% of losses.   ", 780, False, SUB),
    ("Grey: ", 780, True, "9CA3AF"), ("price or a cheaper rival, only 13%.", 780, False, SUB)]], anchor="t"))

cx, cw = 6.55, 2.95
LINE3, GREYBAR = "E5E7EB", "E5E7EB"


def val(name, x, y, w, big, small, size=1600, color=RED, align="ctr"):
    S.append(text(name, x, y, w, 0.50, [[(big, size, True, color)], [(small, 760, False, SUB)]], align=align, anchor="ctr"))


# white panel holding both sections
S.append(box("Cost panel", cx, 1.95, cw, 2.40, [], fill=WHITE, line=LINE3, radius=5000))

# 1. too slow for owners: two numbers split by a thin divider
S.append(text("Owners head", cx + 0.15, 2.03, cw - 0.3, 0.2, [[("TOO SLOW FOR OWNERS", 780, True, RED)]], anchor="t"))
half = (cw - 0.30) / 2
val("Owners days", cx + 0.15, 2.27, half, "17.6 days", "to go live")
val("Owners calls", cx + 0.15 + half, 2.27, half, "~3 calls", "to chase the order")
S.append(box("Owners divider", cx + 0.15 + half - 0.005, 2.33, 0.01, 0.38, [], fill=LINE3, line=None, radius=0))
S.append(box("Section line", cx + 0.15, 2.88, cw - 0.30, 0.01, [], fill=LINE3, line=None, radius=0))

# 2. too expensive for Accel: the payback as an equation
S.append(text("Accel head", cx + 0.15, 2.97, cw - 0.3, 0.2, [[("TOO EXPENSIVE FOR ACCEL", 780, True, RED)]], anchor="t"))
ex, ey = cx + 0.10, 3.20
cols = [("₹15,000", "to win one", 0.92), ("÷", "", 0.16), ("₹2,500", "shop pays / mo", 0.86), ("=", "", 0.16), ("6 mo", "to earn back", 0.65)]
for k, (big, small, w) in enumerate(cols):
    if big in ("÷", "="):
        S.append(text(f"Op {k}", ex, ey, w, 0.32, [[(big, 1300, True, SUB)]], align="ctr", anchor="ctr"))
    else:
        val(f"Eq {k}", ex, ey, w, big, small, size=1350, color=DARK if k < 4 else RED)
    ex += w
# payback timeline: month 0 to 6, with the churn warning
ty = 3.85
S.append(box("Timeline bar", cx + 0.15, ty, cw - 0.30, 0.07, [], fill=GREYBAR, line=None, radius=50000))
S.append(box("Timeline fill", cx + 0.15, ty, cw - 0.30, 0.07, [], fill="F2B8B5", line=None, radius=50000))
S.append(box("Timeline end", cx + cw - 0.21, ty - 0.035, 0.14, 0.14, [], fill=RED, line=None, radius=50000))
S.append(text("Timeline start", cx + 0.15, ty + 0.09, 0.9, 0.16, [[("month 0", 700, False, SUB)]], anchor="t"))
S.append(text("Timeline label", cx + 0.9, ty + 0.09, cw - 1.05, 0.16, [[("month 6: break-even", 700, True, DARK)]], align="r", anchor="t"))
S.append(text("Churn note", cx + 0.15, ty + 0.25, cw - 0.3, 0.2, [[("23%", 850, True, RED), (" of micro shops have already left by then.", 800, False, DARK)]], anchor="t"))

# conclusion: light box with a red accent bar
S.append(box("So box", cx, 4.45, cw, 0.50, [], fill=TINT2, line=None, radius=6000))
S.append(box("So bar", cx, 4.45, 0.06, 0.50, [], fill=RED, line=None, radius=0))
S.append(text("So text", cx + 0.18, 4.45, cw - 0.28, 0.50, [[("So Accel cannot profitably serve ", 1000, True, DARK), ("55%", 1000, True, RED),
                                                              (" of the MSME market.", 1000, True, DARK)]], anchor="ctr"))

s = s.replace('</p:spTree>', ''.join(S) + '</p:spTree>', 1)
open(P, 'w', encoding='utf-8').write(s)
print('slide 3 rebuilt,', len(S), 'new shapes')
