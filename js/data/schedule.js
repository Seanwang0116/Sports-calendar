// Loads the month on screen: local data first, then ESPN.
import {LEAGUES, LG} from '../config.js';
import {app, state} from '../state.js';
import {addDays, gridRange, ymd} from '../utils.js';
import {espnBoards, espnMonths, resetEspn} from './espn.js';
import {getLocal, localBoards, resetLocal} from './local.js';
import {normalize, raceWeekend} from './normalize.js';

const cache = new Map();
const liveKeys = new Set();        // leagues shown from local data, refreshed from ESPN after render
let loadToken = 0;

async function getLeague(lg, fromD, toD){
  const key = `${lg.key}|${ymd(fromD)}|${ymd(toD)}`;
  if(cache.has(key)) return cache.get(key);
  let boards = await localBoards(lg, fromD, toD);
  if(lg.localOnly){
    if(!await getLocal(lg)) throw new Error('nodata');
    boards ??= [{events:[]}];   // outside the seasons we have
  }
  else if(boards) liveKeys.add(lg.key);
  else boards = await espnBoards(lg, fromD, toD);
  const j = boards[0];
  let out = [];
  for(const b of boards) for(const ev of (b.events || [])){ try{ out.push(...normalize(lg, ev)); }catch(e){ console.warn('skip event', lg.key, ev?.id, e); } }
  if(lg.kind === 'race' && !out.length){
    const cal = j.leagues?.[0]?.calendar || [];
    for(const it of cal){
      if(!it || typeof it !== 'object' || !it.startDate) continue;
      out.push(raceWeekend(lg, it.label || 'Grand Prix', it.startDate, ''));
    }
  }
  out = out.filter(e => !isNaN(e.date));
  cache.set(key, out);
  return out;
}

// onLoading runs before the requests; onChange runs each time app.events has new content.
export async function loadSchedule({onLoading, onChange}){
  const token = ++loadToken;
  const {start, end} = gridRange(app.cursor);
  const from = addDays(start,-1), to = addDays(end,1);
  const enabled = LEAGUES.filter(l => state.enabled[l.key]);
  onLoading();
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
  onChange();
  refreshLive(token, enabled.filter(l => liveKeys.has(l.key)), from, to, onChange);
}

// Local data can be up to 2 hours old. Where ESPN is reachable (e.g. a Safari tab), pull the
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

export function visibleEvents(){
  return app.events.filter(e => {
    if(!state.enabled[e.lg]) return false;
    if(LG[e.lg].kind === 'race' && state[e.lg + 'Main'] && !e.main) return false;
    const picks = state.teams[e.lg];
    if(picks && picks.length && !e.teamIds.some(id => picks.includes(id))) return false;
    return true;
  });
}

// Forget everything fetched so far, so the next load starts over.
export function resetSchedule(){ cache.clear(); liveKeys.clear(); resetEspn(); resetLocal(); }
