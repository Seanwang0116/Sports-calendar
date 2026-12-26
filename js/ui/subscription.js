// The calendar subscription dialog.
import {LEAGUES} from '../config.js';
import {state} from '../state.js';
import {$, bindBackdrop, esc, hm} from '../utils.js';

function buildConfig(){
  const leagues = {};
  for(const l of LEAGUES){
    if(!state.enabled[l.key]) continue;
    if(l.kind === 'race'){ leagues[l.key] = {main_sessions_only: !!state[l.key + 'Main']}; continue; }
    const ids = state.teams[l.key] || [];
    leagues[l.key] = ids.length ? {teams: ids, team_names: (state.teamNames[l.key] || []).join('、')} : {teams: []};
  }
  return {calendar_name:'我的賽程', days_back:7, days_ahead:90, leagues};
}

async function copyText(text, btn, label){
  try{ await navigator.clipboard.writeText(text); btn.textContent = '已複製'; }
  catch(e){ btn.textContent = '請手動選取複製'; }
  setTimeout(() => { btn.textContent = label; }, 2000);
}

export async function openSub(){
  const body = $('#subBody');
  const hosted = /^https?:$/.test(location.protocol);
  const cfgText = JSON.stringify(buildConfig(), null, 2);
  body.innerHTML = `
    <h3 tabindex="-1" autofocus>日曆訂閱</h3>
    <div id="subInfo"><p class="muted">${hosted ? '檢查訂閱日曆中…' : '用 GitHub Pages 的網址開啟這個頁面後，這裡會顯示你的訂閱網址。'}</p></div>
    <h4>讓訂閱日曆跟目前的勾選一致</h4>
    <p class="muted">訂閱日曆的內容由 GitHub 上的 calendar-config.json 決定。複製下面的設定，到 GitHub 打開那個檔案，用它取代全部內容後儲存，幾分鐘後訂閱日曆就會更新。</p>
    <textarea class="cfg" readonly></textarea>
    <div class="dlg-actions"><button class="btn" data-close>關閉</button><button class="btn primary" id="copyCfg">複製設定</button></div>`;
  body.querySelector('textarea').value = cfgText;
  body.querySelector('[data-close]').onclick = () => $('#subDlg').close();
  const cb = body.querySelector('#copyCfg'); cb.onclick = () => copyText(cfgText, cb, '複製設定');
  $('#subDlg').showModal();
  if(!hosted) return;

  const base = new URL('calendar/', location.href);
  const info = body.querySelector('#subInfo');
  try{
    const r = await fetch(new URL('status.json', base), {cache:'no-store'});
    if(!r.ok) throw new Error(r.status);
    const st = await r.json();
    const icsUrl = new URL('all.ics', base).href;
    const webcal = icsUrl.replace(/^https?:/, 'webcal:');
    const t = new Date(st.updated);
    const names = Object.values(st.leagues || {}).filter(x => x.ok).map(x => `${x.name} ${x.events}`).join('、');
    info.innerHTML = `
      <p class="muted"><span class="ok">● 訂閱日曆運作中</span>　上次更新：${t.getMonth()+1}/${t.getDate()} ${hm(t)}，共 ${st.total} 場（${esc(names)}）</p>
      <div class="subrow"><input class="suburl" readonly><button class="btn" id="copyUrl">複製網址</button></div>
      <div class="sublinks">
        <a class="btn" target="_blank" rel="noopener" id="gLink">用 Google 日曆訂閱</a>
        <a class="btn" id="aLink">用 iPhone／Mac 日曆訂閱</a>
      </div>`;
    info.querySelector('.suburl').value = icsUrl;
    info.querySelector('#gLink').href = 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(webcal);
    info.querySelector('#aLink').href = webcal;
    const ub = info.querySelector('#copyUrl'); ub.onclick = () => copyText(icsUrl, ub, '複製網址');
  }catch(e){
    info.innerHTML = '<p class="muted">還沒有偵測到訂閱日曆。請先在 GitHub 完成自動更新的設定（上傳 build_ics.py、sports_calendar 資料夾、calendar-config.json 和 workflow 檔，並把 Pages 來源改成 GitHub Actions）。</p>';
  }
}

bindBackdrop($('#subDlg'));
