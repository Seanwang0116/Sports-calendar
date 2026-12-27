// Opens the site from this device. js/update.js saves each version as a cache of its own and marks it
// when it is complete; this serves the newest complete one, and everything else goes to the network.
const root = self.registration.scope;
const PREFIX = 'sports-calendar-site-';   // the same in js/update.js
let current;                              // the cache in use, chosen each time a page opens

async function choose(){
  let found;
  for(const name of (await caches.keys()).filter(n => n.startsWith(PREFIX)).reverse()){
    if(found) await caches.delete(name);   // an older version
    else{
      const c = await caches.open(name);
      if(await c.match(root + 'complete')) found = c;
    }
  }
  return found;
}

async function answer(request, page){
  try{
    if(page || !current) current = choose();
    const hit = await (await current)?.match(page ? root : request, {ignoreSearch:true});
    if(hit) return hit;
  }catch(e){ current = null; }
  return fetch(request);
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', e => {
  const {request} = e, url = request.url.split(/[?#]/)[0];
  if(request.method !== 'GET' || !url.startsWith(root) || url.startsWith(root + 'calendar/')) return;
  const page = request.mode === 'navigate';
  // Requests that ask for a fresh copy are the ones looking for a new version.
  if(page ? url !== root && url !== root + 'index.html' : ['no-store', 'reload', 'no-cache'].includes(request.cache)) return;
  e.respondWith(answer(request, page));
});
