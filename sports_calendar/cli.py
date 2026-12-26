"""The build: fetch every league, then write the page data and the calendars."""
import argparse
import datetime as dt
import json
import os
import sys

from .espn import fetch_league, fetch_teams
from .ics import write_ics
from .leagues import LEAGUES
from .motogp import fetch_motogp
from .normalize import calendar_fallback, normalize
from .page_data import write_data

# The web page reads calendar/data/*.json instead of calling ESPN, because the
# iOS home-screen app blocks cross-origin requests. This window is what the
# page can browse without ESPN.
DATA_DAYS_BACK = 70   # enough for the whole previous month's grid
DATA_DAYS_AHEAD = 150


def fetch_all(wanted, start, end):
    """Fetch every league once: {key: (boards, None)} or {key: (None, error)}.
    Subscribed leagues go first, so if ESPN starts refusing us only the page-only extras suffer."""
    fetched = {}
    for key in sorted(LEAGUES, key=lambda k: k not in wanted):
        lg = LEAGUES[key]
        fetch = fetch_motogp if lg.get("source") == "motogp" else lambda s, e: fetch_league(lg, s, e)
        try:
            fetched[key] = fetch(start, end), None
        except Exception as e:
            fetched[key] = None, e
    return fetched


def write_page_data(data_dir, fetched, teams_by_league, wanted, start, end, now):
    os.makedirs(data_dir, exist_ok=True)
    for key, lg in LEAGUES.items():
        boards, err = fetched[key]
        if boards is not None:
            lo, hi = start, end
            if lg.get("source") == "motogp":  # whole seasons were fetched
                lo, hi = dt.date(lo.year, 1, 1), dt.date(hi.year, 12, 31)
            n = write_data(os.path.join(data_dir, f"{key}.json"), lg, boards, lo, hi, now)
            print(f"  網頁資料 {lg['name']}：{n} 場")
        elif key not in wanted:
            # Not in the subscription: the page falls back to ESPN for it, so just warn.
            print(f"  網頁資料 {lg['name']} 抓取失敗：{err!r}", file=sys.stderr)
    with open(os.path.join(data_dir, "teams.json"), "w", encoding="utf-8") as f:
        json.dump({k: v for k, v in teams_by_league.items() if v}, f, ensure_ascii=False, separators=(",", ":"))


def league_events(key, conf, boards, start, end):
    """The calendar entries of one league, filtered by its settings in the config file."""
    lg = LEAGUES[key]
    lo, hi = start - dt.timedelta(days=1), end + dt.timedelta(days=1)
    seen, events = set(), []
    for b in boards:
        for ev in b.get("events") or []:
            try:
                for item in normalize(key, lg, ev):
                    if item["uid"] not in seen:
                        seen.add(item["uid"])
                        events.append(item)
            except Exception as e:
                print(f"  略過一場 {key} 比賽：{e!r}", file=sys.stderr)
    events = [e for e in events if lo <= e["start"].date() <= hi]
    if lg["kind"] == "race" and not events:
        events = calendar_fallback(key, lg, boards, start, end)

    teams = {str(t) for t in conf.get("teams") or []}
    if teams:
        events = [e for e in events if e["teams"] & teams]
    if lg["kind"] == "race" and conf.get("main_sessions_only", True):
        events = [e for e in events if e["main"]]
    return events


def write_calendars(out, cfg, fetched, start, end, now):
    """Write one .ics per subscribed league, all.ics and status.json. Returns the failed leagues."""
    all_events, status, failed = [], {}, []
    for key, conf in (cfg.get("leagues") or {}).items():
        lg = LEAGUES.get(key)
        if not lg:
            print(f"略過未知聯賽：{key}", file=sys.stderr)
            continue
        boards, e = fetched[key]
        if boards is None:
            print(f"✗ {lg['name']} 抓取失敗：{e!r}", file=sys.stderr)
            if not lg.get("optional"):  # an optional source must not hold back the other leagues
                failed.append(lg["name"])
            status[key] = dict(name=lg["name"], ok=False, error=str(e))
            continue
        events = league_events(key, conf or {}, boards, start, end)
        write_ics(os.path.join(out, f"{key}.ics"), f"{lg['name']} 賽程", events, now)
        all_events += events
        status[key] = dict(name=lg["name"], ok=True, events=len(events))
        print(f"✓ {lg['name']}：{len(events)} 場")

    write_ics(os.path.join(out, "all.ics"), cfg.get("calendar_name", "我的賽程"), all_events, now)
    with open(os.path.join(out, "status.json"), "w", encoding="utf-8") as f:
        json.dump(dict(updated=now.isoformat(), range=[start.isoformat(), end.isoformat()],
                       total=len(all_events), leagues=status), f, ensure_ascii=False, indent=2)
    print(f"共 {len(all_events)} 場，範圍 {start} ~ {end}")
    return failed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="calendar-config.json")
    ap.add_argument("--out", default="_site/calendar")
    args = ap.parse_args()

    with open(args.config, encoding="utf-8") as f:
        cfg = json.load(f)
    os.makedirs(args.out, exist_ok=True)

    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    today = now.date()
    start = today - dt.timedelta(days=int(cfg.get("days_back", 7)))
    end = today + dt.timedelta(days=int(cfg.get("days_ahead", 90)))
    data_start = min(start, today - dt.timedelta(days=DATA_DAYS_BACK))
    data_end = max(end, today + dt.timedelta(days=DATA_DAYS_AHEAD))

    # Fetch once over the wider page-data window; the .ics files use a slice of it.
    wanted = cfg.get("leagues") or {}
    fetched = fetch_all(wanted, data_start, data_end)
    teams_by_league = {k: fetch_teams(lg) for k, lg in LEAGUES.items() if lg["kind"] != "race"}

    write_page_data(os.path.join(args.out, "data"), fetched, teams_by_league, wanted, data_start, data_end, now)
    failed = write_calendars(args.out, cfg, fetched, start, end, now)
    if failed:
        # Fail the run so GitHub keeps the previous (complete) calendar online and emails you.
        print(f"以下聯賽抓取失敗，這次不更新：{'、'.join(failed)}", file=sys.stderr)
        sys.exit(1)
