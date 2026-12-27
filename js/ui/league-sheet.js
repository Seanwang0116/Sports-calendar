// The league options on wider screens: a panel under its button. On phones they are a page (pager.js).
import {$, narrowMQ} from '../utils.js';

const root = document.documentElement;
const isOpen = () => root.classList.contains('sheet-open');
const opener = $('.actions [data-act="leagues"]');

function setOpen(open){
  if(open === isOpen()) return;
  root.classList.toggle('sheet-open', open);
  $('#listPage').inert = open;   // keep the keyboard and screen reader inside the panel
  opener.setAttribute('aria-expanded', String(open));
  (open ? $('#sheetDone') : opener).focus({preventScroll:true});
}

export const closeSheet = () => setOpen(false);

export function initLeagueSheet(){
  opener.onclick = () => setOpen(true);
  $('#sheetDone').onclick = closeSheet;
  $('#scrim').onclick = closeSheet;
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && !document.querySelector('dialog[open]')) closeSheet();
  });
  narrowMQ.addEventListener('change', closeSheet);
}
