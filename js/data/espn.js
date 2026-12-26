// Requests to ESPN, with fallbacks for the date formats it refuses.
import {API} from '../config.js';
import {addDays, pad, ymd} from '../utils.js';

const noRange = new Set();

async function fetchBoard(lg, dates, withLimit){
  const q = dates ? `?dates=${dates}${withLimit ? '&limit=1000' : ''}` : '';
  let r;
  try{ r = await fetch(`${API}/${lg.sport}/${lg.league}/scoreboard${q}`); }
  catch(e){ throw new Error('network'); }
  if(!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function pool(items, n, fn){
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({length:Math.min(n, items.length)}, async () => {
    while(i < items.length){ const k = i++; try{ out[k] = {ok:true, v:await fn(items[k])}; }catch(e){ out[k] = {ok:false, e}; } }
  }));
  return out;
}

async function fetchChunk(lg, s, e){
  // Try the chunk as one range request; on any failure fall back to one request per day.
  if(!noRange.has(lg.key)){
    try{ return [await fetchBoard(lg, `${ymd(s)}-${ymd(e)}`, true)]; }
    catch(err){ noRange.add(lg.key); }
  }
  const days = [];
  for(let d = new Date(s); d <= e; d = addDays(d,1)) days.push(new Date(d));
  const res = await pool(days, 4, d => fetchBoard(lg, ymd(d), false));
  const ok = res.filter(r => r.ok).map(r => r.v);
  if(!ok.length) throw res[0].e;
  return ok;
}

function monthsBetween(fromD, toD){
  const out = [];
  for(let d = new Date(fromD.getFullYear(), fromD.getMonth(), 1); d <= toD; d = new Date(d.getFullYear(), d.getMonth()+1, 1)) out.push(d);
  return out;
}

// One request per month (dates=YYYYMM); ESPN currently rejects day ranges.
export async function espnMonths(lg, fromD, toD){
  return Promise.all(monthsBetween(fromD, toD).map(m => fetchBoard(lg, `${m.getFullYear()}${pad(m.getMonth()+1)}`, true)));
}

export async function espnBoards(lg, fromD, toD){
  try{ return await espnMonths(lg, fromD, toD); }catch(e){}
  const chunks = [];
  for(let s = new Date(fromD); s <= toD; s = addDays(s,14)){
    const e = addDays(s,13);
    chunks.push([s, e > toD ? new Date(toD) : e]);
  }
  const res = await Promise.allSettled(chunks.map(([s,e]) => fetchChunk(lg, s, e)));
  let boards = res.filter(r => r.status==='fulfilled').flatMap(r => r.value);
  if(!boards.length){
    // last resort: today's default scoreboard with no date filter
    try{ boards = [await fetchBoard(lg, '', false)]; }
    catch(e){ throw res.find(r => r.status==='rejected').reason; }
  }
  return boards;
}

// Try range requests again after they were refused.
export function resetEspn(){ noRange.clear(); }
