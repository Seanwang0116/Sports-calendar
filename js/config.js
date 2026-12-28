// Constants shared by the whole page.

// `highlight` leagues can stand out, in the colour [data-lg] sets in style.css.
export const LEAGUES = [
  {key:'nba', icon:'🏀',    name:'NBA',     sport:'basketball', league:'nba',            color:'#E0612B', dur:150, kind:'us'},
  {key:'mlb', icon:'⚾',    name:'MLB',     sport:'baseball',   league:'mlb',            color:'#2F62B3', dur:180, kind:'us'},
  {key:'f1', icon:'🏁',     name:'F1',      sport:'racing',     league:'f1',             color:'#D7263D', dur:120, kind:'race', highlight:true},
  // ESPN has no MotoGP; the data comes only from calendar/data/motogp.json (localOnly).
  {key:'motogp', icon:'🏍️', name:'MotoGP',  color:'#2F78C8', dur:60, kind:'race', highlight:true, localOnly:true},
  {key:'epl', icon:'⚽',    name:'英超',     sport:'soccer',     league:'eng.1',          color:'#7446AE', dur:120, kind:'soccer'},
  {key:'laliga', icon:'⚽', name:'西甲',     sport:'soccer',     league:'esp.1',          color:'#C98A06', dur:120, kind:'soccer'},
  {key:'ucl', icon:'⚽',    name:'歐冠',     sport:'soccer',     league:'uefa.champions', color:'#6B52A6', dur:120, kind:'soccer', highlight:true},
  {key:'seriea', icon:'⚽', name:'義甲',     sport:'soccer',     league:'ita.1',          color:'#2E8B57', dur:120, kind:'soccer'},
  {key:'bundes', icon:'⚽', name:'德甲',     sport:'soccer',     league:'ger.1',          color:'#B5446E', dur:120, kind:'soccer'},
  {key:'nfl', icon:'🏈',    name:'NFL',     sport:'football',   league:'nfl',            color:'#6B7A35', dur:210, kind:'us'},
  {key:'nhl', icon:'🏒',    name:'NHL',     sport:'hockey',     league:'nhl',            color:'#56677F', dur:150, kind:'us'},
];

export const LG = Object.fromEntries(LEAGUES.map(l=>[l.key,l]));
export const API = 'https://site.api.espn.com/apis/site/v2/sports';
export const STORE = 'my-sports-calendar-v1';
export const APP_VERSION = '4.0';
export const APP_DATE = '2026-12-28';

// Same-origin copy of the ESPN data, written by build_ics.py. The iOS home-screen app
// blocks cross-origin requests, so the page reads this first and uses ESPN only as a fallback.
export const HOSTED = /^https?:$/.test(location.protocol);

export const DATA = new URL('calendar/data/', location.href);
// Where the owner can turn the scheduled updates on again after GitHub has stopped them.
export const UPDATES_PAGE = 'https://github.com/Seanwang0116/Sports-calendar/actions/workflows/update-calendar.yml';
export const WD = ['日','一','二','三','四','五','六'];
