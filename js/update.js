// Loads a new version of the site. The home-screen app has no reload button and iOS brings back
// the page it had in memory, so check on opening and each time the page returns to the screen.
import {APP_VERSION, HOSTED} from './config.js';
import {app} from './state.js';
import {narrowMQ} from './utils.js';

const TRIED = 'my-sports-calendar-update';   // the version this tab last reloaded for
const root = new URL('./', location.href);

// The browser may keep files for 10 minutes; 'reload' replaces its copy.
async function refetch(url){
  const r = await fetch(url, {cache:'reload'});
  if(!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}

async function refetchModules(url, seen = new Set()){
  if(seen.has(url)) return;
  seen.add(url);
  const code = await refetch(url);
  await Promise.all([...code.matchAll(/from '(\.[^']+)'/g)].map(m => refetchModules(new URL(m[1], url).href, seen)));
}

// Not while the user is choosing something.
const busy = () => document.hidden || (narrowMQ.matches && app.page === 'leagues') || !!document.querySelector('dialog[open], .sheet-open');

async function check(){
  if(busy()) return;
  try{
    const r = await fetch(new URL('js/config.js', root), {cache:'no-store'});
    const latest = r.ok && (await r.text()).match(/APP_VERSION = '([^']+)'/)?.[1];
    if(!latest || latest === APP_VERSION || sessionStorage.getItem(TRIED) === latest) return;
    await Promise.all([refetch(root.href), refetch(new URL('css/style.css', root)), refetchModules(new URL('js/main.js', root).href)]);
    if(busy()) return;
    sessionStorage.setItem(TRIED, latest);
    location.reload();
  }catch(e){}   // offline or half deployed: the next check tries again
}

export function initUpdates(){
  if(!HOSTED) return;
  document.addEventListener('visibilitychange', check);
  check();
}
