"""GSTIN format and checksum, the same rule the app uses (and the real GST system uses)."""
import re

CH = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
FORMAT = re.compile(r"^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]$")


def format_ok(s: str) -> bool:
    return bool(FORMAT.match(s))


def checksum_ok(s: str) -> bool:
    if not format_ok(s):
        return False
    total = 0
    for i, c in enumerate(s[:14]):
        v = CH.index(c) * (2 if i % 2 else 1)
        total += v // 36 + v % 36
    return CH[(36 - total % 36) % 36] == s[14]
