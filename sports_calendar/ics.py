"""Write .ics files."""
import datetime as dt

from .timeutil import stamp


def esc(s):
    return (str(s or "").replace("\\", "\\\\").replace(";", "\\;")
            .replace(",", "\\,").replace("\r\n", "\\n").replace("\n", "\\n"))


def fold(line):
    """RFC 5545: max 75 octets per line, continuation lines start with a space."""
    b = line.encode("utf-8")
    parts = []
    limit = 75
    while len(b) > limit:
        cut = limit
        while cut > 0 and (b[cut] & 0xC0) == 0x80:  # never split a UTF-8 character
            cut -= 1
        parts.append(b[:cut])
        b = b[cut:]
        limit = 74  # the leading space counts toward the 75
    parts.append(b)
    return "\r\n ".join(p.decode("utf-8") for p in parts)


def write_ics(path, cal_name, events, now):
    lines = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//my-sports-calendar//ZH-TW",
        "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
        f"X-WR-CALNAME:{esc(cal_name)}", "X-WR-TIMEZONE:Asia/Taipei",
        "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H",
    ]
    for e in sorted(events, key=lambda x: x["start"]):
        lines += ["BEGIN:VEVENT", f"UID:{esc(e['uid'])}@my-sports-calendar", f"DTSTAMP:{stamp(now)}"]
        if e.get("all_day"):
            d = e["start"].date()
            lines += [f"DTSTART;VALUE=DATE:{d:%Y%m%d}", f"DTEND;VALUE=DATE:{d + dt.timedelta(days=3):%Y%m%d}"]
        else:
            lines += [f"DTSTART:{stamp(e['start'])}",
                      f"DTEND:{stamp(e['start'] + dt.timedelta(minutes=e['minutes']))}"]
        lines.append(f"SUMMARY:{esc(e['summary'])}")
        if e.get("description"):
            lines.append(f"DESCRIPTION:{esc(e['description'])}")
        if e.get("location"):
            lines.append(f"LOCATION:{esc(e['location'])}")
        if e.get("cancelled"):
            lines.append("STATUS:CANCELLED")
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write("\r\n".join(fold(l) for l in lines) + "\r\n")
