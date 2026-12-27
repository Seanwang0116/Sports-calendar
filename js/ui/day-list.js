// The games of one day on a timeline. Today also gets the next game, the current time, and a fold for finished games.
import {LG} from '../config.js';
import {eventMins} from '../data/normalize.js';
import {esc, hm} from '../utils.js';
import {isHl} from './event-button.js';
import {openEvent} from './event-dialog.js';

const PARTS = [[6,'凌晨'], [12,'上午'], [18,'下午'], [24,'晚上']];
const partOf = e => e.allDay ? '整天' : PARTS.find(([end]) => e.date.getHours() < end)[1];
const isLive = e => /進行中/.test(e.note);
const isOff = e => /延期|取消/.test(e.note);

let endedOpen = false;   // whether the user opened today's finished games

function el(tag, cls, html=''){
  const x = document.createElement(tag);
  x.className = cls; x.innerHTML = html;
  return x;
}

// The two lines that name an event: away and home, or the race and its session.
function names(e){
  if(e.teams) return e.list.split(' @ ');
  if(e.allDay) return [e.title];
  const race = (e.sub || e.title).replace(/ Grand Prix$/, ' GP');
  return race === e.list ? [race] : [race, e.list];
}

// Data can be hours old, so a game also counts as over once its usual length has passed.
function hasEnded(e, now){
  if(e.allDay || e.date > now) return false;
  const mins = (now - e.date) / 60000;
  if(isLive(e)) return mins > eventMins(e) * 2;
  return !!e.note || mins > eventMins(e);
}

// Today's games by where they stand at `now`.
function sortToday(list, now){
  const ended = list.filter(e => hasEnded(e, now));
  return {
    ended,
    started: list.filter(e => !e.allDay && e.date <= now && !ended.includes(e)),
    later: list.filter(e => e.allDay || e.date > now),
    next: list.find(e => !e.allDay && e.date > now && !isOff(e)),
  };
}

// A highlighted race: the series and session, then the race in large type.
function raceButton(e, over){
  const [race, session] = names(e);
  const where = e.allDay ? '場次時間尚未公布' : e.venue;
  const x = el('button', 'g race' + (e.list === '正賽' ? ' main' : '') + (over ? ' past' : ''),
    `<span class="series"><b>${esc(LG[e.lg].name)}</b>${esc(e.allDay ? '週末' : session || '')}${e.note ? `<span class="score">${esc(e.note)}</span>` : ''}</span>`
    + `<span class="names">${esc(race)}</span>${where ? `<span class="meta">${esc(where)}</span>` : ''}`);
  x.onclick = () => openEvent(e, x);
  return x;
}

function gameButton(e, over){
  if(isHl(e) && LG[e.lg].kind === 'race') return raceButton(e, over);
  const [a, b] = names(e);
  const where = e.allDay ? '場次時間尚未公布' : e.venue;
  const x = el('button', 'g' + (over ? ' past' : ''),
    `<span class="what"><span class="names">${esc(a)}${b ? `<i>${e.teams ? '@' : '·'}</i>${esc(b)}` : ''}</span>`
    + `<span class="meta"><b>${esc(LG[e.lg].name)}</b>${where ? ' · ' + esc(where) : ''}</span></span>`
    + (e.note ? `<span class="score">${esc(e.note)}</span>` : ''));
  x.onclick = () => openEvent(e, x);
  return x;
}

// Adds the games to `box`: one section per part of the day, one card per start time, and
// each highlighted league on a card of its own. Those in `ended` are dimmed.
function addGames(box, list, ended=[]){
  let part = null, cards = {}, time = null;
  for(const e of list){
    const p = partOf(e), t = e.allDay ? '' : hm(e.date);
    if(part?.dataset.part !== p){
      part = el('div', 'part', `<span class="period">${p}</span>`);
      part.dataset.part = p; time = null;
      box.append(part);
    }
    if(t !== time){ time = t; cards = {}; }
    const hl = isHl(e) ? e.lg : '';
    if(!cards[hl]){
      const first = !Object.keys(cards).length;
      const slot = el('div', 'slot' + (first ? '' : ' same'), first ? `<span class="tm">${t}</span>` : '');
      cards[hl] = el('div', 'box surface' + (hl ? ' stained' : ''));
      if(hl) slot.dataset.lg = cards[hl].dataset.lg = hl;
      slot.append(cards[hl]); part.append(slot);
    }
    cards[hl].append(gameButton(e, ended.includes(e)));
  }
}

function countdown(e, now){
  const m = Math.ceil((e.date - now) / 60000);
  if(m < 60) return `${m} 分鐘後`;
  return `${Math.floor(m/60)} 小時${m%60 ? ` ${m%60} 分` : ''}後`;
}

function nextCard(e, now){
  const x = el('button', 'hero' + (isHl(e) ? ' stained' : ''),
    `<span class="k"><span>下一場</span><span class="count">${countdown(e, now)}</span></span>`
    + names(e).map(n => `<span class="name">${esc(n)}</span>`).join('')
    + `<span class="f"><span class="tm">${hm(e.date)}</span><span class="where">${esc(LG[e.lg].name)}${e.venue ? '<br>' + esc(e.venue) : ''}</span></span>`);
  x.dataset.lg = e.lg;
  x.onclick = () => openEvent(e, x);
  return x;
}

function endedFold(list){
  const fold = el('div', 'ended');
  const btn = el('button', 'fold surface', `<span>已結束 ${list.length} 場</span><span class="toggle"></span>`);
  btn.onclick = () => {
    endedOpen = !endedOpen;
    document.querySelectorAll('.fold').forEach(b => showEnded(b, b.nextElementSibling));   // on both pages
  };
  addGames(fold, list, list);
  showEnded(btn, fold);
  return [btn, fold];
}

function showEnded(btn, fold){
  btn.setAttribute('aria-expanded', String(endedOpen));
  btn.lastChild.textContent = endedOpen ? '收起' : '顯示';
  fold.hidden = !endedOpen;
}

export function dayList(list){
  const box = el('div', 'games');
  addGames(box, list);
  return box;
}

// Returns the block and update(), which moves it on to the current time.
export function todayList(list){
  const wrap = el('div', 'games-wrap');
  let drawn = '', next = null;

  function update(){
    const now = new Date(), s = sortToday(list, now);
    const key = [s.ended.length, s.started.length, s.next?.id].join('|');
    if(key !== drawn){
      drawn = key; next = s.next;
      const box = el('div', 'games');
      if(s.ended.length > 1){
        box.classList.add('folded');
        box.append(...endedFold(s.ended));
        addGames(box, s.started);
      }else addGames(box, list.filter(e => !s.later.includes(e)), s.ended);
      if(s.started.length || s.later.some(e => !e.allDay)) box.append(el('div', 'nowline', '<span class="tm"></span>'));
      addGames(box, s.later);
      wrap.replaceChildren(...(next ? [nextCard(next, now)] : []), box);
    }
    if(next) wrap.querySelector('.count').textContent = countdown(next, now);
    const line = wrap.querySelector('.nowline .tm');
    if(line) line.textContent = hm(now);
  }
  update();
  return {wrap, update};
}
