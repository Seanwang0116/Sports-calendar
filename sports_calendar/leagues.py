"""The leagues we know about."""

# Keep in sync with LEAGUES in index.html.
LEAGUES = {
    "nba":    dict(name="NBA",  icon="🏀", sport="basketball", league="nba",            kind="us",     dur=150),
    "mlb":    dict(name="MLB",  icon="⚾", sport="baseball",   league="mlb",            kind="us",     dur=180),
    "f1":     dict(name="F1",   icon="🏁", sport="racing",     league="f1",             kind="race",   dur=120),
    "motogp": dict(name="MotoGP", icon="🏍️", kind="race", dur=60, source="motogp", optional=True),
    "epl":    dict(name="英超", icon="⚽", sport="soccer",     league="eng.1",          kind="soccer", dur=120),
    "laliga": dict(name="西甲", icon="⚽", sport="soccer",     league="esp.1",          kind="soccer", dur=120),
    "ucl":    dict(name="歐冠", icon="⚽", sport="soccer",     league="uefa.champions", kind="soccer", dur=120),
    "seriea": dict(name="義甲", icon="⚽", sport="soccer",     league="ita.1",          kind="soccer", dur=120),
    "bundes": dict(name="德甲", icon="⚽", sport="soccer",     league="ger.1",          kind="soccer", dur=120),
    "nfl":    dict(name="NFL",  icon="🏈", sport="football",   league="nfl",            kind="us",     dur=210),
    "nhl":    dict(name="NHL",  icon="🏒", sport="hockey",     league="nhl",            kind="us",     dur=150),
}
