// The three pages of the phone layout lie side by side and follow the finger, and so does the glass
// thumb on the tab bar. `pos` is where both are: 0 list, 1 month, 2 leagues, or anything between.
import {app} from '../state.js';
import {$, narrowMQ} from '../utils.js';
import * as tabBar from './tab-bar.js';

const PAGES = ['list', 'month', 'leagues'];   // in the order of the tabs
const EDGE = 24;                   // iOS uses swipes from the edge to go back
const SPRING = 17;                 // higher stops sooner
const calm = matchMedia('(prefers-reduced-motion:reduce)');

const pages = [$('#listPage'), $('#monthPage'), $('#leagueSheet')], LAST = pages.length - 1;
const bar = $('.tabs'), knob = $('.thumb'), tabs = [...bar.querySelectorAll('button')];

let onMove = () => {}, onArrive = () => {};
let pos = 0;
let home = 0;            // the page that is shown, or that the pages are moving to
let touch = null;        // the finger: {onBar, dragging, grabbed, x, y, pos, lag, track}
let run = null;          // the spring: {from, speed, moves}
let ignoreClickUntil = 0;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
// Past the ends the pages give way less and less.
const stretch = n => {
  const over = n < 0 ? -n : Math.max(0, n - LAST), soft = 1 - 1/(over*.55 + 1);
  return n < 0 ? -soft : n > LAST ? LAST + soft : n;
};
const pageAt = (i, p) => `translateX(${(i - p) * 100}%)`;
const thumbAt = p => `translateX(${clamp(p, -.06, LAST + .06) * 100}%)`;

function place(){
  pages.forEach((page, i) => { page.style.transform = pageAt(i, pos); });
  knob.style.transform = thumbAt(pos);
}

const light = i => tabs.forEach((b, n) => b.classList.toggle('on', n === i));

// A spring without bounce, `t` seconds after it was let go.
const springAt = (from, to, speed, t) => to + (from - to + (speed + SPRING*(from - to))*t) * Math.exp(-SPRING*t);

// Where the pages are now, also while the spring moves them.
const now = () => run ? springAt(run.from, home, run.speed, (run.moves[0].currentTime || 0) / 1000) : pos;
const lift = on => tabBar.lift(on, now);

// Stops the spring where it is.
function stop(){
  if(!run) return;
  pos = now();
  place();
  run.moves.forEach(m => m.cancel());
  run = null;
}

function rest(){
  run?.moves.forEach(m => m.cancel());
  run = null;
  pos = home;
  place(); lift(false); light(home);
  pages.forEach((page, i) => { page.inert = i !== home; });
  onArrive(PAGES[home]);
}

// Lets go: the pages carry on at `speed` (pages per second) and settle on page `to`.
function settle(to, speed = 0){
  stop();
  if(to !== home) tabBar.expand();
  home = to;
  app.page = PAGES[to];
  tabs.forEach(b => b.setAttribute('aria-current', b.dataset.page === app.page ? 'page' : 'false'));
  pages[to].inert = false;
  light(to);
  if(calm.matches || !narrowMQ.matches || pos === to) return rest();
  const from = pos, most = SPRING*Math.abs(from - to);
  speed = clamp(speed, -most, most);   // no overshoot
  const steps = 40, duration = 640;
  const path = Array.from({length: steps + 1}, (_, n) => n === steps ? to : springAt(from, to, speed, n/steps*duration/1000));
  const move = (el, css) => el.animate(path.map(p => ({transform: css(p)})), {duration, fill:'both'});
  // Transforms on their own run off the main thread, so they stay smooth while the page is busy.
  const moves = [...pages.map((el, i) => move(el, p => pageAt(i, p))), move(knob, thumbAt)];
  const mine = run = {from, speed, moves};
  setTimeout(() => { if(run === mine) lift(false); }, 170);
  moves[0].onfinish = () => { if(run === mine) rest(); };
}

export function showPage(page){
  const to = PAGES.indexOf(page);
  if(to === home || touch?.dragging) return;
  onMove();
  lift(true);
  settle(to);
}

// How fast the pages moved just before the finger left.
function speedOf(track, now){
  const recent = track.filter(s => now - s.time < 90);
  if(recent.length < 2) return 0;
  const a = recent[0], b = recent.at(-1);
  return (b.pos - a.pos) / Math.max(8, b.time - a.time) * 1000;
}

