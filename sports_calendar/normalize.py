"""Turn ESPN-shaped events into calendar entries."""
import re

from .timeutil import parse_time


def team(c):
    t = (c or {}).get("team") or {}
    score = (c or {}).get("score")
    if isinstance(score, dict):
        score = score.get("displayValue", score.get("value"))
    return dict(
        id=str(t.get("id", "")),
        name=t.get("displayName") or t.get("name") or "待定",
        short=t.get("shortDisplayName") or t.get("displayName") or "待定",
        score="" if score is None else str(score),
    )


def session_label(raw):
    s = (raw or "").lower()
    if re.search(r"fp ?1|practice 1", s): return "一練", False
    if re.search(r"fp ?2|practice 2", s): return "二練", False
    if re.search(r"fp ?3|practice 3", s): return "三練", False
    if re.search(r"shootout|sprint qual|\bss\b|\bsq\b", s): return "衝刺排位", True
    if re.search(r"sprint|\bsr\b", s): return "衝刺賽", True
    if re.search(r"\bq1\b", s): return "排位賽 Q1", True
    if re.search(r"\bq2\b", s): return "排位賽 Q2", True
    if "qual" in s: return "排位賽", True
    if "warm up" in s: return "暖身", False
    if "practice" in s: return "練習", False
    if "race" in s: return "正賽", True
    return (raw or "場次").strip() or "場次", True


def normalize(key, lg, ev):
    out = []
    if lg["kind"] == "race":
        gp = ev.get("shortName") or ev.get("name") or "Grand Prix"
        venue = (ev.get("circuit") or {}).get("fullName") or ""
        comps = ev.get("competitions") or []
        if ev.get("allDay"):
            return [race_weekend(key, lg, gp, parse_time(ev.get("date")), venue)]
        if not comps:
            comps = [dict(id="event", date=ev.get("date"), type={"text": "Race"})]
        for c in comps:
            ty = c.get("type") or {}
            label, main = session_label(f"{ty.get('abbreviation', '')} {ty.get('text', '')}")
            start = parse_time(c.get("date") or c.get("startDate") or ev.get("date"))
            if not start:
                continue
            state = ((c.get("status") or {}).get("type") or {}).get("state")
            out.append(dict(
                uid=f"{key}-{ev.get('id')}-{c.get('id')}",
                start=start, minutes=lg["dur"] if label == "正賽" else 60,
                summary=f"{lg['icon']} {lg['name']}｜{gp} {label}",
                description=f"{ev.get('name') or gp}・{label}" + ("\n已結束" if state == "post" else ""),
                location=venue, main=main, teams=set(), cancelled=False,
            ))
        return out

    c = (ev.get("competitions") or [{}])[0]
    cs = c.get("competitors") or []
    h = team(next((x for x in cs if x.get("homeAway") == "home"), cs[0] if cs else None))
    a = team(next((x for x in cs if x.get("homeAway") == "away"), cs[1] if len(cs) > 1 else None))
    st = ((c.get("status") or ev.get("status") or {}).get("type")) or {}
    name = st.get("name") or ""
    start = parse_time(ev.get("date") or c.get("date"))
    if not start:
        return out
    note = ""
    if "POSTPONED" in name:
        note = "（延期）"
    elif "CANCEL" in name:
        note = "（取消）"
    desc = [f"{a['name']} @ {h['name']}"]
    if st.get("state") == "post" and h["score"] and a["score"] and not note:
        desc.append(f"比分（客–主）：{a['score']}–{h['score']}")
    venue = (c.get("venue") or {}).get("fullName") or ""
    out.append(dict(
        uid=f"{key}-{ev.get('id')}",
        start=start, minutes=lg["dur"],
        summary=f"{lg['icon']} {lg['name']}｜{a['short']} @ {h['short']}{note}",
        description="\n".join(desc), location=venue, main=True,
        teams={t for t in (h["id"], a["id"]) if t}, cancelled="CANCEL" in name,
    ))
    return out


def race_weekend(key, lg, label, t, venue=""):
    return dict(uid=f"{key}-cal-{t.date().isoformat()}", start=t, minutes=0, all_day=True,
                summary=f"{lg['icon']} {lg['name']}｜{label} 週末", description="場次時間尚未公布",
                location=venue, main=True, teams=set(), cancelled=False)


def calendar_fallback(key, lg, boards, start, end):
    """F1 off-weekends: ESPN may list only the season calendar. Use it as all-day entries."""
    out = []
    for b in boards:
        for it in ((b.get("leagues") or [{}])[0].get("calendar") or []):
            if not isinstance(it, dict) or not it.get("startDate"):
                continue
            t = parse_time(it["startDate"])
            if not t or not (start <= t.date() <= end):
                continue
            out.append(race_weekend(key, lg, it.get("label") or "Grand Prix", t))
    return out
