"""Slide 2 v2: the case only (challenge, context, what to build, key questions, data given).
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
         + run("The case: ", 2200, True, keep=True) + run("Project Udyam Digital", 2200, True, RED, keep=True) +
         '</a:p></p:txBody></p:sp>')

"""Slide 2: the case only (from the Airtel Sync 2026 brief, Project Udyam Digital). No funnel numbers here;
those are the problem, on slide 3."""
TINT2, SOFT, SUB, LINE2 = "FDECEA", "F8F9FB", "6B7280", "E6E9EE"


def head(name, x, y, w, t):
    S.append(text(name, x, y, w, 0.2, [[(t, 850, True, RED)]], anchor="t"))


# one line under the title
S.append(text("Subtitle", 0.50, 1.10, 9.0, 0.22,
              [[("Making small businesses go digital in one sitting", 1050, False, SUB, True),
                ("   ·   Accel Telecom and Accel Business are fictional; all data is synthetic", 900, False, SUB)]], anchor="t"))

# the challenge, in the brief's words
S.append(box("Challenge band", 0.50, 1.42, 9.0, 0.74, [], fill=TINT2, line=None, radius=6000))
S.append(box("Challenge bar", 0.50, 1.42, 0.07, 0.74, [], fill=RED, line=None, radius=0))
S.append(text("Challenge", 0.72, 1.45, 8.6, 0.68, [
    [("THE CHALLENGE", 850, True, RED)],
    [("Design and build a ", 1200, True, DARK), ("digital-first journey", 1200, True, RED),
     (" where a small business owner discovers the right bundle, buys it and gets it activated with minimal human effort: on a phone, in their own language.", 1200, True, DARK)]],
    anchor="ctr"))

top = 2.30
# context
head("Context head", 0.50, top, 2.8, "CONTEXT")
ctx = [("Accel Telecom", " leads India's mobile market; Accel Business serves big corporates well."),
       ("6 crore+ MSMEs", " (kiranas, clinics, CA firms, small factories) are barely reached."),
       ("They need more than a SIM:", " broadband, WhatsApp, email, security, CCTV and POS, from many vendors today.")]
y = top + 0.28
for k, (b, t) in enumerate(ctx):
    S.append(box(f"Ctx {k}", 0.50, y, 2.85, 0.60, [[(b, 900, True, DARK), (t, 900, False, DARK)]],
                 fill=SOFT, line=None, align="l", anchor="ctr", inset=0.10, radius=6000))
    y += 0.68

# what to build: the four required parts
bx = 3.55
head("Build head", bx, top, 3.2, "WHAT TO BUILD")
build = [("Advisor", "GenAI asks a few questions, recommends a bundle in plain words"),
         ("Quote + checkout", "one clear monthly price, add-ons the owner can toggle"),
         ("Smart KYC", "reads documents, checks GSTIN / Udyam, clear consent"),
         ("Tracker", "order status the owner checks instead of calling support")]
cw, ch, g = 1.53, 0.74, 0.08
for k, (t, s) in enumerate(build):
    r, c = divmod(k, 2)
    S.append(box(f"Build {t}", bx + c * (cw + g), top + 0.28 + r * (ch + g), cw, ch,
                 [[(f"{k + 1}  ", 1000, True, RED), (t, 1000, True, DARK)], [(s, 820, False, SUB)]],
                 fill=WHITE, line=LINE2, align="l", anchor="ctr", inset=0.09, radius=6000))
S.append(text("Stretch", bx, top + 0.28 + 2 * (ch + g) + 0.02, 3.2, 0.26,
              [[("Stretch: ", 820, True, RED), ("voice / WhatsApp · partner back-office · lead score", 820, False, SUB)]], anchor="t"))

# the brief's key questions
qx = 6.90
head("Questions head", qx, top, 2.6, "KEY QUESTIONS")
qs = ["Which MSME segments first, and which bundle for each?",
      "How does needs discovery work without a salesperson?",
      "How can KYC be near-instant and DPDP-compliant?",
      "What role for the field force and channel partners?",
      "Which 3–5 metrics define success?"]
y = top + 0.28
for k, q in enumerate(qs):
    S.append(box(f"Q {k + 1}", qx, y, 2.60, 0.36, [[(f"{k + 1}  ", 950, True, RED), (q, 900, False, DARK)]],
                 fill=SOFT, line=None, align="l", anchor="ctr", inset=0.09, radius=6000))
    y += 0.39

# data provided
S.append(text("Data", 0.50, 4.74, 9.0, 0.22, [[
    ("DATA GIVEN   ", 850, True, RED),
    ("25-product catalogue  ·  5,000 SMB leads  ·  mock GSTIN and Udyam registries  ·  47 KYC images  ·  15 advisor tests run live", 850, False, DARK)]],
    anchor="t"))
S.append(text("Source", 0.50, 4.98, 7.6, 0.2, [[
    ("Source: Airtel Sync 2026 case, Project Udyam Digital (YTL Hackathon 2026, Enterprise Track A).", 750, False, SUB, True)]], anchor="t"))
xml = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
       '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
       'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>'
       '<p:nvGrpSpPr><p:cNvPr id="1" name="Shape 58"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
       '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
       + "".join(S) + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>')
open(OUT, "w", encoding="utf-8").write(xml)
print("wrote", OUT, len(S), "parts")
