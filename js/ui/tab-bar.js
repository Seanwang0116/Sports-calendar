// The tab bar of the phone layout: the drop of glass under a finger, and the bar leaving the screen
// while the user reads on. pager.js moves the drop from tab to tab.
import {$, narrowMQ} from '../utils.js';

const DOWN = 24, UP = 12;            // px of scrolling after which the bar goes, or comes, all the way
const HAND = 250;                    // ms without a scroll event after which a scroll by hand is over
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const bar = $('.tabs'), drop = $('.thumb'), tabs = [...bar.querySelectorAll('button')];

/* The drop stretches with its speed, trembles when it stops, and enlarges the icon under it. */

let moving = false;

export function lift(on, at){
  bar.classList.toggle('lift', on);
  if(on) show();
  if(!on || moving || calm.matches) return;
  moving = true;
  let time = performance.now(), last = at(), long = 0, speed = 0, near = 0;   // `long` springs after the speed
  const draw = now => {
    const dt = Math.min(.034, Math.max(.004, (now - time)/1000)), p = at(), up = bar.classList.contains('lift');
    const aim = Math.min(.42, Math.abs(p - last)/dt*.085), still = p === last;
    time = now; last = p;
    speed += ((aim - long)*420 - speed*17)*dt;
    long += speed*dt;
    near += ((up ? 1 : 0) - near)*Math.min(1, dt*14);
    drop.style.setProperty('--long', long.toFixed(4));
    tabs.forEach((b, i) => b.style.setProperty('--near', (near*Math.max(0, 1 - Math.abs(p - i))).toFixed(3)));
    if(up || !still || near > .01 || Math.abs(long) + Math.abs(speed)*.05 > .004){ requestAnimationFrame(draw); return; }
    moving = false;
    drop.style.removeProperty('--long');
    tabs.forEach(b => b.style.removeProperty('--near'));
  };
  requestAnimationFrame(draw);
}

/* Reading on: the bar goes down with the page until it is out of sight, and comes up with it again. */

let hand = null, handTime = 0;   // what the finger scrolls, and when it last moved
let away = 0;                    // px the bar has gone down
let sum = 0;                     // px in the current direction
let timer = 0;

function put(px, follow){
  away = px;
  bar.classList.toggle('follow', follow);
  bar.style.translate = px ? `0 ${px}px` : '';
}

export function show(){
  clearTimeout(timer);
  sum = 0; hand = null;
  put(0, false);
}

const gone = () => innerHeight - bar.offsetTop + 16;   // the drop's edge and the shadow too

// Once the page rests, the bar does not stay half way.
const rest = () => put(sum > DOWN || (sum > -UP && away > gone()/2) ? gone() : 0, false);

function watch(box){
  let y = 0;
  box.addEventListener('touchmove', e => { hand = box; handTime = e.timeStamp; }, {passive:true});
  box.addEventListener('scroll', e => {
    const now = Math.min(Math.max(0, box.scrollTop), box.scrollHeight - box.clientHeight);   // iOS bounces past the ends
    const d = now - y;
    y = now;
    if(hand !== box || e.timeStamp - handTime > HAND) return;   // the page scrolled by itself
    handTime = e.timeStamp;
    if(!d || bar.classList.contains('lift') || $('.tile.held')) return;
    sum = d*sum > 0 ? sum + d : d;
    put(Math.min(Math.max(0, away + d), gone(), now), true);
    clearTimeout(timer);
    timer = setTimeout(rest, 140);
  }, {passive:true});
}

document.querySelectorAll('.page .scroll, .sheet-body').forEach(watch);
// These scroll the page to another day.
$('main').addEventListener('click', e => { if(e.target.closest('.date, [data-move], [data-act="today"]')) show(); }, true);
bar.addEventListener('focusin', show);
narrowMQ.addEventListener('change', show);
