"""Write the JSON files that the web page reads."""
import json

from .timeutil import ymd


def pick(d, keys):
    return {k: d[k] for k in keys if isinstance(d, dict) and d.get(k) is not None}


def slim_status(s):
    return {"type": pick((s or {}).get("type") or {}, ("name", "state"))}


def slim_event(ev, kind):
    """Keep only the ESPN fields that normalize() in index.html reads."""
    out = pick(ev, ("id", "date", "name", "shortName", "allDay"))
    if ev.get("status"):
        out["status"] = slim_status(ev["status"])
    for k in ("circuit", "venue"):
        if ev.get(k):
            out[k] = pick(ev[k], ("fullName",))
    comps = []
    for c in ev.get("competitions") or []:
        sc = pick(c, ("id", "date", "startDate"))
        if c.get("type"):
            sc["type"] = pick(c["type"], ("abbreviation", "text"))
        if c.get("status"):
            sc["status"] = slim_status(c["status"])
        if c.get("venue"):
            sc["venue"] = pick(c["venue"], ("fullName",))
        if kind != "race":  # F1 competitors are drivers; the page does not use them
            cs = []
            for x in c.get("competitors") or []:
                sx = pick(x, ("homeAway",))
                score = x.get("score")
                if isinstance(score, dict):
                    score = score.get("displayValue", score.get("value"))
                if score is not None:
                    sx["score"] = str(score)
                if x.get("team"):
                    sx["team"] = pick(x["team"], ("id", "displayName", "name", "shortDisplayName", "abbreviation"))
                cs.append(sx)
            sc["competitors"] = cs
        comps.append(sc)
    out["competitions"] = comps
    return out


def write_data(path, lg, boards, start, end, now):
    seen, events, cal = set(), [], {}
    for b in boards:
        for ev in b.get("events") or []:
            if ev.get("id") in seen:
                continue
            seen.add(ev.get("id"))
            events.append(slim_event(ev, lg["kind"]))
        if lg["kind"] == "race":
            for it in ((b.get("leagues") or [{}])[0].get("calendar") or []):
                if isinstance(it, dict) and it.get("startDate"):
                    cal[it["startDate"]] = pick(it, ("label", "startDate"))
    with open(path, "w", encoding="utf-8") as f:
        json.dump(dict(updated=now.isoformat(), range=[ymd(start), ymd(end)],
                       events=events, calendar=list(cal.values())),
                  f, ensure_ascii=False, separators=(",", ":"))
    return len(events)
