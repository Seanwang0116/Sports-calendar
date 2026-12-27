// Loads a new version of the site. The home-screen app has no reload button and iOS brings back
// the page it had in memory, so check on opening and each time the page returns to the screen.
// Each version is also saved on this device, and sw.js opens the site from there.
import {APP_VERSION, HOSTED} from './config.js';
import {app} from './state.js';
import {narrowMQ} from './utils.js';

const TRIED = 'my-sports-calendar-update';   // the version this tab last reloaded for
const SITE = 'sports-calendar-site-';        // the same in sw.js
const root = new URL('./', location.href.split(/[?#]/)[0]).href;
const store = window.caches;                 // missing where the page is not secure

// How each kind of file names the files it needs.
const LINKS = {html:/(?:href|src)="((?:css|js)\/[^"]+)"/g, css:/url\(([^)"']+\.jpg)\)/g, js:/from '(\.[^']+)'/g};

// Every file of version `version`, or an error if one is missing or belongs to another version.
// 'reload' also replaces the browser's own copy, which it may keep for 10 minutes.
async function download(version, cache){
  const files = new Map();
  const add = async url => {
    if(files.has(url)) return;
    files.set(url, null);
    const r = await fetch(url, {cache});
    if(!r.ok) throw new Error(`${r.status} ${url}`);
    files.set(url, r.clone());
    const links = LINKS[url === root ? 'html' : url.split('.').pop()];
    if(!links) return;
    const text = await r.text();
    if(url.endsWith('/js/config.js') && versionIn(text) !== version) throw new Error('another version');
    await Promise.all([...text.matchAll(links)].map(m => add(new URL(m[1], url).href)));
  };
  await add(root);
  return files;
}

const versionIn = code => code.match(/APP_VERSION = '([^']+)'/)?.[1];

async function isSaved(version){
  try{ return !!(store && await store.has(SITE + version) && await (await store.open(SITE + version)).match(root + 'complete')); }
  catch(e){ return false; }
}

async function save(version, files){
  if(!store) return;
  try{
    await store.delete(SITE + version);   // left unfinished before
    const c = await store.open(SITE + version);
    await Promise.all([...files].map(([url, r]) => c.put(url, r)));
    await c.put(root + 'complete', new Response(''));   // last: sw.js uses only complete versions
  }catch(e){
    // No room: keep none, so the site comes from the network and not from an old version.
    try{ for(const name of await store.keys()) if(name.startsWith(SITE)) await store.delete(name); }catch(e){}
  }
}

// Not while the user is choosing something.
const busy = () => document.hidden || (narrowMQ.matches && app.page === 'leagues') || !!document.querySelector('dialog[open], .sheet-open');

let checking = false;
async function check(){
  if(checking || busy()) return;
  checking = true;
  try{
    const r = await fetch(new URL('js/config.js', root), {cache:'no-store'});
    const latest = r.ok && versionIn(await r.text());
    if(!latest) return;
    if(latest === APP_VERSION){
      if(store && !await isSaved(latest)) await save(latest, await download(latest, 'no-cache'));
      return;
    }
    if(sessionStorage.getItem(TRIED) === latest) return;
    if(!await isSaved(latest)) await save(latest, await download(latest, 'reload'));
    await window.splash?.gone;
    if(busy()) return;
    sessionStorage.setItem(TRIED, latest);
    sessionStorage.setItem('my-sports-calendar-opening', 'skip');   // not the opening picture again
    location.reload();
  }catch(e){}   // offline or half deployed: the next check tries again
  finally{ checking = false; }
}

export function initUpdates(){
  if(!HOSTED) return;
  navigator.serviceWorker?.register(new URL('sw.js', root)).catch(() => {});
  document.addEventListener('visibilitychange', check);
  check();
}
