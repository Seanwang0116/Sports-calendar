"""MotoGP schedules, converted to the ESPN event shape."""
import os
import re

from .fetching import get_json
from .timeutil import parse_time

# ESPN has no MotoGP. motogp.com's own (undocumented) API does, but it refuses browser
# requests from other sites, so only this script can read it, never the page.
MOTOGP_API = os.environ.get("MOTOGP_API", "https://api.motogp.pulselive.com/motogp/v1")
MOTOGP_SESSIONS = {"PR": "Practice", "WUP": "Warm Up", "Q1": "Q1", "Q2": "Q2",
                   "SPQ": "Sprint Qualifying", "SPR": "Sprint"}
MOTOGP_STATES = {"FINISHED": "post", "NOT-STARTED": "pre"}


def motogp_gp_name(name):
    """"PT GRAND PRIX OF THAILAND " -> "Thailand GP" (drops the sponsor)."""
    place = re.sub(r"\s+", " ", name or "").strip()
    place = re.sub(r"^.*GRAND PRIX OF (THE )?", "", place, flags=re.I)
    place = re.split(r" and ", place, flags=re.I)[0]
    return f"{place.title()} GP" if place else "Grand Prix"


def motogp_event(ev):
    """Convert one MotoGP round to the ESPN event shape used by the rest of this file."""
    if ev.get("kind") != "GP" or ev.get("status") == "CANCELLED" or not ev.get("date_start"):
        return None
    gp = motogp_gp_name(ev.get("name"))
    # Noon UTC on the local start date, so the day stays the same in Asia, Europe and America.
    out = dict(id=ev["id"], name=gp, shortName=gp, date=f"{ev['date_start'][:10]}T12:00:00Z",
               circuit=dict(fullName=(ev.get("circuit") or {}).get("name") or ""), competitions=[])
    sessions = [b for b in ev.get("broadcasts") or []
                if b.get("type") == "SESSION" and (b.get("category") or {}).get("acronym") == "MGP"]
    for b in sessions:
        start = parse_time(b.get("date_start"))
        if b.get("status") == "CANCELLED" or not start:
            continue
        code = b.get("shortname") or ""
        # A rescheduled race is listed as RAC2.
        text = "Race" if code.startswith("RAC") else MOTOGP_SESSIONS.get(code) or code or b.get("name")
        out["competitions"].append(dict(
            id=b["id"], date=start.strftime("%Y-%m-%dT%H:%M:%SZ"), type=dict(text=text),
            status=dict(type=dict(state=MOTOGP_STATES.get(b.get("status"), "in")))))
    if not out["competitions"]:
        if sessions:
            return None  # every session was cancelled
        out["allDay"] = True  # timetable not published yet
    return out


def fetch_motogp(start, end):
    """One request per season."""
    events = []
    for year in range(start.year, end.year + 1):
        rounds = get_json(f"{MOTOGP_API}/events?seasonYear={year}")
        if not isinstance(rounds, list):
            raise ValueError(f"unexpected MotoGP response for {year}")
        events += [e for e in map(motogp_event, rounds) if e]
    if not events:
        raise ValueError("MotoGP returned no rounds")
    return [dict(events=events)]
