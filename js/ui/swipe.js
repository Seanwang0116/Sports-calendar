// On phones, a sideways swipe goes to the page beside this one. The week strip keeps its own swipe.
import {app} from '../state.js';
import {$, narrowMQ} from '../utils.js';

const PAGES = ['list', 'month'];   // in the order of the tabs
const EDGE = 24;                   // iOS uses swipes from the edge to go back
const calm = matchMedia('(prefers-reduced-motion:reduce)');

export function initSwipe({showPage}){
  const box = $('#calendar');
  let start = null, dx = 0, sideways = false, busy = false;

  const beside = dir => PAGES[PAGES.indexOf(app.page) + dir];
  const slide = (from, to, ms) => calm.matches ? Promise.resolve() : box.animate([from, to], {duration:ms, easing:'cubic-bezier(.2,.8,.25,1)', fill:'forwards'});
  const at = (x, opacity = 1) => ({transform:`translateX(${x}px)`, opacity});

  async function release(go){
    const from = calm.matches ? 0 : dx, dir = dx < 0 ? 1 : -1, side = dir * innerWidth * .35;
    busy = true;
    const moves = [];
    if(go){
      moves.push(slide(at(from), at(from - side, 0), 110)); await moves[0].finished;
      showPage(beside(dir));
      moves.push(slide(at(side, 0), at(0), 240));
    }else moves.push(slide(at(from), at(0), 200));
    box.style.transform = '';
    await moves.at(-1).finished;
    moves.forEach(m => m.cancel?.());
    busy = false;
  }

  // Zoomed in, a finger moves around the page instead.
  const zoomed = () => (window.visualViewport?.scale || 1) > 1.01;
  window.visualViewport?.addEventListener('resize', () => document.documentElement.classList.toggle('zoomed', zoomed()));

  $('main').addEventListener('touchstart', e => {
    const t = e.touches[0];
    start = null; sideways = false; dx = 0;
    if(busy || !narrowMQ.matches || zoomed() || e.touches.length > 1 || e.target.closest('.tabs, .weeks:not(.all)')) return;
    if(t.clientX < EDGE || t.clientX > innerWidth - EDGE) return;
    start = {x:t.clientX, y:t.clientY, time:e.timeStamp};
  }, {passive:true});

  $('main').addEventListener('touchmove', e => {
    if(!start) return;
    if(e.touches.length > 1){ if(sideways) release(false); start = null; return; }
    dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if(!sideways){
      if(Math.hypot(dx, dy) < 12) return;
      if(Math.abs(dx) < Math.abs(dy) * 1.5){ start = null; return; }   // scrolling
      sideways = true;
    }
    if(!beside(dx < 0 ? 1 : -1)) dx *= .2;   // nothing on this side
    if(!calm.matches) box.style.transform = `translateX(${dx}px)`;
  }, {passive:true});

  const end = e => {
    if(start && sideways){
      const quick = e.timeStamp - start.time < 250;
      release(e.type === 'touchend' && !!beside(dx < 0 ? 1 : -1) && Math.abs(dx) > (quick ? 32 : 72));
    }
    start = null;
  };
  $('main').addEventListener('touchend', end, {passive:true});
  $('main').addEventListener('touchcancel', end, {passive:true});
}
