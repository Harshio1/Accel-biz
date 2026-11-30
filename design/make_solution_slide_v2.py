"""Slide 4 v2 (ppt/slides/slide3.xml): keep the background and title; rebuild the body as an entry strip,
six matching step cards (number, what the owner does, what the app does, which loss it fixes) and a bottom band.
Usage: python make_solution_v2.py <slide3.xml>"""
import re, sys

P = sys.argv[1]
src = open('arch_head_v6.py', encoding='utf-8').read()
src = src[:src.index('S = []')]
OUT = P
exec(src)
_id[0] = 400
S = []
TINT2, SUB, LINE3, SOFTB = "FDECEA", "6B7280", "E5E7EB", "F8F9FB"

s = open(P, encoding='utf-8').read()
keep = ('Google Shape;59;p14', 'Title')
def drop(m):
    name = re.search(r'name="([^"]*)"', m.group(0)).group(1)
    return m.group(0) if name in keep else ''
s = re.sub(r'<p:(sp|pic|cxnSp)>.*?</p:\1>', drop, s, flags=re.S)

# entry strip
S.append(box("Entry band", 0.50, 1.36, 9.0, 0.42, [], fill=SOFTB, line=None, radius=12000))
S.append(box("Entry tag", 0.58, 1.43, 0.86, 0.28, [[("START", 850, True, WHITE)]], fill=RED, line=None, anchor="ctr", inset=0, radius=50000))
S.append(text("Entry text", 1.56, 1.36, 7.9, 0.42, [[
    ("The owner opens a link on the phone", 950, True, DARK),
    (" from a peer's referral, an agent's WhatsApp or Accel's site.  Wins back ", 900, False, SUB),
    ("270", 900, True, RED), (" \u201ccan't reach them\u201d leads; referrals buy at ", 900, False, SUB),
    ("22% vs 4%", 900, True, RED), (".", 900, False, SUB)]], anchor="ctr"))

steps = [
    ("Advise", "answers 5 questions or types one line", "recommends a bundle, says why", "190", "no time for a visit", "the app replaces the visit"),
    ("Price", "toggles add-ons", "shows one monthly price", "82", "slow, confusing quote", "one price in plain words"),
    ("Agree", "gives consent", "logs the purpose and time", "DPDP", "consent comes first", "required by law, builds trust"),
    ("Verify", "photographs 4 documents", "checks them, names the fix", "73", "paperwork stalls", "the exact fix, no chase call"),
    ("Pay", "confirms and pays by UPI", "creates the order, books install", "10", "payment slips", "pay in the same sitting"),
    ("Track", "opens the status page", "sends WhatsApp updates", "30", "install delays", "live status, a person if stuck"),
]
top, cw, cg = 1.92, 1.42, 0.096
ch, fy = 2.08, 1.33                            # card height; where the "fixes" part starts inside it
for k, (name, owner, app, num, loss, note) in enumerate(steps):
    x = 0.50 + k * (cw + cg)
    S.append(box(f"Card {k + 1}", x, top, cw, ch, [], fill=WHITE, line=LINE3, radius=6000))
    # header: number badge + step name
    i = nid()
    d = 0.26
    S.append(f'<p:sp><p:nvSpPr><p:cNvPr id="{i}" name="Step badge {k + 1}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>'
             f'<p:spPr><a:xfrm><a:off x="{E(x + 0.10)}" y="{E(top + 0.10)}"/><a:ext cx="{E(d)}" cy="{E(d)}"/></a:xfrm>'
             f'<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{RED}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr>'
             f'<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>'
             f'<a:p><a:pPr algn="ctr"/>{run(str(k + 1), 900, True, WHITE)}</a:p></p:txBody></p:sp>')
    S.append(text(f"Step name {k + 1}", x + 0.42, top + 0.08, cw - 0.48, 0.30, [[(name, 1150, True, DARK)]], anchor="ctr"))
    # what each side does
    S.append(text(f"Step body {k + 1}", x + 0.10, top + 0.45, cw - 0.18, 0.80, [
        [("OWNER", 650, True, SUB)], [(owner, 780, False, DARK)],
        [("APP", 650, True, RED)], [(app, 780, False, DARK)]], anchor="t"))
    # what it fixes
    S.append(box(f"Fix {k + 1}", x + 0.05, top + fy, cw - 0.10, ch - fy - 0.05, [], fill=TINT2, line=None, radius=6000))
    S.append(text(f"Fix text {k + 1}", x + 0.12, top + fy + 0.03, cw - 0.24, ch - fy - 0.11, [
        [(num, 1300, True, RED), ("  " + ("lost" if num.isdigit() else ""), 700, True, RED)],
        [(loss, 760, True, DARK)],
        [(note, 720, False, SUB)]], anchor="ctr"))

# bottom band: target, if a check fails, a person steps in
by, bh = 4.10, 0.80
S.append(box("Bottom band", 0.50, by, 9.0, bh, [], fill=SOFTB, line=None, radius=6000))
cols = [("TARGET", [("~10 minutes", 1250, True, RED), (" to a first order, vs 17.6 days and ~3 chase calls today.", 820, False, DARK)]),
        ("IF A CHECK FAILS", [("The exact fix is shown and the owner uploads again. No chase call.", 820, False, DARK)]),
        ("A PERSON STEPS IN", [("Only when needed: fails twice, GST-only add-on, stalled order, or the owner asks. The case arrives pre-filled.", 820, False, DARK)])]
colw = 9.0 / 3
for k, (head, body) in enumerate(cols):
    x = 0.50 + k * colw
    S.append(text(f"Bottom {k}", x + 0.18, by + 0.06, colw - 0.32, bh - 0.12, [[(head, 780, True, RED)], body], anchor="ctr"))
    if k:
        S.append(box(f"Bottom rule {k}", x, by + 0.14, 0.012, bh - 0.28, [], fill=LINE3, line=None, radius=0))

s = s.replace('</p:spTree>', ''.join(S) + '</p:spTree>', 1)
open(P, 'w', encoding='utf-8').write(s)
print('slide 4 rebuilt,', len(S), 'shapes')