// Where the thumb would be with its middle under the finger.
const tabUnder = x => (x - bar.getBoundingClientRect().left)/knob.offsetWidth - .5;

function drag(e){
  const {clientX: x} = e.touches[0];
  if(touch.onBar){
    if(Math.abs(touch.lag) > .5) touch.lag *= .8;   // started on another tab: the thumb catches up
    pos = stretch(tabUnder(x) + touch.lag);
    light(clamp(Math.round(pos), 0, LAST));
  }else pos = stretch(touch.pos - (x - touch.x)/innerWidth);
  touch.track.push({time: e.timeStamp, pos});
  if(touch.track.length > 12) touch.track.shift();
  place();
}

// Leaves the finger to someone else (league-tiles.js), unless the pages already follow it.
export function yieldTouch(){
  if(touch?.dragging) return false;
  touch = null;
  return true;
}

function onStart(e){
  if(e.touches.length > 1){ letGo(false, e); return; }
  touch = null;
  const t = e.touches[0], onBar = bar.contains(e.target);
  if(!narrowMQ.matches || zoomed() || e.target.closest('.weeks:not(.all)')) return;
  if(!onBar && (t.clientX < EDGE || t.clientX > innerWidth - EDGE)) return;
  touch = {onBar, dragging:false, grabbed:false, x:t.clientX, y:t.clientY, track:[]};
  follow(e.target);
  if(onBar) lift(true);
  else if(run){   // catch the pages in mid-air
    stop();
    Object.assign(touch, {dragging:true, grabbed:true, pos});
  }
}

// Listens on what was touched: if the page is redrawn under the finger, main no longer hears of it.
const ENDS = {touchmove: onTouchMove, touchend: e => letGo(true, e), touchcancel: e => letGo(false, e)};
let followed = null;
function follow(el){
  for(const type in ENDS){
    followed?.removeEventListener(type, ENDS[type]);
    el.addEventListener(type, ENDS[type], {passive:true});
  }
  followed = el;
}

function onTouchMove(e){
  if(!touch || e.touches.length > 1) return;
  if(!touch.dragging){
    const {clientX: x, clientY: y} = e.touches[0], dx = x - touch.x, dy = y - touch.y;
    if(touch.onBar){
      if(Math.abs(dx) < 6) return;
      stop();
      touch.lag = pos - tabUnder(x);
    }else{
      if(Math.hypot(dx, dy) < 12) return;
      if(Math.abs(dx) < Math.abs(dy)){ touch = null; return; }   // scrolling
    }
    onMove();
    Object.assign(touch, {dragging:true, x, pos});   // from here on, so that nothing jumps
  }
  touch.grabbed = false;
  drag(e);
}

// The finger left. `done` is false when the phone took the gesture away.
function letGo(done, e){
  const t = touch;
  touch = null;
  if(!t) return;
  if(!t.dragging){ if(t.onBar && !run) lift(false); return; }
  ignoreClickUntil = e.timeStamp + 400;
  if(!done || t.grabbed) return settle(home);
  const speed = speedOf(t.track, e.timeStamp);
  if(t.onBar) return settle(clamp(Math.round(pos + speed*.1), 0, LAST), speed);
  const ahead = pos + speed*.25 - home;   // one page at a time, however hard the swipe
  settle(Math.abs(ahead) > .25 ? clamp(home + Math.sign(ahead), 0, LAST) : home, speed);
}

// Zoomed in, a finger moves around the page instead.
const zoomed = () => (window.visualViewport?.scale || 1) > 1.01;

export function initPager(actions){
  ({onMove, onArrive} = actions);
  const main = $('main');
  main.addEventListener('touchstart', onStart, {passive:true});
  main.addEventListener('click', e => {
    if(e.isTrusted && e.timeStamp < ignoreClickUntil){ e.stopPropagation(); e.preventDefault(); }
  }, true);
  window.visualViewport?.addEventListener('resize', () => document.documentElement.classList.toggle('zoomed', zoomed()));
  tabs.forEach(b => b.addEventListener('click', () => showPage(b.dataset.page)));

  // Wider screens show one page only, and the league options as a panel.
  const fit = () => {
    touch = null;
    settle(home);
    if(run) rest();
    if(!narrowMQ.matches) pages.forEach(p => { p.style.transform = ''; p.inert = false; });
  };
  narrowMQ.addEventListener('change', fit);
  fit();
}
