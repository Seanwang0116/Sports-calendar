import {STORE} from './config.js';
import {dayStart} from './utils.js';

function defaultState(){
  return {
    enabled:{nba:true, mlb:true, f1:true, motogp:true, epl:true, laliga:true},
    teams:{}, teamNames:{}, f1Main:true, f1Highlight:true, motogpMain:true, motogpHighlight:true, uclHighlight:true,
    order:[],   // league keys as the user arranged them; league-tiles.js adds the missing ones
  };
}

function loadState(){
  try{ const raw = localStorage.getItem(STORE); if(raw) return Object.assign(defaultState(), JSON.parse(raw)); }catch(e){}
  return defaultState();
}

export function saveState(){ try{ localStorage.setItem(STORE, JSON.stringify(state)); }catch(e){} }

// What the user chose; kept in localStorage.
export const state = loadState();

const today = new Date();
// What the page is showing now; shared by the data and UI modules, not saved.
export const app = {
  cursor: new Date(today.getFullYear(), today.getMonth(), 1),   // first day of the month on screen
  events: [],
  failed: [],            // one message per league that did not load
  stale: null,           // set when only an older copy of the data could be shown (schedule.js)
  late: 0,               // days since the site's data was made, once that is too long (schedule.js)
  blocked: false,        // every request was refused, so the network is the likely cause
  selected: dayStart(today),   // the day whose games are shown, or at the top of the list
  page: 'list',          // on phones: list, month or leagues
};
