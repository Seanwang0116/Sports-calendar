// Connection test, shown in the day dialog.
import {API, LEAGUES, LG} from '../config.js';
import {app} from '../state.js';
import {$, addDays, ymd} from '../utils.js';

export let inFrame = false; try{ inFrame = window.self !== window.top; }catch(e){ inFrame = true; }

export async function diagnose(){
  const lg = LEAGUES.find(l => !l.localOnly && app.failed.some(f => f.startsWith(l.name))) || LG.nba;
  const t = new Date(), d0 = ymd(t), d6 = ymd(addDays(t,6));
  const base = `${API}/${lg.sport}/${lg.league}`;
  const tests = [
    ['F1（對照組）', `${API}/racing/f1/scoreboard`],
    [`${lg.name} 不帶日期`, `${base}/scoreboard`],
    [`${lg.name} 單日`, `${base}/scoreboard?dates=${d0}`],
    [`${lg.name} 7 天區間`, `${base}/scoreboard?dates=${d0}-${d6}`],
    [`${lg.name} 7 天區間＋limit`, `${base}/scoreboard?dates=${d0}-${d6}&limit=500`],
    [`${lg.name} 球隊名單`, `${base}/teams`],
  ];
  const body = $('#dayBody');
  body.innerHTML = '<h3>診斷連線</h3><p class="muted">測試中…</p>';
  $('#dayDlg').showModal();
  const lines = [`開啟方式：${location.protocol}${inFrame ? '（在框架內）' : ''}`, `瀏覽器：${navigator.userAgent}`];
  for(const [name, url] of tests){
    try{
      const r = await fetch(url);
      let extra = '';
      if(r.ok){ try{ const j = await r.json(); extra = `，${(j.events || j.sports?.[0]?.leagues?.[0]?.teams || []).length} 筆`; }catch(e){ extra = '，不是 JSON'; } }
      lines.push(`${r.ok ? '✓' : '✗'} ${name}：HTTP ${r.status}${extra}`);
    }catch(e){
      lines.push(`✗ ${name}：連線被拒（${e.name}: ${e.message}）`);
    }
  }
  const text = lines.join('\n');
  body.innerHTML = '<h3>診斷連線</h3><p class="muted">把下面的結果複製給 Claude。</p>';
  const pre = document.createElement('pre');
  pre.style.cssText = 'white-space:pre-wrap;word-break:break-all;font-size:12.5px;background:var(--soft);padding:12px;border-radius:8px;margin:0;overflow:auto';
  pre.textContent = text;
  const act = document.createElement('div'); act.className = 'dlg-actions';
  const c = document.createElement('button'); c.className = 'btn'; c.textContent = '關閉'; c.onclick = () => $('#dayDlg').close();
  const cp = document.createElement('button'); cp.className = 'btn primary'; cp.textContent = '複製結果';
  cp.onclick = async () => { try{ await navigator.clipboard.writeText(text); cp.textContent = '已複製'; }catch(e){ cp.textContent = '請手動選取複製'; } };
  act.append(c, cp);
  body.append(pre, act);
}
