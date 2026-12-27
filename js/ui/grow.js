// On phones the card of a game swells under the finger like a drop of glass, then grows into the
// details. Closing them lets the drop run back into its card.
import {$, narrowMQ} from '../utils.js';

const WAIT = 60, SLOP = 8;          // ms and px that tell a press from the start of a scroll
const OPEN = 580, CLOSE = 320;      // ms
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const plain = () => calm.matches || !narrowMQ.matches;

// What swells for a game: its card, or only its row when the card holds several games.
function cardOf(button){
  const box = button.closest('.box');
  return box?.children.length === 1 ? box : button;
}

/* The press */

let pressed = null, timer = 0, x = 0, y = 0;

function release(){
  clearTimeout(timer);
  pressed?.classList.remove('pressed');
  pressed = null;
}

const main = $('main');
main.addEventListener('touchstart', e => {
  release();
  const button = e.target.closest('.g, .hero');
  if(!button || e.touches.length > 1 || plain()) return;
  ({clientX: x, clientY: y} = e.touches[0]);
  pressed = cardOf(button);
  timer = setTimeout(() => pressed.classList.add('pressed'), WAIT);
}, {passive:true});
main.addEventListener('touchmove', e => {
  if(pressed && Math.hypot(e.touches[0].clientX - x, e.touches[0].clientY - y) > SLOP) release();
}, {passive:true});
for(const type of ['touchend', 'touchcancel']) main.addEventListener(type, release, {passive:true});

/* Growing and shrinking */

let card = null;       // where the open details came from
let closing = false;

const mix = (a, b, t) => a + (b - a)*t;
const spring = t => t <= 0 ? 0 : 1 - Math.exp(-6.5*t)*(Math.cos(7.5*t) + 6.5/7.5*Math.sin(7.5*t));

// Keyframes that make the dialog, at rest at `home`, look like a box between `a` and `b`.
// `at(t)` says how far along its place, width and height are, and how much it is swollen.
function path(home, a, b, at){
  return Array.from({length:41}, (_, n) => {
    const [p, w, h, swell] = at(n/40);
    const sx = mix(a.width, b.width, w)*(1 + swell*.45)/home.width, sy = mix(a.height, b.height, h)*(1 + swell)/home.height;
    const dx = mix(a.left + a.width/2, b.left + b.width/2, p) - home.left - home.width/2;
    const dy = mix(a.top + a.height/2, b.top + b.height/2, p) - home.top - home.height/2;
    const r = mix(24, 30, Math.min(1, w));
    return {transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`, borderRadius:`${r/sx}px / ${r/sy}px`};
  });
}

export function openFrom(dlg, button){
  settle(dlg);
  if(dlg.open) dlg.close();
  if(plain() || !button?.isConnected){ dlg.showModal(); return; }
  card = cardOf(button);
  const from = card.getBoundingClientRect();
  dlg.classList.add('grow');
  dlg.showModal();
  const home = dlg.getBoundingClientRect();
  card.classList.add('opened');
  dlg.animate(path(home, from, home, t => {
    const u = (t - .1)/.9;                       // first it swells where it is; the height runs after the width
    return [spring(u), spring(u), spring(u - .06), .16*Math.sin(Math.PI*Math.min(1, t/.42))];
  }), {duration:OPEN});
  dlg.animate({opacity:[0, 1]}, {duration:90});
  dlg.firstElementChild.animate({opacity:[0, 0, 1, 1], offset:[0, .22, .6, 1]}, {duration:OPEN});
}

export function closeInto(dlg){
  if(closing) return;
  if(plain() || !card?.isConnected || !dlg.open){ dlg.close(); return; }
  closing = true;
  const now = dlg.getBoundingClientRect(), to = card.getBoundingClientRect(), mine = card;
  dlg.getAnimations().forEach(a => a.cancel());
  const home = dlg.getBoundingClientRect(), ease = t => t*t*(3 - 2*t);
  dlg.classList.add('closing');
  const run = dlg.animate(path(home, now, to, t => [ease(t), ease(t), ease(Math.min(1, t*1.12)), 0]), {duration:CLOSE, fill:'forwards'});
  dlg.animate({opacity:[1, 1, 0], offset:[0, .72, 1]}, {duration:CLOSE, fill:'forwards'});
  dlg.firstElementChild.animate({opacity:[1, 0, 0], offset:[0, .4, 1]}, {duration:CLOSE, fill:'forwards'});
  setTimeout(() => mine.classList.remove('opened'), CLOSE*.62);
  run.onfinish = () => { mine.classList.add('landed'); setTimeout(() => mine.classList.remove('landed'), 400); dlg.close(); settle(dlg); };
}

// Back to how it was before anything grew.
function settle(dlg){
  card?.classList.remove('opened');
  card = null; closing = false;
  dlg.classList.remove('grow', 'closing');
  for(const el of [dlg, dlg.firstElementChild]) el.getAnimations().forEach(a => a.cancel());
}

export function initGrow(dlg){
  dlg.addEventListener('cancel', e => { if(!plain()){ e.preventDefault(); closeInto(dlg); } });
  dlg.addEventListener('click', e => { if(e.target === dlg) closeInto(dlg); });
  dlg.addEventListener('close', () => { if(!dlg.open) settle(dlg); });
}
