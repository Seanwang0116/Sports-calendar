// The league options: a list in the panel of wider screens, tiles on phones (league-tiles.js).
import {LEAGUES} from '../config.js';
import {saveState, state} from '../state.js';
import {$, esc} from '../utils.js';
import {initTiles, renderTiles} from './league-tiles.js';
import {openTeams} from './team-picker.js';

let load = () => {}, render = () => {};
export function initLeagues(actions){
  ({load, render} = actions);
  initTiles({onFollow: follow, onOption: setOption});
}

function follow(key, on){ state.enabled[key] = on; saveState(); renderLeagues(); load(); }
function setOption(name, on){ state[name] = on; saveState(); renderLeagues(); render(); }

export function renderLeagues(){
  const box = $('#leagueList'); box.textContent = '';
  for(const lg of LEAGUES){
    const on = !!state.enabled[lg.key];
    const div = document.createElement('div');
    div.className = 'lg' + (on ? '' : ' off');
    div.style.setProperty('--c', lg.color);
    div.innerHTML = `<label class="lg-main"><input type="checkbox" ${on?'checked':''}><span>${esc(lg.name)}</span></label>`;
    div.querySelector('input').onchange = e => follow(lg.key, e.target.checked);
    if(on){
      if(lg.kind === 'race'){
        const l = document.createElement('label'); l.className = 'lg-sub';
        l.innerHTML = `<input type="checkbox" ${state[lg.key + 'Main']?'checked':''}>只看排位、衝刺與正賽`;
        l.querySelector('input').onchange = e => setOption(lg.key + 'Main', e.target.checked);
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
        h.querySelector('input').onchange = e => setOption(lg.key + 'Highlight', e.target.checked);
        div.append(h);
      }
    }
    box.append(div);
  }
  renderTiles();
}
