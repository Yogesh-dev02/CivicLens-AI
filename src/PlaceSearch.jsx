import React,{useEffect,useRef,useState} from 'react';
import {Search,MapPin} from 'lucide-react';
import {findPlaces,normalize,towns,fallbackTowns} from './placeSearch.js';
import {parsePair} from './location.js';

export default function PlaceSearch({start,onChoose,onCoordinates,interacted}){
 const [query,setQuery]=useState(start);
 const [status,setStatus]=useState('');
 const [results,setResults]=useState([]);
 const [busy,setBusy]=useState(false);
 const [external,setExternal]=useState('');
 const active=useRef(null);
 function cancel(){
   const job=active.current;
   if(job){clearTimeout(job.timer);job.controller.abort();active.current=null}
 }
 function reset(){
   cancel();setBusy(false);setResults([]);setStatus('');setExternal('');
 }
 function choose(place){
   reset();setQuery(place.title);onChoose(place);
 }
 function suggest(value,initial=false){
   reset();
   if(normalize(value).length<2 || parsePair(value))return;
   const job={controller:new AbortController()};
   active.current=job;
   job.timer=setTimeout(async()=>{
     try{
       const matches=await towns(value,job.controller.signal);
       if(active.current!==job || (initial&&interacted.current))return;
       const exact=matches.filter(place=>place.exact);
       if(initial&&exact.length===1){choose(exact[0]);return}
       setResults(matches);
       if(initial)setStatus(matches.length?'Choose a matching town or refine the search.':'Tap Search for more places or add a state or country.');
     }catch{
       if(active.current===job)setStatus('City suggestions unavailable. Try Search or use the map.');
     }
   },initial?0:220);
 }
 useEffect(()=>{
   if(start)suggest(start,true);
   return cancel;
 },[]);
 async function search(){
   const q=query.trim();
   reset();
   const coords=parsePair(q);
   if(coords){onCoordinates(coords);return}
   if(q.length<2){setStatus('Enter a place name or latitude and longitude.');return}
   const job={controller:new AbortController()};
   active.current=job;
   setBusy(true);
   job.timer=setTimeout(()=>job.controller.abort(),10800);
   const fallback=fallbackTowns(q,job.controller.signal);
   let hits=[],failed=false;
   try{hits=await findPlaces(q,job.controller.signal)}catch{failed=true}
   if(active.current!==job)return;
   const choices=hits.length?hits:await fallback;
   if(active.current!==job)return;
   if(!hits.length)setExternal(q);
   clearTimeout(job.timer);active.current=null;
   setBusy(false);setResults(choices);
   setStatus(hits.length?'Choose a result to move the map.':
     choices.length?'Showing city matches. Select one and tap the exact spot.':
     failed?'Street search unavailable. Try a city name, GPS or coordinates.':
     'No matches. Try adding a nearby town, state or country.');
 }
 return <div className="place-search">
   <div className="place-controls">
     <input aria-label="Search anywhere" type="search" enterKeyHint="search" autoComplete="off"
       placeholder="City, village, street or landmark" maxLength={140} value={query}
       onFocus={e=>e.target.select()} onChange={e=>{setQuery(e.target.value);suggest(e.target.value)}}
       onKeyDown={e=>{
         if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();if(!busy)search()}
         if(e.key==='Escape')reset();
       }}/>
     <button type="button" className="live-primary" aria-label="Search" disabled={busy} onClick={search}><Search size={17}/><span>Search</span></button>
   </div>
   <small>Search uses Photon and, if needed, Wikipedia. Enter public places only.</small>
   <div role="status" className="search-note">{busy?'Searching…':status}</div>
   {external&&<small><a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(external)} target="_blank" rel="noopener noreferrer">Find this place in Google Maps ↗</a> and paste its coordinates here.</small>}
   {results.length>0&&<div className="place-results" role="group" aria-label="Matching places">
     {results.map(({title,detail,point},i)=><button type="button" key={i} onClick={()=>choose(results[i])}>
       <MapPin size={17}/><span><b>{title}</b><small>{detail || point.join(', ')}</small></span>
     </button>)}
   </div>}
 </div>;
}
