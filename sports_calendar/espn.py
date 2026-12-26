"""ESPN schedules and team lists."""
import datetime as dt
import os
from concurrent.futures import ThreadPoolExecutor

from .fetching import get_json
from .timeutil import months, ymd

API = os.environ.get("ESPN_API", "https://site.api.espn.com/apis/site/v2/sports")
CHUNK_DAYS = 14  # ESPN rejects long date ranges; stay well under its limit


def board_url(lg, dates):
    return f"{API}/{lg['sport']}/{lg['league']}/scoreboard?dates={dates}"


def fetch_chunk(lg, start, end):
    """One range request; if ESPN refuses it, fall back to one request per day."""
    try:
        return [get_json(board_url(lg, f"{ymd(start)}-{ymd(end)}") + "&limit=500")]
    except Exception:
        pass
    days = [start + dt.timedelta(days=i) for i in range((end - start).days + 1)]

    def one(d):
        try:
            return get_json(board_url(lg, ymd(d)))
        except Exception as e:
            return e

    with ThreadPoolExecutor(max_workers=4) as ex:
        results = list(ex.map(one, days))
    boards = [r for r in results if not isinstance(r, Exception)]
    if not boards:
        raise results[0]
    return boards


def fetch_league(lg, start, end):
    """One request per month (dates=YYYYMM). ESPN currently refuses day ranges, so falling
    back to them means one request per day, which is slow and gets us rate-limited."""
    boards = []
    for y, m in months(start, end):
        try:
            boards.append(get_json(board_url(lg, f"{y}{m:02d}") + "&limit=1000"))
            continue
        except Exception:
            pass
        first = max(start, dt.date(y, m, 1))
        last = min(end, dt.date(y + m // 12, m % 12 + 1, 1) - dt.timedelta(days=1))
        s = first
        while s <= last:
            e = min(s + dt.timedelta(days=CHUNK_DAYS - 1), last)
            boards.extend(fetch_chunk(lg, s, e))
            s = e + dt.timedelta(days=1)
    return boards


def fetch_teams(lg):
    for q in ("", "?limit=300"):
        try:
            j = get_json(f"{API}/{lg['sport']}/{lg['league']}/teams{q}")
        except Exception:
            continue
        rows = (((j.get("sports") or [{}])[0].get("leagues") or [{}])[0].get("teams")) or []
        teams = [(r or {}).get("team") or {} for r in rows]
        teams = [dict(id=str(t["id"]), name=t.get("displayName") or t.get("name") or "",
                      abbr=t.get("abbreviation") or "") for t in teams if t.get("id")]
        if teams:
            return teams
    return []
