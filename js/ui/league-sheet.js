// On phones the league options slide up from the bottom. On wider screens they are the sidebar.
import {$, narrowMQ} from '../utils.js';

const root = document.documentElement;
const isOpen = () => root.classList.contains('sheet-open');

function setOpen(open){
  if(open === isOpen()) return;
  root.classList.toggle('sheet-open', open);
  $('main').inert = open;   // keep the keyboard and screen reader inside the sheet
  $('#leaguesBtn').setAttribute('aria-expanded', String(open));
  (open ? $('#sheetDone') : $('#leaguesBtn')).focus({preventScroll:true});
}

export function initLeagueSheet(){
  $('#leaguesBtn').onclick = () => setOpen(true);
  $('#sheetDone').onclick = () => setOpen(false);
  $('#scrim').onclick = () => setOpen(false);
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && !document.querySelector('dialog[open]')) setOpen(false);
  });
  narrowMQ.addEventListener('change', () => setOpen(false));
}
