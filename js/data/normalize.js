// Turn ESPN-shaped events into the entries the page shows.
import {LG} from '../config.js';

function teamInfo(c){
  const t = c?.team || {};
  let score = c?.score;
  if(score && typeof score === 'object') score = score.displayValue ?? score.value;
  return {
    id: t.id, name: t.displayName || t.name || '待定',
    short: t.shortDisplayName || t.displayName || '待定',
    abbr: t.abbreviation || t.shortDisplayName || '?',
    score: score ?? ''
  };
}

function sessionLabel(raw){
  const s = (raw||'').toLowerCase();
  if(/fp ?1|practice 1/.test(s)) return {label:'一練', main:false};
  if(/fp ?2|practice 2/.test(s)) return {label:'二練', main:false};
  if(/fp ?3|practice 3/.test(s)) return {label:'三練', main:false};
  if(/shootout|sprint qual|\bss\b|\bsq\b/.test(s)) return {label:'衝刺排位', main:true};
  if(/sprint|\bsr\b/.test(s)) return {label:'衝刺賽', main:true};
  if(/\bq1\b/.test(s)) return {label:'排位賽 Q1', main:true};
  if(/\bq2\b/.test(s)) return {label:'排位賽 Q2', main:true};
  if(/qual/.test(s)) return {label:'排位賽', main:true};
  if(/warm up/.test(s)) return {label:'暖身', main:false};
  if(/practice/.test(s)) return {label:'練習', main:false};
  if(/race/.test(s)) return {label:'正賽', main:true};
  return {label: raw.trim() || '場次', main:true};
}

// A race weekend whose session times are not published yet.
export function raceWeekend(lg, label, date, venue){
  return {id:`${lg.key}-cal-${date}`, lg:lg.key, date:new Date(date), grid:`${label} 週末`, list:'大獎賽週末',
          title:label, sub:'場次時間尚未公布', venue, note:'', teamIds:[], main:true, allDay:true};
}

// Minutes an event takes in an exported calendar.
export const eventMins = e => LG[e.lg].kind === 'race' && e.list !== '正賽' ? 60 : LG[e.lg].dur;

export function normalize(lg, ev){
  if(lg.kind === 'race'){
    const gp = ev.shortName || ev.name || 'Grand Prix';
    const venue = ev.circuit?.fullName || ev.venue?.fullName || '';
    const comps = ev.competitions || [];
    if(ev.allDay) return [raceWeekend(lg, gp, ev.date, venue)];
    if(!comps.length){
      return [{id:`${lg.key}-${ev.id}`, lg:lg.key, date:new Date(ev.date), grid:gp, list:gp, title:ev.name||gp,
               sub:'', venue, note:'', teamIds:[], main:true}];
    }
    return comps.map(c => {
      const s = sessionLabel(`${c.type?.abbreviation||''} ${c.type?.text||''}`);
      const st = c.status?.type || {};
      return {
        id:`${lg.key}-${ev.id}-${c.id}`, lg:lg.key, date:new Date(c.date || c.startDate || ev.date),
        grid:`${gp} ${s.label}`, list:s.label, title:`${ev.name || gp}・${s.label}`,
        sub:ev.name || gp, venue: venue || c.venue?.fullName || '',
        note: st.state==='post' ? '已結束' : st.state==='in' ? '進行中' : '',
        teamIds:[], main:s.main
      };
    });
  }
  const c = ev.competitions?.[0] || {};
  const cs = c.competitors || [];
  const h = teamInfo(cs.find(x=>x.homeAway==='home') || cs[0]);
  const a = teamInfo(cs.find(x=>x.homeAway==='away') || cs[1]);
  const st = c.status?.type || ev.status?.type || {};
  const score = `${a.score}–${h.score}`;   // same order as the matchup: away–home
  let note = '';
  if(/POSTPONED/.test(st.name||'')) note = '延期';
  else if(/CANCEL/.test(st.name||'')) note = '取消';
  else if(st.state==='post') note = (h.score!=='' && a.score!=='') ? score : '已結束';
  else if(st.state==='in') note = (h.score!=='' ? score + ' ' : '') + '進行中';
  return [{
    id:`${lg.key}-${ev.id}`, lg:lg.key, date:new Date(ev.date || c.date),
    grid: `${a.abbr} @ ${h.abbr}`,
    list: `${a.short} @ ${h.short}`,
    title: `${a.name} @ ${h.name}`,
    sub:'', venue: c.venue?.fullName || '', note,
    teamIds: [h.id, a.id].filter(Boolean), main:true,
    teams: [h, a].filter(t => t.id).map(t => ({id:t.id, name:t.name, abbr:t.abbr}))
  }];
}
