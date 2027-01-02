import {rounded, validCoordinates} from './location.js';

// Fetch one small, same-origin file for a name prefix. The full worldwide
// gazetteer is processed only at build time, never on the user's phone.
export const normalize = value => value.trim().toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[,.\s-]+/g,' ').trim();
export function partName(query) {
  const key = normalize(query);
  return 'places-v1/' + ((key.charCodeAt(0)*31 + (key.charCodeAt(1)||0))%128) + '.json';
}

const regionNames = typeof Intl.DisplayNames === 'function'
  ? new Intl.DisplayNames(['en'],{type:'region'}) : null;
const countryName = code => /^[A-Z]{2}$/.test(code) ? regionNames?.of(code) || code : code;
const joined = values => [...new Set(values.filter(Boolean))].join(', ');
const cache = new Map();

export function matchTowns(rows, input) {
  const query=normalize(input);
  if(query.length<2)return [];
  const choices=[];
  for(const [name,state,code,lat,lng] of rows){
    const key=normalize(name);
    if(!(key.startsWith(query)||query.startsWith(key+' ')))continue;
    const country=countryName(code);
    const region=joined([state,country]);
    const exact=[key,normalize(name+' '+country),normalize(name+' '+code),normalize(name+' '+region),normalize(name+' '+state)].includes(query);
    if(!exact && !key.startsWith(query) && !normalize(name+' '+region).startsWith(query))continue;
    choices.push({title:name,detail:region,city:name,point:[lat,lng],zoom:13,exact});
  }
  return choices.sort((a,b)=>Number(b.exact)-Number(a.exact)||a.title.length-b.title.length).slice(0,8);
}

export async function towns(input, signal) {
  if(normalize(input).length<2)return [];
  const path=partName(input);
  if(!cache.has(path)){
    const r=await fetch('/'+path,{signal});
    if(!r.ok)throw Error('City index unavailable');
    const rows=await r.json();
    if(!Array.isArray(rows))throw Error('Invalid city index');
    if(cache.size>=4)cache.delete(cache.keys().next().value);
    cache.set(path,rows);
  }
  return matchTowns(cache.get(path),input);
}

const clean = s => typeof s==='string'?s.trim().slice(0,120):'';
export function placeResults(data){
  if(!Array.isArray(data?.features))throw Error('Invalid search result');
  const seen=new Set(), list=[];
  for(const f of data.features){
    if(f?.geometry?.type!=='Point'||!Array.isArray(f.geometry.coordinates))continue;
    const [lon,lat]=f.geometry.coordinates;
    if(!validCoordinates(lat,lon))continue;
    const p=f.properties||{}, type=clean(p.type)||clean(p.osm_value);
    const title=clean(p.name)||clean(p.street)||clean(p.city)||clean(p.postcode);
    if(!title)continue;
    const settlement=['city','village','town','hamlet','locality'].includes(type);
    const broad=['country','state','county','continent','region'].includes(type);
    const city=(settlement?title:clean(p.city)||clean(p.town)||clean(p.village)).slice(0,80);
    const wiki=p.source==='Wikipedia';
    const detail=wiki?'Wikipedia · Check the map before confirming':joined([p.street,p.district,city,p.state,p.postcode,p.country].map(clean).filter(s=>s!==title));
    const point=rounded(lat,lon);
    const id=title+' '+point.join(',');
    if(seen.has(id))continue;
    seen.add(id);
    const zoom=broad?(type==='country'?5:8):settlement?13:['district','suburb','postcode','neighbourhood'].includes(type)?15:17;
    list.push({title,detail,city,point,zoom,precise:zoom===17,wiki});
  }
  return list.slice(0,6);
}

// Only an explicit search sends the query to Photon. No GPS bias, report
// details, tracking data or location permissions are required for search.
export async function findPlaces(input, signal) {
  const response=await fetch('/api/places',{
    method:'POST',signal,credentials:'omit',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({q:input.trim()})
  });
  if(!response.ok)throw Error('Search unavailable');
  return placeResults(await response.json());
}

// When a landmark cannot be resolved, offer its city without guessing a pin.
export async function fallbackTowns(input,signal){
  const load=q=>towns(q,signal).catch(()=>[]);
  const direct=await load(input);
  if(direct.length||signal.aborted)return direct;
  const parts=input.split(',').map(s=>s.trim()).filter(Boolean);
  if(parts.length<2)return [];
  const city=await load(parts.slice(1).join(', '));
  if(city.length||parts.length<3||signal.aborted)return city;
  return load(parts[1]);
}
