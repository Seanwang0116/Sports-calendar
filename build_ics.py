#!/usr/bin/env python3
"""Build subscribable .ics calendars from ESPN (and MotoGP) schedules.

Runs inside GitHub Actions (see .github/workflows/update-calendar.yml).
Standard library only, so nothing needs to be installed.
The code lives in sports_calendar/; this file is only the command to run.

Usage: python3 build_ics.py --config calendar-config.json --out _site/calendar
"""
from sports_calendar.cli import main

if __name__ == "__main__":
    main()
