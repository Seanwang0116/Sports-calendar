// Loads the month on screen: local data first, then ESPN.
import {LEAGUES, LG} from '../config.js';
import {app, state} from '../state.js';
import {addDays, dayStart, gridRange, ymd} from '../utils.js';
import {espnBoards, espnMonths, resetEspn} from './espn.js';
import {getLocal, lastMade, localBoards, outdated, resetLocal} from './local.js';
import {normalize, raceWeekend} from './normalize.js';

const cache = new Map();           // league and range -> its events, and the data they came from
const liveKeys = new Set();        // leagues shown from local data, refreshed from ESPN after render
let loadToken = 0;
const DAY = 864e5, LATE = 2 * DAY;  // updates come every few hours; the longest gap so far was 28 hours

async function getLeague(lg, fromD, toD){
  const key = `${lg.key}|${ymd(fromD)}|${ymd(toD)}`;
  const from = await getLocal(lg);
  if(cache.get(key)?.from === from) return cache.get(key).out;
  let boards = await localBoards(lg, fromD, toD);
  if(lg.localOnly){
    if(!from) throw new Error('nodata');
    boards ??= [{events:[]}];   // outside the seasons we have
  }
  else if(boards) liveKeys.add(lg.key);
  else boards = await espnBoards(lg, fromD, toD);
  const out = toEvents(lg, boards);
  cache.set(key, {from, out});
  return out;
}

function toEvents(lg, boards){
  const j = boards[0], out = [];
  for(const b of boards) for(const ev of (b.events || [])){ try{ out.push(...normalize(lg, ev)); }catch(e){ console.warn('skip event', lg.key, ev?.id, e); } }
  if(lg.kind === 'race' && !out.length){
    const cal = j.leagues?.[0]?.calendar || [];
    for(const it of cal){
      if(!it || typeof it !== 'object' || !it.startDate) continue;
      out.push(raceWeekend(lg, it.label || 'Grand Prix', it.startDate, ''));
    }
  }
  return out.filter(e => !isNaN(e.date));
}

// onLoading runs before the requests; onChange runs each time app.events has new content.
export async function loadSchedule({onLoading, onChange}){
  const token = ++loadToken;
  app.stale = null; app.late = 0;
  const {start, end} = gridRange(app.cursor);
  const from = addDays(start,-1), to = addDays(end,1);
  const enabled = LEAGUES.filter(l => state.enabled[l.key]);
  onLoading();
  const sources = () => Promise.all(enabled.map(getLocal));
  const shown = await sources();
  await collect(enabled, from, to, token);
  if(token !== loadToken) return;
  onChange();
  finish();

  // What is on screen may be the copy saved on this device: draw again if there is newer data.
  async function finish(){
    const old = await outdated(enabled), now = await sources();
    if(token !== loadToken) return;
    const times = old.map(l => Date.parse(now[enabled.indexOf(l)]?.updated)).filter(t => t);
    app.stale = times.length ? {all: old.length === enabled.length, names: old.map(l => l.name), date: new Date(Math.min(...times))} : null;
    const age = Date.now() - lastMade();
    app.late = lastMade() && age > LATE ? Math.floor(age / DAY) : 0;
    const newer = now.some((d, i) => d !== shown[i]);
    if(newer) await collect(enabled, from, to, token);
    if(token !== loadToken) return;
    if(newer || app.stale || app.late) onChange();
    refreshLive(token, enabled.filter(l => liveKeys.has(l.key)), from, to, onChange);
  }
}

// Fills app.events with the games of these leagues.
async function collect(enabled, from, to, token){
  const res = await Promise.allSettled(enabled.map(l => getLeague(l, from, to)));
  if(token !== loadToken) return;
  const all = []; app.failed = []; let netFails = 0;
  res.forEach((r,i) => {
    if(r.status==='fulfilled') all.push(...r.value);
    else {
      const m = r.reason?.message || '';
      app.failed.push(`${enabled[i].name}（${m === 'nodata' ? '找不到資料檔' : /^\d+$/.test(m) ? 'HTTP ' + m : '連線被拒'}）`);
      if(m !== 'nodata' && !/^\d+$/.test(m)) netFails++;
    }
  });
  app.blocked = app.failed.length > 0 && netFails === app.failed.length && app.failed.length === enabled.length;
  const seen = new Set();
  app.events = all.filter(e => seen.has(e.id) ? false : seen.add(e.id)).sort((a,b) => a.date - b.date);
}

// Local data can be several hours old. Where ESPN is reachable (e.g. a Safari tab), pull the
// last few days again for live scores. In the home-screen app this fails quietly.
async function refreshLive(token, leagues, from, to, onChange){
  const now = new Date(), t0 = addDays(now,-2), t1 = addDays(now,1);
  if(!leagues.length || t1 < from || t0 > to) return;
  const res = await Promise.allSettled(leagues.map(async lg => {
    const boards = await espnMonths(lg, t0, t1);
    return boards.flatMap(b => b.events || []).flatMap(ev => { try{ return normalize(lg, ev); }catch(e){ return []; } });
  }));
  if(token !== loadToken) return;
  const fresh = res.filter(r => r.status==='fulfilled').flatMap(r => r.value).filter(e => !isNaN(e.date) && e.date >= from && e.date <= addDays(to,1));
  if(!fresh.length) return;
  const byId = new Map(app.events.map(e => [e.id, e]));
  for(const e of fresh) byId.set(e.id, e);
  app.events = [...byId.values()].sort((a,b) => a.date - b.date);
  onChange();
}

function isVisible(e){
  if(!state.enabled[e.lg]) return false;
  if(LG[e.lg].kind === 'race' && state[e.lg + 'Main'] && !e.main) return false;
  const picks = state.teams[e.lg];
  return !(picks && picks.length && !e.teamIds.some(id => picks.includes(id)));
}

export const visibleEvents = () => app.events.filter(isVisible);

const seasons = new Map();   // league key -> its events from the start of this month on, and their data

// A league's next game and its number of games this month, whatever month is on screen.
// `known` is false while there is nothing to tell them from.
export async function outlook(lg, now){
  const first = new Date(now.getFullYear(), now.getMonth(), 1), key = `${lg.key}|${ymd(first)}`;
  const d = await getLocal(lg);
  if(d && seasons.get(key)?.from !== d){
    const from = addDays(first, -1).getTime(), soon = s => Date.parse(s) >= from;
    const events = (d.events || []).filter(ev => soon(ev.date) || (ev.competitions || []).some(c => soon(c.date || c.startDate)));
    seasons.set(key, {from:d, all:toEvents(lg, [{events, leagues:[{calendar:d.calendar || []}]}])});
  }
  const all = seasons.get(key)?.all || app.events.filter(e => e.lg === lg.key), games = all.filter(isVisible).sort((a, b) => a.date - b.date);
  return {
    known: !!d || all.length > 0,
    next: games.find(e => (e.allDay ? e.date >= dayStart(now) : e.date > now) && !/延期|取消/.test(e.note)),
    count: games.filter(e => e.date.getMonth() === now.getMonth() && e.date.getFullYear() === now.getFullYear()).length,
  };
}

// Forget everything fetched so far, so the next load starts over.
export function resetSchedule(){ cache.clear(); seasons.clear(); liveKeys.clear(); resetEspn(); resetLocal(); }
