"""Slide 2 v4: the case, Accel and the small-business gap.
AI and DevOps panels on the right, red arrows for the main journey, grey for supporting links."""
import sys
from xml.sax.saxutils import escape

OUT = sys.argv[1]
IN = 914400
DARK, RED, GREY, LINE, BAND, TINT, CHIP, WHITE = "1F2937", "E40000", "6B7280", "D5D9E0", "F4F5F7", "FDECEA", "F2B8B5", "FFFFFF"
_id = [100]


def nid():
    _id[0] += 1
    return _id[0]


def E(v):
    return int(round(v * IN))


import os
FONT = os.environ.get("ARCH_FONT", "Arial")
SCALE = float(os.environ.get("ARCH_SCALE", "1.0"))   # font sizes are multiplied by this (diagram text only)


def run(t, sz, bold=False, color=DARK, italic=False, keep=False):
    sp = ' xml:space="preserve"' if t != t.strip() else ""
    face = "Arial" if keep else FONT
    size = sz if keep else int(round(sz * SCALE / 50.0) * 50)
    return (f'<a:r><a:rPr lang="en-IN" sz="{size}" b="{1 if bold else 0}" i="{1 if italic else 0}" dirty="0"><a:solidFill><a:srgbClr val="{color}"/></a:solidFill>'
            f'<a:latin typeface="{face}"/><a:cs typeface="{face}"/></a:rPr><a:t{sp}>{escape(t)}</a:t></a:r>')


def box(name, x, y, w, h, paras, fill=WHITE, line=LINE, lw=9525, align="ctr", anchor="ctr", inset=0.05, radius=12000):
    i = nid()
    geom = f'<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val {radius}"/></a:avLst></a:prstGeom>'
    fill_xml = f'<a:solidFill><a:srgbClr val="{fill}"/></a:solidFill>' if fill else "<a:noFill/>"
    ln = f'<a:ln w="{lw}"><a:solidFill><a:srgbClr val="{line}"/></a:solidFill></a:ln>' if line else "<a:ln><a:noFill/></a:ln>"
    body = "".join(f'<a:p><a:pPr algn="{align}"/>{"".join(run(*r) for r in p)}</a:p>' for p in paras) if paras else '<a:p><a:endParaRPr lang="en-IN"/></a:p>'
    return (f'<p:sp><p:nvSpPr><p:cNvPr id="{i}" name="{escape(name)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>'
            f'<p:spPr><a:xfrm><a:off x="{E(x)}" y="{E(y)}"/><a:ext cx="{E(w)}" cy="{E(h)}"/></a:xfrm>{geom}{fill_xml}{ln}</p:spPr>'
            f'<p:txBody><a:bodyPr wrap="square" lIns="{E(inset)}" tIns="{E(0.02)}" rIns="{E(inset)}" bIns="{E(0.02)}" anchor="{anchor}"><a:noAutofit/></a:bodyPr>'
            f'<a:lstStyle/>{body}</p:txBody></p:sp>')


def text(name, x, y, w, h, paras, align="l", anchor="ctr"):
    return box(name, x, y, w, h, paras, fill=None, line=None, align=align, anchor=anchor, inset=0)


def arrow(name, x1, y1, x2, y2, both=False, color=GREY, width=15875):
    i = nid()
    flip = (' flipH="1"' if x2 < x1 else "") + (' flipV="1"' if y2 < y1 else "")
    x, y, w, h = min(x1, x2), min(y1, y2), abs(x2 - x1), abs(y2 - y1)
    head = '<a:headEnd type="triangle" w="med" len="sm"/>' if both else ""
    return (f'<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="{i}" name="{escape(name)}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr>'
            f'<p:spPr><a:xfrm{flip}><a:off x="{E(x)}" y="{E(y)}"/><a:ext cx="{E(w)}" cy="{E(h)}"/></a:xfrm>'
            f'<a:prstGeom prst="straightConnector1"><a:avLst/></a:prstGeom>'
            f'<a:ln w="{width}"><a:solidFill><a:srgbClr val="{color}"/></a:solidFill>{head}<a:tailEnd type="triangle" w="med" len="sm"/></a:ln></p:spPr></p:cxnSp>')


def comp(title, tech, ts=850, ks=700):
    return [[(title, ts, True, DARK)], [(tech, ks, False, GREY)]]


S = []
S.append('<p:pic><p:nvPicPr><p:cNvPr id="59" name="Background" title="Submission Inside (1).jpg"/><p:cNvPicPr preferRelativeResize="0"/><p:nvPr/></p:nvPicPr>'
         '<p:blipFill><a:blip r:embed="rId3"><a:alphaModFix/></a:blip><a:stretch><a:fillRect/></a:stretch></p:blipFill>'
         '<p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9144000" cy="5143500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr></p:pic>')
S.append('<p:sp><p:nvSpPr><p:cNvPr id="60" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="713232"/><a:ext cx="8229600" cy="365760"/></a:xfrm>'
         '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>'
         '<a:p><a:pPr algn="l"><a:lnSpc><a:spcPct val="95000"/></a:lnSpc></a:pPr>'
         + run("The case: ", 2200, True, keep=True) + run("Accel and the small-business gap", 2200, True, RED, keep=True) +
         '</a:p></p:txBody></p:sp>')

