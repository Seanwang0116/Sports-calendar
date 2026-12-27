// The league page on phones: a glass tile for each league the user follows, the others below.
// Tap a tile to stop following, hold it to move it, and tap its dots for the options.
import {LEAGUES, LG} from '../config.js';
import {outlook} from '../data/schedule.js';
import {app, saveState, state} from '../state.js';
import {$, bindBackdrop, dayStart, hm, narrowMQ} from '../utils.js';
import {isHl} from './event-button.js';
import {yieldTouch} from './pager.js';
import {openTeams} from './team-picker.js';

const HOLD = 350, SLOP = 8, MOVE = 280;   // ms, px, ms
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const grid = $('#myLeagues'), more = $('#moreLeagues'), scroller = $('.sheet-body');

const BALL = '<circle cx="12" cy="12" r="8.6"/>';
const SOCCER = BALL + '<path d="M12 8.3l3.5 2.6-1.3 4.1H9.8l-1.3-4.1zM12 8.3V3.6M15.5 10.9l4.5-1.3M14.2 15l2.7 3.9M9.8 15l-2.7 3.9M8.5 10.9L4 9.6"/>';
const ICONS = {
  nba: BALL + '<path d="M12 3.4v17.2M3.4 12h17.2M6 5.8c3.4 3.4 3.4 9 0 12.4M18 5.8c-3.4 3.4-3.4 9 0 12.4"/>',
  mlb: BALL + '<path d="M6.2 5.7c2.9 3.6 2.9 9 0 12.6M17.8 5.7c-2.9 3.6-2.9 9 0 12.6M8.9 9.2l-1.8.6M9.1 12.9l-1.9-.3M15.1 9.2l1.8.6M14.9 12.9l1.9-.3"/>',
  f1: '<path d="M5.5 21V4.2M5.5 4.5c4.4-2 8.2 2 13 0V14c-4.8 2-8.6-2-13 0M10 4v9.2M14.3 5v9.3M5.5 9.2c4.4-2 8.2 2 13 0"/>',
  motogp: '<path d="M3.8 13.5C3.8 8 7.6 4 12.7 4c4.7 0 7.8 3.4 7.8 8.2v5.3c0 1-.8 1.8-1.8 1.8h-5.2c-1.3 0-2.3-.7-2.9-1.8l-1-1.9H5.3c-.9 0-1.5-.8-1.5-2.1zM20.4 10.4h-6.6c-1.7 0-2.7 1.5-2 3 .5 1.1 1.4 1.7 2.6 1.7h6.1"/>',
  nfl: '<path d="M4.5 19.5c-1.5-8 5-16 15-15 1 10-7 16.5-15 15zM8.5 15.5l7-7M10 11.5l2.5 2.5M12.2 9.3l2.5 2.5"/>',
  nhl: '<path d="M6 3.5l6.5 13.3c.6 1.2 1.7 2 3 2h3.2c1 0 1.8-.8 1.8-1.7s-.8-1.7-1.8-1.7h-2.5L10 3.5"/><ellipse cx="6" cy="18" rx="3" ry="1.5"/>',
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[key] || SOCCER}</svg>`;

let onFollow = () => {}, onOption = () => {};
let optionsFor = null;   // the league whose options are open

// Every league once, in the user's order.
const order = () => [...new Set([...(Array.isArray(state.order) ? state.order : []), ...LEAGUES.map(l => l.key)])].filter(k => LG[k]);
const followed = () => order().filter(k => state.enabled[k]);

/* The tiles */

function followedTile(key){
  const x = document.createElement('div');
  x.className = 'tile surface ' + (isHl({lg: key}) ? 'stained' : 'lit');
  x.dataset.key = x.dataset.lg = key;
  x.innerHTML = `<button class="face" aria-pressed="true">${icon(key)}<b>${LG[key].name}</b><small>&nbsp;</small></button>`
    + `<button class="dots" aria-label="${LG[key].name} 的選項" aria-haspopup="dialog"><span aria-hidden="true">···</span></button>`;
  x.firstChild.onclick = () => onFollow(key, false);
  x.lastChild.onclick = () => openOptions(key);
  return x;
}

function otherTile(key){
  const x = document.createElement('div');
  x.className = 'tile other';
  x.dataset.key = key;
  x.innerHTML = `<button class="face" aria-pressed="false">${icon(key)}<b>${LG[key].name}</b><span aria-hidden="true">+</span></button>`;
  x.firstChild.onclick = () => onFollow(key, true);
  return x;
}

const tiles = () => [...document.querySelectorAll('#leagueTiles .tile')];
const spots = () => new Map(tiles().map(x => [x.dataset.key, x.getBoundingClientRect()]));

// Lets the tiles glide from where they were seen to where they are now, also when they were still moving.
const glides = new WeakMap();
function glide(before, except){
  if(calm.matches || !narrowMQ.matches) return;
  const all = tiles().filter(x => x !== except && before.has(x.dataset.key));
  for(const x of all) glides.get(x)?.cancel();
  const after = all.map(x => x.getBoundingClientRect());
  all.forEach((x, i) => {
    const a = before.get(x.dataset.key), b = after[i], size = a.width / b.width;
    const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
    if(Math.abs(dx) + Math.abs(dy) < .5 && size === 1) return;
    glides.set(x, x.animate([{transform:`translate(${dx}px,${dy}px) scale(${size})`}, {transform:'none'}], {duration:MOVE, easing:'cubic-bezier(.2,.8,.25,1)'}));
  });
}

export function renderTiles(){
  if(sort.phase !== 'idle' && sort.phase !== 'pressing'){ sort.redraw = true; return refreshTiles(); }
  endPress();
  const before = spots(), focused = document.activeElement?.closest?.('#leagueTiles .tile')?.dataset.key;
  const mine = followed(), others = order().filter(k => !state.enabled[k]);
  grid.replaceChildren(...mine.map(followedTile));
  more.replaceChildren(...others.map(otherTile));
  $('#noLeagues').hidden = mine.length > 0;
  $('#moreTitle').hidden = !others.length;
  $('.tracked').textContent = `追蹤 ${mine.length} 個`;
  if(focused) tiles().find(x => x.dataset.key === focused)?.firstChild.focus({preventScroll:true});
  glide(before);
  refreshTiles();
  if($('#lgDlg').open) drawOptions();
}

// "今天 23:30", "明天 08:30", "3/15 02:00"
function whenText(e, now){
  const days = Math.round((dayStart(e.date) - dayStart(now)) / 864e5);
  const day = days <= 0 ? '今天' : days === 1 ? '明天' : `${e.date.getMonth()+1}/${e.date.getDate()}`;
  return e.allDay ? day : `${day} ${hm(e.date)}`;
}

// Fills in the next game and this month's games.
export function refreshTiles(){
  for(const x of grid.children) describe(x);
}
async function describe(x){
  const lg = LG[x.dataset.key], now = new Date();
  const {next, count, known} = await outlook(lg, now);
  if(!x.isConnected) return;
  const text = !known ? (app.failed.some(f => f.startsWith(lg.name + '（')) ? '載入失敗' : '載入中…')
    : `${next ? whenText(next, now) : '近期沒有比賽'} · 本月 ${count} 場`;
  x.querySelector('small').textContent = text;
  x.firstChild.setAttribute('aria-label', `${lg.name}，${text}。取消追蹤`);
}

/* The options */

function openOptions(key){
  optionsFor = LG[key];
  drawOptions();
  $('#lgDlg').showModal();
}

function drawOptions(){
  const lg = optionsFor, {key} = lg, box = $('#lgBody'), mine = followed(), at = mine.indexOf(key);
  const focused = box.contains(document.activeElement) ? document.activeElement.dataset.do : null;
  const picked = (state.teams[key] || []).length;
  const row = (opt, text) => `<label class="opt">${text}<input class="switch" type="checkbox" data-do="${opt}" ${state[key + opt] ? 'checked' : ''}></label>`;
  box.innerHTML = `<h3>${icon(key)}${lg.name}</h3><div class="opts">`
    + (lg.kind === 'race' ? row('Main', '只看排位、衝刺與正賽') : `<button class="opt" data-do="teams">球隊<span>${picked ? `已選 ${picked} 隊` : '全部球隊'} ›</span></button>`)
    + (lg.highlight ? row('Highlight', '在日曆上醒目顯示') : '')
    + `</div><div class="dlg-actions"><button class="btn" data-do="back" ${at <= 0 ? 'disabled' : ''}>往前移</button><button class="btn" data-do="on" ${at < 0 || at === mine.length - 1 ? 'disabled' : ''}>往後移</button><button class="btn primary" data-do="done">完成</button></div>`;
  for(const x of box.querySelectorAll('input')) x.onchange = () => onOption(key + x.dataset.do, x.checked);
  for(const b of box.querySelectorAll('button')) b.onclick = () => {
    const {do: what} = b.dataset;
    if(what === 'done') $('#lgDlg').close();
    else if(what === 'teams') openTeams(lg);
    else moveBy(key, what === 'back' ? -1 : 1);
  };
  if(focused) (box.querySelector(`[data-do="${focused}"]:not(:disabled)`) || box.querySelector('[data-do="done"]')).focus();
}

function moveBy(key, step){
  const mine = followed(), i = mine.indexOf(key), j = i + step;
  if(i < 0 || j < 0 || j >= mine.length) return;
  [mine[i], mine[j]] = [mine[j], mine[i]];
  keep(mine);
  renderTiles();
}

// Stores a new order of the followed leagues; the others keep their places in between.
function keep(mine){
  const rest = [...mine];
  state.order = order().map(k => state.enabled[k] ? rest.shift() : k);
  saveState();
}

/* Moving a tile: idle → pressing → dragging → dropping → idle */

const sort = {phase:'idle', tile:null, timer:0, x:0, y:0, grabX:0, grabY:0, slots:[], start:[], redraw:false, frame:0};
let ignoreClickUntil = 0;

function endPress(){
  if(sort.phase !== 'pressing') return;
  clearTimeout(sort.timer);
  sort.tile.classList.remove('press');
  sort.phase = 'idle';
}

function press(e){
  if(sort.phase === 'pressing') return endPress();      // a second finger
  if(sort.phase === 'dragging') return drop(false, e);
  const tile = e.target.closest('.tile');
  if(sort.phase !== 'idle' || !narrowMQ.matches || e.touches.length > 1 || !tile || e.target.closest('.dots')) return;
  const t = e.touches[0];
  Object.assign(sort, {phase:'pressing', tile, x:t.clientX, y:t.clientY});
  tile.classList.add('press');
  sort.timer = setTimeout(lift, HOLD);
}

// A tick under the finger. iPhones have no vibration API; up to iOS 26.4 they tick when a switch
// is flipped through its label, and later versions give web pages no way to do it.
function buzz(){
  if(navigator.vibrate){ navigator.vibrate(12); return; }
  if(!('switch' in HTMLInputElement.prototype)) return;
  const label = document.createElement('label');
  label.style.display = 'none';
  label.innerHTML = '<input type="checkbox" switch>';
  document.head.append(label);
  label.click();
  label.remove();
}

function lift(){
  if(!yieldTouch()) return endPress();   // the pages are already moving
  const {tile} = sort, box = grid.getBoundingClientRect();
  tile.classList.remove('press');
  tile.classList.add('held');
  buzz();
  Object.assign(sort, {
    phase:'dragging', redraw:false, start:[...grid.children],
    slots:[...grid.children].map(x => ({x:x.offsetLeft, y:x.offsetTop})),
    grabX: sort.x - box.left - tile.offsetLeft, grabY: sort.y - box.top - tile.offsetTop,
  });
  follow();
}

// Runs on every frame while a tile is held, because the page may scroll under the finger.
function follow(){
  if(sort.phase !== 'dragging') return;
  const {tile, slots} = sort, top = scroller.getBoundingClientRect().top + 50, bottom = $('.tabs').getBoundingClientRect().top - 30;
  const push = sort.y < top ? sort.y - top : sort.y > bottom ? sort.y - bottom : 0;
  if(push) scroller.scrollTop += Math.max(-9, Math.min(9, push / 5));
  const box = grid.getBoundingClientRect(), x = sort.x - box.left - sort.grabX, y = sort.y - box.top - sort.grabY;
  const far = s => Math.hypot(s.x - x, s.y - y);
  const at = [...grid.children].indexOf(tile), to = slots.reduce((best, s, i) => far(s) < far(slots[best]) - 6 ? i : best, at);
  if(to !== at) shift(at, to);
  tile.style.transform = `translate(${x - tile.offsetLeft}px,${y - tile.offsetTop}px) scale(1.06)`;
  sort.frame = requestAnimationFrame(follow);
}

// Moves the tiles between two places to the other side of the held one, which stays in the page.
function shift(at, to){
  const before = spots(), all = [...grid.children];
  if(to > at) sort.tile.before(...all.slice(at + 1, to + 1));
  else sort.tile.after(...all.slice(to, at));
  glide(before, sort.tile);
}

function drop(done, e){
  const {tile} = sort;
  cancelAnimationFrame(sort.frame);
  sort.phase = 'dropping';
  ignoreClickUntil = (e?.timeStamp ?? performance.now()) + 450;
  const before = spots();
  tile.style.transform = '';
  if(done) keep([...grid.children].map(x => x.dataset.key));
  else grid.replaceChildren(...sort.start);
  tile.classList.replace('held', 'dropped');
  glide(before);
  setTimeout(() => {
    tile.classList.remove('dropped');
    sort.phase = 'idle';
    if(sort.redraw) renderTiles();
  }, calm.matches ? 0 : MOVE);
}

export function initTiles(actions){
  ({onFollow, onOption} = actions);
  grid.addEventListener('touchstart', press, {passive:true});
  // Not passive: once a tile is held, the page must not scroll with it.
  grid.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if(sort.phase === 'dragging'){ e.preventDefault(); sort.x = t.clientX; sort.y = t.clientY; }
    else if(sort.phase === 'pressing' && Math.hypot(t.clientX - sort.x, t.clientY - sort.y) > SLOP) endPress();
  }, {passive:false});
  grid.addEventListener('touchend', e => { if(sort.phase === 'dragging') drop(true, e); else endPress(); }, {passive:true});
  grid.addEventListener('touchcancel', e => { if(sort.phase === 'dragging') drop(false, e); else endPress(); }, {passive:true});
  grid.addEventListener('contextmenu', e => { if(narrowMQ.matches) e.preventDefault(); });
  grid.addEventListener('click', e => { if(e.isTrusted && e.timeStamp < ignoreClickUntil){ e.stopPropagation(); e.preventDefault(); } }, true);
  narrowMQ.addEventListener('change', () => { if(sort.phase === 'dragging') drop(false); else endPress(); $('#lgDlg').close(); });
  bindBackdrop($('#lgDlg'));
}
