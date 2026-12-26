// All events of one day.
import {WD} from '../config.js';
import {$, bindBackdrop} from '../utils.js';
import {dayList} from './day-list.js';

export function openDay(d, list){
  const body = $('#dayBody');
  body.innerHTML = `<h3>${d.getMonth()+1} 月 ${d.getDate()} 日（週${WD[d.getDay()]}）・${list.length} 場</h3>`;
  const box = document.createElement('div'); box.className = 'daylist';
  box.append(dayList(list));
  const act = document.createElement('div'); act.className = 'dlg-actions';
  const c = document.createElement('button'); c.className = 'btn'; c.textContent = '關閉'; c.onclick = () => $('#dayDlg').close();
  act.append(c);
  body.append(box, act);
  $('#dayDlg').showModal();
}

bindBackdrop($('#dayDlg'));
