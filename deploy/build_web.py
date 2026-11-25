"""Copy only the public web files (customer app + console) into deploy/dist/web for Static Web Apps.

The backend, analysis scripts, docs for the team, tests and any secrets are never published.
Usage: python deploy/build_web.py
"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "deploy" / "dist" / "web"
FILES = ["index.html", "data.js", "staticwebapp.config.json"]
DIRS = ["css", "js", "console", "docs", "demo-docs", "vendor"]

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)
for f in FILES:
    src = ROOT / f if (ROOT / f).exists() else ROOT / "deploy" / f
    shutil.copy2(src, OUT / f)
for d in DIRS:
    shutil.copytree(ROOT / d, OUT / d, ignore=shutil.ignore_patterns("*.py", "tools", "__pycache__"))
size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
print(f"web build ready: {OUT} ({size / 1e6:.1f} MB)")
