// Team lists for the team picker.
import {API, DATA, HOSTED} from '../config.js';
import {app} from '../state.js';

let localTeamsData = null;

function cleanTeams(list){
  const seen = new Set();
  return list.filter(t => t && t.id && !seen.has(t.id) && seen.add(t.id))
    .map(t => ({id:String(t.id), name:t.displayName || t.name || t.abbreviation || '?', abbr:t.abbreviation || t.abbr || ''}))
    .sort((a,b) => a.name.localeCompare(b.name));
}

export async function fetchTeams(lg){
  if(HOSTED){
    localTeamsData ??= fetch(new URL('teams.json', DATA), {cache:'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const list = cleanTeams((await localTeamsData)[lg.key] || []);
    if(list.length) return list;
  }
  for(const q of ['', '?limit=300']){
    try{
      const r = await fetch(`${API}/${lg.sport}/${lg.league}/teams${q}`);
      if(!r.ok) continue;
      const j = await r.json();
      const list = cleanTeams((j.sports?.[0]?.leagues?.[0]?.teams || []).map(x => x.team));
      if(list.length) return list;
    }catch(e){ console.warn('teams fetch failed', lg.key, q, e); }
  }
  return [];
}

export function teamsFromEvents(lg){
  return cleanTeams(app.events.filter(e => e.lg === lg.key).flatMap(e => e.teams || []));
}
