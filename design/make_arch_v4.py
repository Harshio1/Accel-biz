"""Slide 5 v2: architecture and tech stack. Five layer bands (users + apps, Azure edge, core API, data, integrations),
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


def run(t, sz, bold=False, color=DARK):
    sp = ' xml:space="preserve"' if t != t.strip() else ""
    return (f'<a:r><a:rPr lang="en-IN" sz="{sz}" b="{1 if bold else 0}" i="0" dirty="0"><a:solidFill><a:srgbClr val="{color}"/></a:solidFill>'
            f'<a:latin typeface="Arial"/></a:rPr><a:t{sp}>{escape(t)}</a:t></a:r>')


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
         + run("Architecture and tech stack: ", 2200, True) + run("built to scale on Azure", 2200, True, RED) +
         '</a:p></p:txBody></p:sp>')

BX, BW = 0.50, 7.55          # layer bands
LX, LW = 0.62, 0.95          # layer names inside the band
CX = 1.62                    # components start
CW = BX + BW - 0.10 - CX     # components width
PX, PW = 8.20, 1.30          # AI panel on the right
rows = {"apps": (1.24, 0.52), "edge": (1.86, 0.44), "api": (2.42, 0.76), "data": (3.30, 0.44),
        "ext": (3.86, 0.42), "ops": (4.40, 0.40)}
names = {"apps": ("USERS", "+ APPS"), "edge": ("AZURE", "EDGE"), "api": ("CORE", "API"), "data": ("DATA", "in India"),
         "ext": ("OUTSIDE", "SERVICES"), "ops": ("DEVOPS", "")}


def title_runs(t, size):
    """A trailing * (added at scale) is drawn in red."""
    if t.endswith("*"):
        return [(t[:-1], size, True, DARK), ("*", size + 150, True, RED)]
    return [(t, size, True, DARK)]


def comp2(title, sub, ts=850, ks=700, tag=None):
    p = [title_runs(title, ts), [(sub, ks, False, GREY)]]
    if tag:
        p.append([(tag, 650, True, RED)])
    return p


for key, (y, h) in rows.items():
    fill = TINT if key == "api" else BAND
    S.append(box(f"Band {key}", BX, y - 0.04, BW, h + 0.08, [], fill=fill, line=None, radius=8000))
    a, b = names[key]
    S.append(text(f"Layer {key}", LX, y, LW, h, [[(a, 800, True, RED)]] + ([[(b, 800, True, RED)]] if b else [])))


def row(key, items, widths=None, gap=0.08, ts=850, ks=700):
    y, h = rows[key]
    n = len(items)
    ws = widths or [(CW - gap * (n - 1)) / n] * n
    x = CX
    for it, w in zip(items, ws):
        t, k = it[0], it[1]
        tag = it[2] if len(it) > 2 else None
        S.append(box(f"{key} {t}", x, y, w, h, comp2(t, k, ts, ks, tag=tag), inset=0.03))
        x += w + gap


row("apps", [("Customer app", "Android app + web link", "offline outbox · auto-retry"),
             ("Company console", "live updates")], widths=[3.60, 2.65])
row("edge", [("Front Door + WAF*", "edge, bot protection"), ("Static Web Apps", "hosts app + console"),
             ("Sign-in*", "OTP · Microsoft Entra ID"), ("Web PubSub*", "live to the console")])

# core API: one red-bordered box with its four parts
ay, ah = rows["api"]
S.append(box("API", CX, ay, CW, ah, [], fill=WHITE, line=RED, lw=19050, radius=8000))
S.append(text("API name", CX + 0.12, ay + 0.03, CW - 0.24, 0.22,
              [[("Accel Biz API   ", 950, True, DARK), ("Python FastAPI · Docker · Azure Container Apps   ", 750, False, GREY),
                ("async · auto-scaling containers", 700, True, RED)]]))
caps = [("Advise + price", "AI + rules engine"), ("Verify + consent", "GSTIN, Udyam, DPDP"),
        ("Pay + track", "orders, tracking, UPI*"), ("Hand-offs + score", "agent brief, lead score")]
cg = 0.07
cw = (CW - 0.24 - cg * 3) / 4
for k, (t, s) in enumerate(caps):
    S.append(box(f"Cap {t}", CX + 0.12 + k * (cw + cg), ay + 0.28, cw, 0.42, comp2(t, s, 800, 700), fill=TINT, line=CHIP))

row("data", [("PostgreSQL", "orders, consent", "ACID · indexed"), ("Blob Storage", "photos, auto-delete", "signed links"),
             ("Redis*", "cache, OTP limits"), ("Service Bus*", "queued messages"), ("Key Vault*", "secrets")])
row("ext", [("Razorpay · UPI*", "payments"), ("WhatsApp API*", "order updates"), ("Firebase*", "push"),
            ("GST + Udyam", "mock registries"), ("DigiLocker*", "documents + eSign")])
row("ops", [("Bicep", "infra as code"), ("Docker deploys", "zero-downtime"), ("Log Analytics", "logs, budget alerts"),
            ("Automated tests", "API, KYC, advisor"), ("GitHub Actions*", "auto-deploy"), ("App Insights*", "performance")],
    gap=0.06, ts=720, ks=620)

# AI panel on the right, next to the API
ai = [("Gemini", "reads 10 languages · masked text only"), ("Rules engine", "bundle + price (no AI)"),
      ("OCR on phone", "Tesseract · blur + tilt checks"), ("Lead score", "who to call first"), ("Doc Intelligence*", "OCR fallback")]
py, ph = 1.20, 3.04
S.append(box("Panel AI", PX, py, PW, ph, [], fill=BAND, line=None, radius=8000))
S.append(text("Panel AI title", PX + 0.10, py + 0.05, PW - 0.2, 0.20, [[("AI", 800, True, RED)]]))
ih, ig = 0.47, 0.07
for k, (t, s) in enumerate(ai):
    S.append(box(f"AI {t}", PX + 0.08, py + 0.30 + k * (ih + ig), PW - 0.16, ih, comp2(t, s, 800, 650), align="l", inset=0.06))


# arrows: red = the main journey, grey = supporting links
def between(top, bottom):
    return rows[top][0] + rows[top][1], rows[bottom][0]


y1, y2 = between("apps", "edge")
S.append(arrow("app to edge", 3.05, y1, 3.05, y2, color=RED, width=19050))
S.append(arrow("pubsub to console", 7.05, y2, 7.05, y1, color=RED, width=19050))
S.append(text("lbl https", 3.12, y1 + 0.0, 0.9, 0.11, [[("HTTPS · REST", 650, True, RED)]]))
S.append(box("lbl live", 5.70, y1 + 0.0, 1.28, 0.11, [[("WebSocket · live push", 650, True, RED)]], fill=None, line=None, align="r", inset=0))
y1, y2 = between("edge", "api")
S.append(arrow("edge to api", 3.05, y1, 3.05, y2, color=RED, width=19050))
S.append(arrow("api to pubsub", 7.05, y2, 7.05, y1, color=RED, width=19050))
y1, y2 = between("api", "data")
S.append(arrow("api to data", 4.85, y1, 4.85, y2, both=True))
y1, y2 = between("data", "ext")
S.append(arrow("api to outside", 4.85, y1, 4.85, y2, both=True))
S.append(arrow("api to ai", CX + CW, ay + 0.20, PX, ay + 0.20, both=True))

# footer
S.append(text("Footer", 0.50, 4.92, 7.6, 0.24, [[
    ("* ", 850, True, RED), ("added at scale.  ", 750, True, DARK),
    ("Everything else is running on Azure today. At rollout the same design runs on Airtel Cloud, Airtel IQ and Airtel Payments Bank.", 700, False, GREY)]]))

xml = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
       '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
       'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>'
       '<p:nvGrpSpPr><p:cNvPr id="1" name="Shape 58"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
       '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
       + "".join(S) + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>')
open(OUT, "w", encoding="utf-8").write(xml)
print("wrote", OUT, len(S), "parts")
