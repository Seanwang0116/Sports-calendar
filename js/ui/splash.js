// The opening picture on phones: choosing it. index.html shows it, before any module has loaded.
// It stays on this device, in localStorage, because only that can be read before the first paint.
import {$, bindBackdrop} from '../utils.js';

const KEY = 'my-sports-calendar-opening';   // the same in index.html
const W = 1170, H = 2532;                   // an iPhone screen

const read = () => { try{ return localStorage.getItem(KEY); }catch(e){ return null; } };

function load(src){
  return new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => fail(new Error('讀不到這張圖片，請換一張試試。'));
    img.src = src;
  });
}

// The middle of the picture at the shape of the screen, as a JPEG data URL.
function draw(img, scale, quality){
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const k = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
  c.getContext('2d').drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
  return c.toDataURL('image/jpeg', quality);
}

// Saves the best version that fits and leaves room for the settings. A failed write keeps the old picture.
function keep(img){
  const before = read(), spare = KEY + '-spare';
  for(const [scale, quality] of [[1, .9], [1, .78], [.8, .75], [.6, .7]]){
    try{
      localStorage.setItem(KEY, draw(img, scale, quality));
      localStorage.setItem(spare, ' '.repeat(1e5));
      return;
    }catch(e){
      if(before) try{ localStorage.setItem(KEY, before); }catch(e){} else localStorage.removeItem(KEY);
    }finally{ localStorage.removeItem(spare); }
  }
  throw new Error('這支手機留給網站的空間不夠，沒有存起來。');
}

async function choose(file){
  const url = URL.createObjectURL(file);
  try{ keep(await load(url)); show('已存好，下次開啟就會看到。'); }
  catch(e){ show(e.message); }
  finally{ URL.revokeObjectURL(url); }
}

function show(message = ''){
  const src = read(), img = $('#splashNow');
  img.hidden = !src;
  if(src) img.src = src; else img.removeAttribute('src');
  $('#splashOff').hidden = !src;
  $('#splashPick').textContent = src ? '換一張照片' : '選擇照片';
  $('#splashNote').textContent = message;
}

export function initSplash(){
  try{ localStorage.removeItem('my-sports-calendar-splash'); }catch(e){}   // up to 3.8 the words were part of the picture
  const dlg = $('#splashDlg'), file = $('#splashFile');
  document.querySelector('[data-act="splash"]').onclick = () => { show(); dlg.showModal(); };
  $('#splashPick').onclick = () => file.click();
  file.onchange = () => { if(file.files[0]) choose(file.files[0]); file.value = ''; };
  $('#splashOff').onclick = () => { localStorage.removeItem(KEY); show('已移除。'); };
  $('#splashDone').onclick = () => dlg.close();
  bindBackdrop(dlg);
}