"""Slide 2 v3: what we found about Accel and what we analysed (case data). Problems are on slide 3."""
TINT2, SOFT, SUB, LINE2, BAR = "FDECEA", "F8F9FB", "6B7280", "E6E9EE", "D1D5DB"


def head(name, x, y, w, t):
    S.append(text(name, x, y, w, 0.2, [[(t, 850, True, RED)]], anchor="t"))


S.append(text("Subtitle", 0.50, 1.10, 9.0, 0.22,
              [[("The real problem: ", 1050, True, RED),
                ("every step needs a salesperson, so it is too slow for owners and too expensive for Accel.", 1050, False, DARK)]], anchor="t"))

# who they are: the four segments
# a soft band behind the customer row sets it apart from the three columns below
S.append(box("Segments band", 0.50, 1.38, 9.0, 0.42, [], fill="EEF0F3", line=None, radius=12000))
S.append(text("Segments head", 0.62, 1.44, 1.45, 0.30, [[("WHO THE", 800, True, RED)], [("CUSTOMERS ARE", 800, True, RED)]], anchor="ctr"))
segs = [("55%", "Micro retail & services"), ("25%", "Professional offices"), ("15%", "Small multi-site"), ("5%", "Small manufacturers")]
sx, sw, sg = 2.08, 1.79, 0.07
for k, (pct, name) in enumerate(segs):
    S.append(box(f"Segment {k}", sx + k * (sw + sg), 1.44, sw, 0.30, [[(pct + "  ", 1100, True, RED), (name, 820, False, DARK)]],
                 fill=TINT2, line=None, align="ctr", anchor="ctr", inset=0.06, radius=50000))

top = 1.90
# 1. about Accel: cards with a red accent bar, a bold heading and the detail underneath
head("About head", 0.50, top, 2.8, "ABOUT ACCEL")
about = [("Strong with big companies", "Accel Business serves large corporates well."),
         ("Weak with small businesses", "A small share of India's 6 crore+ MSMEs."),
         ("Same slow process as big companies", "Even a small shop gets a sales visit, a 3–5 day quote, paper KYC and 10–14 days to install."),
         ("One product at a time", "Separate bills and support, though owners want it all in one.")]
y = top + 0.27
for k, (b, t) in enumerate(about):
    S.append(box(f"About {k}", 0.50, y, 2.80, 0.58, [], fill=SOFT, line=None, radius=6000))
    S.append(box(f"About bar {k}", 0.50, y, 0.05, 0.58, [], fill=RED, line=None, radius=0))
    S.append(text(f"About text {k}", 0.66, y + 0.02, 2.56, 0.54, [[(b, 900, True, DARK)], [(t, 780, False, SUB)]], anchor="ctr"))
    y += 0.63

# 2. the funnel: centred bars that narrow at each stage, number inside, step % beside
fx = 3.50
head("Funnel head", fx, top, 3.2, "THE FUNNEL: 5,000 LEADS, APR–JUN 2026")
stages = [("Leads", 5000, ""), ("Contacted", 3406, "68%"), ("Needs assessed", 1974, "58%"),
          ("Quote accepted", 861, "44%"), ("KYC complete", 588, "68%"), ("Activated", 368, "63%")]
greys = ["E5E7EB", "DDE0E5", "D4D8DE", None, "C9CED6", "BEC4CD"]
cx = fx + 1.02 + 1.05                         # centre line of the funnel
y = top + 0.32
for k, (name, n, pct) in enumerate(stages):
    hot = name == "Quote accepted"
    w = 0.55 + 1.55 * n / 5000                # stylised width: big stages wide, small ones still fit their number
    S.append(text(f"Stage {name}", fx, y, 0.95, 0.27, [[(name, 850, hot, RED if hot else DARK)]], align="r", anchor="ctr"))
    S.append(box(f"Bar {name}", cx - w / 2, y, w, 0.27, [[(f"{n:,}", 950, True, WHITE if hot else DARK)]],
                 fill=RED if hot else greys[k], line=None, anchor="ctr", inset=0, radius=20000))
    if pct:
        S.append(text(f"Pct {name}", cx + w / 2 + 0.06, y, 0.55, 0.27, [[(pct, 800, hot, RED if hot else SUB)]], anchor="ctr"))
    y += 0.38
S.append(text("Funnel note", fx, y + 0.02, 3.2, 0.30,
              [[("Biggest drop: ", 800, True, RED), ("only 44% of assessed leads accept a quote.", 780, False, SUB)]], anchor="t"))

# 3. key findings
kx = 6.95
head("Find head", kx, top, 2.6, "KEY NUMBERS")
tiles = [("7.4%", "of leads become customers"), ("17.6 days", "from lead to go-live"), ("~3", "chase calls per customer"),
         ("₹15,000 vs ₹2,500", "cost to win vs a shop's monthly bill"), ("9.6% vs 2.0%", "buy with GST vs without")]
y = top + 0.27
for k, (big, small) in enumerate(tiles):
    S.append(box(f"Find {k}", kx, y, 2.55, 0.45, [[(big, 1200, True, RED)], [(small, 780, False, SUB)]],
                 fill=TINT2, line=None, align="l", anchor="ctr", inset=0.12, radius=6000))
    y += 0.50


xml = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
       '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
       'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>'
       '<p:nvGrpSpPr><p:cNvPr id="1" name="Shape 58"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
       '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
       + "".join(S) + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>')
open(OUT, "w", encoding="utf-8").write(xml)
print("wrote", OUT, len(S), "parts")
