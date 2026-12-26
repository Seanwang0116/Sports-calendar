// Reads calendar/data/*.json, written by build_ics.py.
import {DATA, HOSTED} from '../config.js';
import {addDays, ymd} from '../utils.js';

const localData = new Map();       // league key -> Promise of its calendar/data JSON (or null)

export function getLocal(lg){
  if(!HOSTED) return Promise.resolve(null);
  if(!localData.has(lg.key)){
    localData.set(lg.key, fetch(new URL(`${lg.key}.json`, DATA), {cache:'no-cache'})
      .then(r => r.ok ? r.json() : null).catch(() => null));
  }
  return localData.get(lg.key);
}

export async function localBoards(lg, fromD, toD){
  const d = await getLocal(lg);
  if(!d || !d.range || d.range[0] > ymd(fromD) || ymd(toD) > d.range[1]) return null;
  const lo = fromD.getTime(), hi = addDays(toD,1).getTime();
  const inRange = s => { const t = Date.parse(s); return t >= lo && t < hi; };
  const evs = (d.events || []).filter(ev => inRange(ev.date) || (ev.competitions || []).some(c => inRange(c.date || c.startDate)));
  return [{events:evs, leagues:[{calendar:d.calendar || []}]}];
}

export function resetLocal(){ localData.clear(); }
