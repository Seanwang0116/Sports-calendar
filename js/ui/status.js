// The status line above the games.
import {UPDATES_PAGE} from '../config.js';
import {app} from '../state.js';
import {hm, narrowMQ} from '../utils.js';
import {diagnose, inFrame} from './diagnose.js';

let onReload = () => {};
export function initStatus(actions){ ({onReload} = actions); }

const lines = document.querySelectorAll('.status');   // one on each page

export function setStatus(msg){
  for(const el of lines){
    el.textContent = '';
    if(msg){ const s = document.createElement('span'); s.textContent = msg; el.append(s); }
  }
}

// What to say when the site's data is no longer being updated.
export function lateNotice(){
  if(!app.late || app.stale) return [];
  const e = document.createElement('span'), a = document.createElement('a');
  e.textContent = `賽程已經 ${app.late} 天沒有更新，可能是 GitHub 停掉了自動更新`;
  a.textContent = '到 GitHub 重新啟用'; a.href = UPDATES_PAGE; a.target = '_blank'; a.rel = 'noopener';
  return [e, a];
}

export function renderStatus(count){ lines.forEach(el => fill(el, count)); }

function fill(el, count){
  el.textContent = '';
  const s = document.createElement('span');
  s.textContent = `本月 ${count} 場`;
  el.append(s);
  if(app.stale && !app.failed.length){
    const {all, names, date} = app.stale, e = document.createElement('span'), b = document.createElement('button');
    e.textContent = `${all ? '連不上網路，' : names.join('、') + ' '}目前是 ${date.getMonth()+1}/${date.getDate()} ${hm(date)} 的賽程`;
    b.textContent = '重新載入'; b.onclick = onReload;
    el.append(e, b);
  }
  // The list on phones opens at today, far below this line, and shows it there (calendar.js).
  if(!(narrowMQ.matches && el.closest('#listPage'))) el.append(...lateNotice());
  if(app.failed.length){
    const e = document.createElement('span'); e.className = 'err';
    if(app.blocked && inFrame){
      e.textContent = '目前是在預覽視窗裡開啟，預覽環境不允許連到 ESPN。請直接用瀏覽器開啟網站網址。';
    }else if(app.blocked){
      e.textContent = '瀏覽器連不到 ESPN，可能被廣告攔截外掛、防火牆或公司網路擋住。可以先關掉攔截外掛，或直接在網址列開啟 https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard 測試。';
    }else{
      e.textContent = `${app.failed.join('、')} 載入失敗，請確認網路連線。`;
    }
    const b = document.createElement('button'); b.textContent = '重新載入';
    b.onclick = onReload;
    const d = document.createElement('button'); d.textContent = '診斷連線';
    d.onclick = diagnose;
    el.append(e, b, d);
  }
}
