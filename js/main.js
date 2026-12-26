// Entry point: connects the modules and starts the page.
import {APP_DATE, APP_VERSION} from './config.js';
import {loadSchedule, resetSchedule} from './data/schedule.js';
import {exportIcs} from './export-ics.js';
import {app, saveState, state} from './state.js';
import {render} from './ui/calendar.js';
import {initLeagueSheet} from './ui/league-sheet.js';
import {initLeagues, renderLeagues} from './ui/leagues.js';
import {initStatus, setStatus} from './ui/status.js';
import {openSub} from './ui/subscription.js';
import {initTeamPicker} from './ui/team-picker.js';
import {$, narrowMQ} from './utils.js';

const load = () => loadSchedule({onLoading: () => setStatus('載入賽程中…'), onChange: render});

// Show the month that is `offset` months away from the one on screen.
function moveMonth(offset){
  app.cursor = new Date(app.cursor.getFullYear(), app.cursor.getMonth() + offset, 1);
  render(); load();
}

function showToday(){
  const t = new Date();
  app.cursor = new Date(t.getFullYear(), t.getMonth(), 1);
  app.scrollToToday = true;
  render(); load();
}

initStatus({onReload: () => { resetSchedule(); load(); }});
initLeagues({load, render});
initLeagueSheet();
initTeamPicker({onChange: () => { renderLeagues(); render(); }});

$('#prevBtn').onclick = () => moveMonth(-1);
$('#nextBtn').onclick = () => moveMonth(1);
$('#todayBtn').onclick = showToday;
document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { state.view = b.dataset.view; saveState(); render(); });
$('#exportBtn').onclick = exportIcs;
$('#subBtn').onclick = openSub;
$('#ver').textContent = `版本 ${APP_VERSION}（${APP_DATE}）`;
narrowMQ.addEventListener('change', render);

renderLeagues();
render();
load();
