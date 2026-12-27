// Export events as an .ics file: the month on screen, or a single event.
import {LG} from './config.js';
import {eventMins} from './data/normalize.js';
import {visibleEvents} from './data/schedule.js';
import {app} from './state.js';
import {setStatus} from './ui/status.js';
import {addDays, pad, utcStamp, ymd} from './utils.js';

function icsEscape(s){ return String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n'); }

function icsFile(list, name){
  const now = utcStamp(new Date());
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//my-sports-calendar//ZH-TW','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:我的賽程'];
  for(const e of list){
    const lg = LG[e.lg];
    const mins = eventMins(e);
    lines.push('BEGIN:VEVENT', `UID:${e.id}@my-sports-calendar`, `DTSTAMP:${now}`);
    if(e.allDay){
      const d = e.date;
      lines.push(`DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(addDays(d,3))}`);
    }else{
      lines.push(`DTSTART:${utcStamp(e.date)}`, `DTEND:${utcStamp(new Date(e.date.getTime()+mins*60000))}`);
    }
    lines.push(`SUMMARY:${icsEscape(`[${lg.name}] ${e.title}`)}`);
    if(e.venue) lines.push(`LOCATION:${icsEscape(e.venue)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return new File([lines.join('\r\n')], name, {type:'text/calendar;charset=utf-8'});
}

function download(file){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function exportIcs(){
  const y = app.cursor.getFullYear(), m = app.cursor.getMonth();
  const list = visibleEvents().filter(e => e.date.getMonth()===m && e.date.getFullYear()===y);
  if(!list.length){ setStatus('這個月沒有可匯出的比賽。'); return; }
  download(icsFile(list, `賽程-${y}-${pad(m+1)}.ics`));
  setStatus(`已匯出 ${list.length} 場比賽，用 Google 日曆或 Apple 日曆「匯入」這個檔案即可。`);
}

// The iPhone home-screen app cannot download files, so there the event goes to the share sheet.
export async function exportEvent(e){
  const file = icsFile([e], `${ymd(e.date)}-${e.lg}.ics`);
  if(navigator.standalone && navigator.canShare?.({files:[file]})){
    try{ await navigator.share({files:[file]}); }
    catch(err){ if(err.name !== 'AbortError') download(file); }
  }else download(file);
}
