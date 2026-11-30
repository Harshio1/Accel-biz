"""Slide 5 v13 (final): numbered blocks 1-7 in red; grey layer titles; dotted arrows; Core API row with red outline.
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
         + run("Architecture and tech stack: ", 2200, True, keep=True) + run("built to scale on Azure", 2200, True, RED, keep=True) +
         '</a:p></p:txBody></p:sp>')

# calmer look, same words: lighter lines and rows, softer subtitles, layer names in grey
SOFTLINE, SOFTBAND, SUB, LAYER = "E6E9EE", "F8F9FB", "8A93A0", "4B5563"
OUTLINE = "D5D9E0"   # thin outline around the 5 layer rows and the AI / DevOps panels
BX, BW = 0.50, 7.55          # layer bands
LX, LW = 0.62, 0.95          # layer names inside the band
CX = 1.62                    # components start
CW = BX + BW - 0.10 - CX     # components width
PX, PW = 8.20, 1.30          # AI panel on the right
rows = {"apps": (1.26, 0.56), "edge": (1.96, 0.46), "api": (2.56, 0.80), "data": (3.50, 0.46), "ext": (4.10, 0.42)}
WHAT = {"apps": "who uses it", "edge": "the front gate", "api": "the brain", "data": "stored safely",
        "ext": "partners we call"}   # one line under each layer name: what the layer does
names = {"apps": ("USERS", "+ APPS"), "edge": ("AZURE", "EDGE"), "api": ("CORE", "API"), "data": ("DATA", "in India"),
         "ext": ("INTEGRATIONS", "")}


TAGC = "4B5563"   # concept tags: dark grey italic, so red stays for the journey and the stars


def title_runs(t, size):
    """A trailing * (added at scale) is drawn in red."""
    if t.endswith("*"):
        return [(t[:-1], size, True, DARK), ("*", size + 150, True, RED)]
    return [(t, size, True, DARK)]


def comp2(title, sub, ts=950, ks=780, tag=None):
    p = [title_runs(title, ts), [(sub, ks, False, SUB)]]
    if tag:
        p.append([(tag, 720, True, RED)])
    return p


for key, (y, h) in rows.items():
    fill = "FEF6F5" if key == "api" else SOFTBAND   # very light pink for the Core API row
    S.append(box(f"Band {key}", BX, y - 0.04, BW, h + 0.08, [], fill=fill, line=RED if key == "api" else None, lw=19050, radius=8000))
    a, b = names[key]
    name1 = (a + " " + b).strip()              # the layer name on one line, e.g. "USERS + APPS"
    S.append(text(f"Layer {key}", LX, y, CX - LX - 0.03, h, [[(name1, 800, True, LAYER)]]
                  + [[(WHAT[key], 680, False, SUB, True)]]))


def row(key, items, widths=None, gap=0.08, ts=950, ks=780):
    y, h = rows[key]
    n = len(items)
    ws = widths or [(CW - gap * (n - 1)) / n] * n
    x = CX
    for it, w in zip(items, ws):
        t, k = it[0], it[1]
        tag = it[2] if len(it) > 2 else None
        S.append(box(f"{key} {t}", x, y, w, h, comp2(t, k, ts, ks, tag=tag), line=SOFTLINE, inset=0.03))
        x += w + gap


row("apps", [("Customer app", "Android app + web link", "HTTPS · REST · offline outbox · auto-retry"),
             ("Company console", "live updates", "WebSocket · live push")], widths=[3.60, 2.65])
row("edge", [("Front Door + WAF*", "edge, bot protection"), ("Static Web Apps", "hosts app + console"),
             ("Sign-in", "owner OTP · staff Entra ID"), ("Web PubSub", "live to the console")])

# core API: one red-bordered box with its four parts
ay, ah = rows["api"]
# no inner box: the API title and its 4 parts sit straight on the Core API row (the red outline marks it)
S.append(text("API name", CX + 0.12, ay + 0.03, CW - 0.24, 0.22,
              [[("Accel Biz API", 900, True, DARK), ("   ·   ", 900, False, SUB), ("Python FastAPI · Docker · Azure Container Apps", 900, False, SUB),
                ("   ·   ", 900, False, SUB), ("async · auto-scaling containers", 900, True, RED)]], align="ctr"))   # one size, centred over the 4 parts
caps = [("Advise + price", "AI + rules engine"), ("Verify + consent", "GSTIN, Udyam, DPDP"),
        ("Pay + track", "UPI, orders, tracking"), ("Hand-offs + score", "agent brief, lead score")]
cg = 0.07
cw = (CW - 0.24 - cg * 3) / 4
for k, (t, s) in enumerate(caps):
    S.append(box(f"Cap {t}", CX + 0.12 + k * (cw + cg), ay + 0.28, cw, 0.42, comp2(t, s, 900, 780), fill=WHITE, line=SOFTLINE))

row("data", [("PostgreSQL", "orders, consent", "ACID · indexed"), ("Blob Storage", "photos, auto-delete", "signed links"),
             ("Redis*", "cache, OTP limits"), ("Service Bus", "queued messages"), ("Key Vault", "secrets")])
row("ext", [("Razorpay · UPI", "payments"), ("WhatsApp API", "order updates"), ("Firebase", "push"),
            ("GST + Udyam", "mock registries"), ("DigiLocker*", "documents + eSign")])
# side panels on the right: AI and DevOps
def panel(name, y, title, items, ih=0.255, ig=0.04, what=""):
    top = 0.40 if what else 0.29                # room for the one-line "what it does" under the heading
    h = top + len(items) * (ih + ig) + 0.03
    S.append(box(f"Panel {name}", PX, y, PW, h, [], fill=SOFTBAND, line=None, radius=8000))
    S.append(text(f"Panel {name} title", PX + 0.10, y + 0.05, PW - 0.2, top - 0.08,
                  [[(title, 880, True, RED)]] + ([[(what, 680, False, SUB, True)]] if what else []), anchor="t"))
    for k, (t, s) in enumerate(items):
        S.append(box(f"{name} {t}", PX + 0.08, y + top + k * (ih + ig), PW - 0.16, ih, comp2(t, s, 820, 700), line=None, align="l", inset=0.06))
    return y + h


ai = [("Gemini", "10 languages, masked"), ("Rules engine", "bundle + price (no AI)"),
      ("OCR on phone", "Tesseract · blur + tilt"), ("Lead score", "who to call first"), ("Doc Intelligence", "OCR fallback")]
ops = [("Bicep", "infra as code"), ("Docker deploys", "zero-downtime"), ("Log Analytics", "logs, budget alerts"),
       ("Automated tests", "API, KYC, advisor")]
end = panel("AI", 1.21, "AI", ai, what="reads + writes words")
ops_top = end + 0.10
panel("DevOps", ops_top, "DEVOPS", ops, what="deploys + monitors")


# arrows: red = the main journey, grey = supporting links
def between(top, bottom):
    return rows[top][0] + rows[top][1], rows[bottom][0]


# numbered badges: a small red circle with a white number on the top-left corner of each block
def badge(n, x, y, d=0.20):
    i = nid()
    S.append(f'<p:sp><p:nvSpPr><p:cNvPr id="{i}" name="Badge {n}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>'
             f'<p:spPr><a:xfrm><a:off x="{E(x - d / 2)}" y="{E(y - d / 2)}"/><a:ext cx="{E(d)}" cy="{E(d)}"/></a:xfrm>'
             f'<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{RED}"/></a:solidFill>'
             f'<a:ln w="12700"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></p:spPr>'
             f'<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>'
             f'<a:p><a:pPr algn="ctr"/>{run(str(n), 750, True, "FFFFFF")}</a:p></p:txBody></p:sp>')


for n, key in enumerate(["apps", "edge", "api", "data", "ext"], 1):
    badge(n, BX + 0.02, rows[key][0] - 0.02)
badge(6, PX + 0.02, 1.21 + 0.02)
badge(7, PX + 0.02, ops_top + 0.02)

# no red arrows in the middle: the dotted arrows on the left show how the layers connect
# left connector: from the API down the left side, branching into Data and Outside Services
def seg(name, x1, y1, x2, y2, head=False):
    i = nid()
    x, y, w, h = min(x1, x2), min(y1, y2), abs(x2 - x1), abs(y2 - y1)
    flip = (' flipH="1"' if x2 < x1 else "") + (' flipV="1"' if y2 < y1 else "")
    tail = '<a:tailEnd type="triangle" w="sm" len="sm"/>' if head else ""
    return (f'<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="{i}" name="{name}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr>'
            f'<p:spPr><a:xfrm{flip}><a:off x="{E(x)}" y="{E(y)}"/><a:ext cx="{E(w)}" cy="{E(h)}"/></a:xfrm>'
            f'<a:prstGeom prst="straightConnector1"><a:avLst/></a:prstGeom>'
            f'<a:ln w="15875" cap="rnd"><a:solidFill><a:srgbClr val="{GREY}"/></a:solidFill><a:prstDash val="sysDot"/><a:round/>{tail}</a:ln></p:spPr></p:cxnSp>')


# left side: separate arrows. 1 -> 2 -> 3 -> 4 down the layer names; 3 -> 5 goes around the Data row.
def mid(k):
    return rows[k][0] + rows[k][1] / 2


x1, x2 = BX - 0.09, BX - 0.20                 # all outside the grey rows; 3 -> 5 a little further out


def link(name, x, ya, yb):
    """A separate bracket arrow: out of one row at ya, down the margin, into the next row at yb."""
    S.append(seg(name + " a", BX, ya, x, ya))
    S.append(seg(name + " b", x, ya, x, yb))
    S.append(seg(name + " c", x, yb, BX, yb, head=True))


link("1 to 2", x1, mid("apps") + 0.10, mid("edge") - 0.06)
link("2 to 3", x1, mid("edge") + 0.08, mid("api") - 0.16)
link("3 to 4", x1, mid("api") + 0.16, mid("data"))
link("3 to 5", x2, mid("api"), mid("ext"))
# API -> outside services: no arrow; the layers are stacked under the API
# API -> AI: one short straight dotted arrow, from the red outline into the AI panel (both span this height)
y_ai = min(ay + 0.24, end - 0.12)
S.append(seg("api to ai", BX + BW, y_ai, PX, y_ai, head=True))
# DevOps -> Core API: one short straight dotted arrow where the DevOps panel and the API row overlap in height
y_ops = (max(ops_top, ay - 0.04) + (ay + ah + 0.04)) / 2
S.append(seg("devops to api", PX, y_ops, BX + BW, y_ops, head=True))

# footer
S.append(text("Footer", 0.50, 4.66, 7.6, 0.24, [[
    ("* ", 950, True, RED), ("added at scale.  ", 850, True, DARK),
    ("Everything else is running on Azure today. At rollout the same design runs on Airtel Cloud, Airtel IQ and Airtel Payments Bank.", 800, False, GREY)]]))

xml = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
       '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
       'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>'
       '<p:nvGrpSpPr><p:cNvPr id="1" name="Shape 58"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
       '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
       + "".join(S) + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>')
open(OUT, "w", encoding="utf-8").write(xml)
print("wrote", OUT, len(S), "parts")
