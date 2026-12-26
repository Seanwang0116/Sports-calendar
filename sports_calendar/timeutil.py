"""Date helpers."""
import datetime as dt
import re


def ymd(d):
    return d.strftime("%Y%m%d")


def months(start, end):
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        yield y, m
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)


def parse_time(s):
    if not s:
        return None
    s = s.replace("Z", "+00:00")
    s = re.sub(r"([+-]\d\d)(\d\d)$", r"\1:\2", s)  # MotoGP writes "+0700"
    if len(s) == 22 and s[16] == "+":  # "2026-10-13T23:30+00:00" (no seconds)
        s = s[:16] + ":00" + s[16:]
    try:
        t = dt.datetime.fromisoformat(s)
    except ValueError:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    return t.astimezone(dt.timezone.utc)


def stamp(t):
    return t.strftime("%Y%m%dT%H%M%SZ")
