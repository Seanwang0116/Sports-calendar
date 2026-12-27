// Entry point: connects the modules and starts the page.
import {APP_DATE, APP_VERSION} from './config.js';
import {loadSchedule, resetSchedule} from './data/schedule.js';
import {exportIcs} from './export-ics.js';
import {app} from './state.js';
import {initCalendar, render, showSelected} from './ui/calendar.js';
import {closeSheet, initLeagueSheet} from './ui/league-sheet.js';
import {initLeagues, renderLeagues} from './ui/leagues.js';
import {initStatus, setStatus} from './ui/status.js';
import {openSub} from './ui/subscription.js';
import {initSwipe} from './ui/swipe.js';
import {initTeamPicker} from './ui/team-picker.js';
import {initUpdates} from './update.js';
import {$, bindBackdrop, dayStart, narrowMQ} from './utils.js';

const load = () => loadSchedule({onLoading: () => setStatus('載入賽程中…'), onChange: render});

// Select a day. In another month that month is loaded first, then the list scrolls to the day.
async function goTo(d, {open = true} = {}){
  const day = app.selected = dayStart(d);
  if(day.getMonth() !== app.cursor.getMonth() || day.getFullYear() !== app.cursor.getFullYear()){
    app.cursor = new Date(day.getFullYear(), day.getMonth(), 1);
    render(); await load();
    if(app.selected !== day) return;   // the user has moved on
  }else if(!narrowMQ.matches || app.page === 'month') render();
  showSelected({open});
}

// The month `offset` months away: today if it is this month, else its first day.
function moveMonth(offset){
  const first = new Date(app.cursor.getFullYear(), app.cursor.getMonth() + offset, 1), now = new Date();
  goTo(first.getFullYear() === now.getFullYear() && first.getMonth() === now.getMonth() ? now : first, {open:false});
}

function showPage(page){
  if(page === app.page) return;
  app.page = page;
  render();
  if(page === 'list') showSelected({open:true, jump:true}); else scrollTo(0, 0);
}

initStatus({onReload: () => { resetSchedule(); load(); }});
initLeagues({load, render});
initLeagueSheet();
initCalendar({goTo});
initSwipe({showPage});
initTeamPicker({onChange: () => { renderLeagues(); render(); }});

$('#prevBtn').onclick = () => moveMonth(-1);
$('#nextBtn').onclick = () => moveMonth(1);
$('#todayBtn').onclick = () => goTo(new Date());
const onAll = (selector, action) => document.querySelectorAll(selector).forEach(b => b.onclick = () => action(b));
onAll('.tabs [data-page]', b => showPage(b.dataset.page));
onAll('[data-act="export"]', () => { closeSheet(); exportIcs(); });
onAll('[data-act="sub"]', openSub);
bindBackdrop($('#dayDlg'));   // the connection test opens it
$('#ver').textContent = `版本 ${APP_VERSION}（${APP_DATE}）`;
narrowMQ.addEventListener('change', () => { render(); showSelected(); });

renderLeagues();
render();
load().then(() => showSelected());
initUpdates();
