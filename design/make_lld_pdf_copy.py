"""Make a copy of design/lld.html with every build-status marker removed (for the PDF)."""
import re
import sys
from pathlib import Path

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
h = src.read_text(encoding="utf-8")


def sub(pattern, repl, flags=0, expect=True):
    global h
    new, n = re.subn(pattern, repl, h, flags=flags)
    if expect and n == 0:
        sys.exit(f"pattern not found: {pattern[:70]}")
    h = new


# header: neutral title and intro, no legend
sub(r"<h1>Accel Biz: built and planned</h1>", "<h1>Accel Biz: architecture and design</h1>")
sub(r'<p class="lede">.*?</p>',
    '<p class="lede">The customer app, the company console and the API behind them. Figure 1 shows every '
    'component; the figures after it show how each mechanism works step by step.</p>', re.S)
sub(r'\s*<div class="legend">.*?</div>', "", re.S)

# status tags, coloured status borders, status-only notes inside diagrams
sub(r'<text class="tag [a-z]+"[^>]*>[^<]*</text>', "")
sub(r'class="box (run|nov|roll)"', 'class="box"')
sub(r'\s*<text class="tm" x="574" y="590">[^<]*</text>', "")
sub(r"PUT photo straight to storage \(API ready; app upload is the next step\)", "PUT photo straight to storage")

# figure titles and captions
sub(r"The full system: every component and its status", "The full system: every component")
sub(r"<b>Green is running on Azure today;.*?</b> ", "", re.S)
sub(r" The AI box is dashed because no AI key is set on Azure yet, so the keyword reader answers\.", "")
sub(r" · planned</span>", "</span>")
sub(r"<h2>The advisor today: AI for language, rules for money</h2>", "<h2>The advisor: AI for language, rules for money</h2>")
sub(r"<h2>The advisor upgrade</h2>", "<h2>The advisor rules engine</h2>")

# part headings
sub(r"<h2>Built and running: how it works</h2>\s*<p>[^<]*</p>",
    "<h2>How it works</h2>\n  <p>Modules, data and the main flows, step by step.</p>")
sub(r"<h2>Planned before the finale: how it will work</h2>\s*<p>[^<]*</p>",
    "<h2>Payments, the Android app and the advisor</h2>\n  <p>How payment and notifications, the Android app "
    "and the bundle advisor work.</p>")

# remaining status wording inside diagrams and captions
sub(r">auto-deploy added by 30 Nov<", ">infrastructure as code, auto-deploy<")
sub(r">logs now, traces and alerts next<", ">logs, traces, alerts<")
sub(r" · new</text>", "</text>")
sub(r" Today that rules engine runs in the app \(<code>plan\(\)</code>\); moving it to the API with segment-aware bundles is the next advisor upgrade\.", "")
sub(r"<b>Today the bundle depends almost only on staff count; the upgrade fits it to the business\.</b>",
    "<b>The bundle fits the business, not just its size.</b>")
sub(r" The withdrawal path was tested end to end with real storage\.", "")
sub(r"The one exception is the live hub, which is why the app is capped at one copy until Azure Web PubSub replaces it\.",
    "Live updates go through Azure Web PubSub, so any number of copies can serve them.")
sub(r'\s*<section id="plan">.*?</section>', "", re.S)
sub(r'aria-label="Planned (\w)', lambda m: 'aria-label="' + m.group(1).upper())

# API table: drop the running/planned divider rows; drop the status section
sub(r'\s*<tr><td colspan="3"><span class="pill [a-z]+">[^<]*</span></td></tr>', "")
sub(r'\s*<section id="status">.*?</section>', "", re.S)

left = [w for w in ("NOW<", "30 NOV", "ROLLOUT", "pill live", "pill plan", 'class="legend"', 'id="status"') if w in h]
if left:
    sys.exit(f"status markers still present: {left}")
dst.write_text(h, encoding="utf-8")
print("written", dst)
