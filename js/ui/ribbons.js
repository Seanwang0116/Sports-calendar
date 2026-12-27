// Highlighted leagues as ribbons: one for each run of days with events in a week.
import {LEAGUES, LG} from '../config.js';
import {addDays, dayKey, esc} from '../utils.js';
import {isHl} from './event-button.js';

// ESPN puts a sponsor in front of F1 names. A ribbon only has room for the place.
const PLACES = ['Abu Dhabi','Australian','Austrian','Azerbaijan','Bahrain','Barcelona-Catalunya','Belgian','British','Canadian','Chinese','Dutch',
  'Emilia Romagna','Hungarian','Italian','Japanese','Las Vegas','Mexico City','Miami','Monaco','Portuguese','Qatar','Saudi Arabian','Singapore',
  'Spanish','São Paulo','Turkish','United States'];
const PLACE = new RegExp(`(?:${PLACES.join('|')}) (?:Grand Prix|GP).*`);
const raceName = e => {
  const name = e.allDay ? e.title : e.sub || e.title;
  return (name.match(PLACE)?.[0] || name).replace('Grand Prix', 'GP');
};

const spanOf = e => e.allDay ? 3 : 1;   // a race weekend without session times

// Rows of {lg, from, days, name}; `from` counts from Monday. Ribbons in one row never overlap.
export function weekRibbons(monday, byDay){
  const rows = [];
  for(const {key} of LEAGUES.filter(l => l.highlight)){
    const on = Array(7).fill(null);
    for(let i=0; i<7; i++){
      for(const e of byDay.get(dayKey(addDays(monday, i))) || []){
        if(e.lg !== key || !isHl(e)) continue;
        for(let n=i; n < Math.min(7, i + spanOf(e)); n++) on[n] ??= e;
      }
    }
    for(let i=0; i<7; i++){
      if(!on[i]) continue;
      let days = 1;
      while(on[i + days]) days++;
      const ribbon = {lg:key, from:i, days, name: LG[key].kind === 'race' ? raceName(on[i]) : ''};
      let row = rows.find(r => r.every(x => x.from + x.days <= i || i + days <= x.from));
      if(!row) rows.push(row = []);
      row.push(ribbon);
      i += days;
    }
  }
  return rows;
}

// How many ribbon rows a day has to leave room for.
export const rowsAt = (rows, day) => rows.reduce((n, row, y) => row.some(r => r.from <= day && day < r.from + r.days) ? y + 1 : n, 0);

// Ribbons repeat what the day buttons say, so screen readers skip them.
// On phones (`short`) a ribbon one day wide only has room for the league.
export function ribbonHtml(rows, short){
  return rows.flatMap((row, y) => row.map(({lg, from, days, name}) => {
    const tiny = short && days === 1;
    const league = tiny ? LG[lg].name.replace(/GP$/, '') : LG[lg].name;
    const text = tiny ? '' : days > 1 ? name : name.replace(/ GP$/, '');
    return `<span class="ribbon stained${tiny ? ' tiny' : ''}" aria-hidden="true" data-lg="${lg}" style="grid-column:${from+1}/span ${days};--y:${y}"><b>${esc(league)}</b>${text ? ' ' + esc(text) : ''}</span>`;
  })).join('');
}
