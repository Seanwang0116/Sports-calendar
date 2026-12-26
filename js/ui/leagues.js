// The league options in the sidebar.
import {LEAGUES} from '../config.js';
import {saveState, state} from '../state.js';
import {$, esc} from '../utils.js';
import {openTeams} from './team-picker.js';

let load = () => {}, render = () => {};
export function initLeagues(actions){ ({load, render} = actions); }

export function renderLeagues(){
  const box = $('#leagueList'); box.textContent = '';
  for(const lg of LEAGUES){
    const on = !!state.enabled[lg.key];
    const div = document.createElement('div');
    div.className = 'lg' + (on ? '' : ' off');
    div.style.setProperty('--c', lg.color);
    div.innerHTML = `<label class="lg-main"><input type="checkbox" ${on?'checked':''}><span>${esc(lg.name)}</span></label>`;
    div.querySelector('input').onchange = e => {
      state.enabled[lg.key] = e.target.checked; saveState(); renderLeagues(); load();
    };
    if(on){
      if(lg.kind === 'race'){
        const l = document.createElement('label'); l.className = 'lg-sub';
        l.innerHTML = `<input type="checkbox" ${state[lg.key + 'Main']?'checked':''}>只看排位、衝刺與正賽`;
        l.querySelector('input').onchange = e => { state[lg.key + 'Main'] = e.target.checked; saveState(); render(); };
        div.append(l);
      }else{
        const b = document.createElement('button'); b.className = 'lg-sub';
        const n = (state.teams[lg.key] || []).length;
        const names = (state.teamNames[lg.key] || []);
        b.textContent = n ? (n <= 2 && names.length ? names.join('、') : `已選 ${n} 隊`) : '全部球隊 · 選球隊';
        b.onclick = () => openTeams(lg);
        div.append(b);
      }
      if(lg.highlight){
        const h = document.createElement('label'); h.className = 'lg-sub';
        h.innerHTML = `<input type="checkbox" ${state[lg.key + 'Highlight']?'checked':''}>在日曆上醒目顯示`;
        h.querySelector('input').onchange = e => { state[lg.key + 'Highlight'] = e.target.checked; saveState(); render(); };
        div.append(h);
      }
    }
    box.append(div);
  }
}
