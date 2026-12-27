// The league options: a sheet from the bottom on phones, a panel under its button on wider screens.
import {$, narrowMQ} from '../utils.js';

const root = document.documentElement;
const isOpen = () => root.classList.contains('sheet-open');
const openers = document.querySelectorAll('[data-act="leagues"]');
let opener = null;

function setOpen(open){
  if(open === isOpen()) return;
  root.classList.toggle('sheet-open', open);
  $('main').inert = open;   // keep the keyboard and screen reader inside the sheet
  openers.forEach(b => b.setAttribute('aria-expanded', String(open)));
  (open ? $('#sheetDone') : opener)?.focus({preventScroll:true});
}

export const closeSheet = () => setOpen(false);

export function initLeagueSheet(){
  openers.forEach(b => b.onclick = () => { opener = b; setOpen(true); });
  $('#sheetDone').onclick = closeSheet;
  $('#scrim').onclick = closeSheet;
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && !document.querySelector('dialog[open]')) closeSheet();
  });
  narrowMQ.addEventListener('change', closeSheet);
}
