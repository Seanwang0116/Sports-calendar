// The dialog for choosing teams of a league.
import {fetchTeams, teamsFromEvents} from '../data/teams.js';
import {saveState, state} from '../state.js';
import {$, bindBackdrop, esc} from '../utils.js';

const teamCache = new Map();
let pickLg = null, pickSel = new Set(), pickTeams = [];

let onChange = () => {};
export function initTeamPicker(actions){ ({onChange} = actions); }

function renderTeamList(){
  const q = $('#teamSearch').value.trim().toLowerCase();
  const box = $('#teamList'); box.textContent = '';
  pickTeams.filter(t => !q || t.name.toLowerCase().includes(q) || (t.abbr||'').toLowerCase().includes(q)).forEach(t => {
    const l = document.createElement('label');
    l.innerHTML = `<input type="checkbox" ${pickSel.has(t.id)?'checked':''}><span>${esc(t.name)}</span><span class="ab num">${esc(t.abbr)}</span>`;
    l.querySelector('input').onchange = e => { e.target.checked ? pickSel.add(t.id) : pickSel.delete(t.id); };
    box.append(l);
  });
}

export async function openTeams(lg){
  pickLg = lg; pickSel = new Set(state.teams[lg.key] || []); pickTeams = [];
  $('#teamTitle').textContent = `${lg.name}：選擇球隊`;
  $('#teamSearch').value = '';
  $('#teamList').innerHTML = '<p class="muted" style="padding:12px">載入球隊名單中…</p>';
  $('#teamDlg').showModal();
  let teams = teamCache.get(lg.key);
  if(!teams){
    teams = await fetchTeams(lg);
    if(teams.length) teamCache.set(lg.key, teams);
  }
  if(!teams.length) teams = teamsFromEvents(lg);
  if(!teams.length){
    $('#teamList').innerHTML = '<p class="muted" style="padding:12px">找不到球隊名單。這個月份可能還沒有這個聯賽的比賽，切到有比賽的月份再試一次。</p>';
    return;
  }
  if(pickLg !== lg) return;
  pickTeams = teams;
  renderTeamList();
}

$('#teamSearch').oninput = renderTeamList;
$('#teamClear').onclick = () => { pickSel.clear(); renderTeamList(); };
$('#teamDone').onclick = () => $('#teamDlg').close();
$('#teamDlg').addEventListener('close', () => {
  if(!pickLg) return;
  const ids = [...pickSel];
  state.teams[pickLg.key] = ids;
  state.teamNames[pickLg.key] = pickTeams.filter(t => pickSel.has(t.id)).map(t => t.abbr || t.name);
  pickLg = null; saveState(); onChange();
});
bindBackdrop($('#teamDlg'));
