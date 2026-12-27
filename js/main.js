// Entry point: connects the modules and starts the page.
import {APP_DATE, APP_VERSION} from './config.js';
import {loadSchedule, resetSchedule} from './data/schedule.js';
import {exportIcs} from './export-ics.js';
import {app} from './state.js';
import {arrive, initCalendar, prepareMonth, render, showSelected} from './ui/calendar.js';
import {closeSheet, initLeagueSheet} from './ui/league-sheet.js';
import {refreshTiles} from './ui/league-tiles.js';
import {initLeagues, renderLeagues} from './ui/leagues.js';
import {initPager} from './ui/pager.js';
import {initSplash} from './ui/splash.js';
import {initStatus, setStatus} from './ui/status.js';
import {openSub} from './ui/subscription.js';
import {initTeamPicker} from './ui/team-picker.js';
import {initUpdates} from './update.js';
import {$, bindBackdrop, dayStart, narrowMQ} from './utils.js';

const load = () => loadSchedule({onLoading: () => setStatus('載入賽程中…'), onChange: () => { render(); refreshTiles(); }});

// Select a day. In another month that month is loaded first, then the pages go to the day.
async function goTo(d, {open = true} = {}){
  const day = app.selected = dayStart(d);
  if(day.getMonth() !== app.cursor.getMonth() || day.getFullYear() !== app.cursor.getFullYear()){
    app.cursor = new Date(day.getFullYear(), day.getMonth(), 1);
    render(); await load();
    if(app.selected !== day) return;   // the user has moved on
  }else if(!narrowMQ.matches) render();
  showSelected({open});
}

// The month `offset` months away: today if it is this month, else its first day.
function moveMonth(offset){
  const first = new Date(app.cursor.getFullYear(), app.cursor.getMonth() + offset, 1), now = new Date();
  goTo(first.getFullYear() === now.getFullYear() && first.getMonth() === now.getMonth() ? now : first, {open:false});
}

initStatus({onReload: () => { resetSchedule(); load(); }});
initLeagues({load, render});
initLeagueSheet();
initCalendar({goTo});
initSplash();
initTeamPicker({onChange: () => { renderLeagues(); render(); }});

const onAll = (selector, action) => document.querySelectorAll(selector).forEach(b => b.onclick = () => action(b));
onAll('[data-move]', b => moveMonth(+b.dataset.move));
onAll('[data-act="today"]', () => goTo(new Date()));
onAll('[data-act="export"]', () => { closeSheet(); exportIcs(); });
onAll('[data-act="sub"]', openSub);
bindBackdrop($('#dayDlg'));   // the connection test opens it
document.querySelectorAll('.ver').forEach(v => { v.textContent = `版本 ${APP_VERSION}（${APP_DATE}）`; });
narrowMQ.addEventListener('change', () => { render(); showSelected(); });

renderLeagues();
render();
load().then(() => { showSelected(); window.splash?.ready(); });
initPager({onMove: prepareMonth, onArrive: page => { arrive(page); if(page === 'leagues') refreshTiles(); }});
initUpdates();
