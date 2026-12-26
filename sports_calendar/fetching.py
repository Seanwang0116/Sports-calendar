"""Rate-limited JSON downloads."""
import json
import threading
import time
import urllib.error
import urllib.request

PAUSE = 0.5      # seconds between requests; ESPN's CDN blocks bursts with 403 for several minutes
_lock = threading.Lock()
_next_at = 0.0


def throttle():
    global _next_at
    with _lock:
        now = time.monotonic()
        wait = _next_at - now
        _next_at = max(now, _next_at) + PAUSE
    if wait > 0:
        time.sleep(wait)


def get_json(url, tries=3):
    last = None
    for i in range(tries):
        throttle()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "sports-calendar/1.0"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            last = e
            if 400 <= e.code < 500 and e.code not in (403, 429):
                raise  # a bad request will not get better by retrying
        except Exception as e:  # network hiccup, timeout, bad JSON
            last = e
        time.sleep(2 * (i + 1))
    raise last
