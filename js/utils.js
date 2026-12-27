// Small DOM and date helpers.

export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const narrowMQ = matchMedia('(max-width:720px)');

export function bindBackdrop(dlg){ dlg.addEventListener('click', e => { if(e.target === dlg) dlg.close(); }); }
export const pad = n => String(n).padStart(2,'0');
export const ymd = d => `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}`;
export const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
export const dayStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const sameDay = (a,b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
export const dayKey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const isLate = d => d.getHours() < 7;
export const utcStamp = d => d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');

export function gridRange(m){
  const first = new Date(m.getFullYear(), m.getMonth(), 1);
  const offset = (first.getDay()+6)%7;
  const start = addDays(first, -offset);
  const dim = new Date(m.getFullYear(), m.getMonth()+1, 0).getDate();
  const cells = Math.ceil((offset+dim)/7)*7;
  return {start, end:addDays(start, cells-1), cells};
}
