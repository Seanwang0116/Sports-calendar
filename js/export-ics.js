// Export the month on screen as an .ics file.
import {LG} from './config.js';
import {eventMins} from './data/normalize.js';
import {visibleEvents} from './data/schedule.js';
import {app} from './state.js';
import {setStatus} from './ui/status.js';
import {addDays, pad, utcStamp, ymd} from './utils.js';

function icsEscape(s){ return String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n'); }

export function exportIcs(){
  const y = app.cursor.getFullYear(), m = app.cursor.getMonth();
  const list = visibleEvents().filter(e => e.date.getMonth()===m && e.date.getFullYear()===y);
  if(!list.length){ setStatus('這個月沒有可匯出的比賽。'); return; }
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
  const blob = new Blob([lines.join('\r\n')], {type:'text/calendar;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `賽程-${y}-${pad(m+1)}.ics`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  setStatus(`已匯出 ${list.length} 場比賽，用 Google 日曆或 Apple 日曆「匯入」這個檔案即可。`);
}
