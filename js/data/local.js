// Reads calendar/data/*.json, written by build_ics.py. The copy saved on this device answers at
// once; the current one is fetched behind it and takes its place.
import {DATA, HOSTED} from '../config.js';
import {addDays, ymd} from '../utils.js';

const SAVED = 'sports-calendar-data';
const localData = new Map();       // league key -> Promise of its calendar/data JSON (or null)
const checks = new Map();          // league key -> Promise of whether the network answered
let skipSaved = false;             // the user asked to load again
let newest = 0;                    // when the newest file the network gave us was made

export function getLocal(lg){
  if(!HOSTED) return Promise.resolve(null);
  if(!localData.has(lg.key)) localData.set(lg.key, read(lg.key).catch(() => null));
  return localData.get(lg.key);
}

// The time the file was made differs with every update even when the games do not.
const games = text => text.replace(/"updated":\s*"[^"]*"/, '');

async function read(key){
  const url = new URL(`${key}.json`, DATA).href;
  // Resolves to null unless the network answers with real data (not, say, a Wi-Fi login page).
  const request = fetch(url, {cache:'no-cache'}).then(r => r.ok ? r.text() : null)
    .then(text => {
      if(!text) return null;
      const data = JSON.parse(text);
      newest = Math.max(newest, Date.parse(data.updated) || 0);
      return {text, data};
    }).catch(() => null);
  const store = await window.caches?.open(SAVED).catch(() => null);
  const saved = await store?.match(url).then(r => r?.text()).catch(() => null);
  const keep = text => store?.put(url, new Response(text)).catch(() => {});
  if(!saved || skipSaved){
    const now = await request;
    checks.set(key, Promise.resolve(!!now));
    if(now) keep(now.text);
    return now ? now.data : JSON.parse(saved ?? 'null');
  }
  const here = localData.get(key);
  checks.set(key, request.then(now => {
    if(!now) return false;
    if(now.text !== saved) keep(now.text);
    // Not if the user has asked to load again since.
    if(games(now.text) !== games(saved) && localData.get(key) === here) localData.set(key, Promise.resolve(now.data));
    return true;
  }));
  return JSON.parse(saved);
}

// Once the network has answered for these leagues: the ones still showing an older copy.
export async function outdated(leagues){
  const answered = await Promise.all(leagues.map(async l => await getLocal(l) === null || await checks.get(l.key)));
  return leagues.filter((l, i) => !answered[i]);
}

// When the site's data was last made, as the network says; 0 if it has not answered. The data in
// use can carry an older time, because a copy with the same games is not replaced.
export const lastMade = () => newest;

export async function localBoards(lg, fromD, toD){
  const d = await getLocal(lg);
  if(!d || !d.range || d.range[0] > ymd(fromD) || ymd(toD) > d.range[1]) return null;
  const lo = fromD.getTime(), hi = addDays(toD,1).getTime();
  const inRange = s => { const t = Date.parse(s); return t >= lo && t < hi; };
  const evs = (d.events || []).filter(ev => inRange(ev.date) || (ev.competitions || []).some(c => inRange(c.date || c.startDate)));
  return [{events:evs, leagues:[{calendar:d.calendar || []}]}];
}

// From now on the network answers first; the saved copy is used only without one.
export function resetLocal(){ localData.clear(); checks.clear(); skipSaved = true; }
