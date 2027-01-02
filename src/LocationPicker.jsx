import React,{useEffect,useRef,useState} from 'react';
import {MapPin, Plus, Minus, LocateFixed, Check, X, RefreshCw, Globe2} from 'lucide-react';
import L from 'leaflet';
import PlaceSearch from './PlaceSearch';
import {locateOnce, accuracyLabel, suggestTown} from './currentLocation.js';
import 'leaflet/dist/leaflet.css';
import {cityCenter, validCoordinates, rounded, parsePair, gpsMessage} from './location';

const streets = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const markerIcon = L.divIcon({className:'issue-map-pin',iconSize:[26,26],iconAnchor:[13,30]});

// Only accept a tap on imagery from the current zoom level. Leaflet's "load"
// also fires when every tile has failed, and can retain old tiles while zooming.
function tileAt(view, tiles, point) {
  const z = view.getZoom();
  const pixel = view.project(point,z).divideBy(256).floor();
  return tiles.has([z,pixel.x,pixel.y].join('/'));
}
const tileKey = ({z,x,y}) => [z,x,y].join('/');

export default function LocationPicker({city,latitude,longitude,onSelect,onClose,gpsFix,locateButton,finding,notice,onInteract}){
 const gpsPoint=gpsFix?.point;
 const [nearby,setNearby]=useState('');
 const [useNearby,setUseNearby]=useState(false);
 const known=cityCenter(city);
 const initial=gpsPoint || (validCoordinates(latitude,longitude)?rounded(latitude,longitude):null);
 const [place,setPlace]=useState(null);
 const [overview,setOverview]=useState(!initial&&!known);
 const [searchId,setSearchId]=useState(0);
 const interacted=useRef(false);
 const world=()=>({center:[18,0],zoom:host.current?.clientWidth>=512?1:0});
 const [pin,setPin]=useState(initial);
 const [coords,setCoords]=useState(initial?initial.map(String):['','']);
 const [state,setState]=useState('loading');
 const [attempt,retry]=useState(0);
 const [error,setError]=useState('');
 const host=useRef(null),map=useRef(null),marker=useRef(null),loaded=useRef(new Set());
 const gpsZoom=gpsFix?.accuracy>1000?12:gpsFix?.accuracy>150?14:17;
 const camera=useRef(initial||known?{center:initial||known,zoom:gpsFix?gpsZoom:initial?16:13}:null);
 const nearDevice=!!(gpsPoint&&pin&&!place&&!searchId&&L.latLng(gpsPoint).distanceTo(pin)<1000);
 const originalPin=nearDevice&&pin[0]===gpsPoint[0]&&pin[1]===gpsPoint[1];
 const suggested=nearDevice&&nearby&&nearby.toLowerCase()!==city.trim().toLowerCase();
 useEffect(()=>{
   if(!gpsPoint||gpsFix.accuracy>1000)return;
   const controller=new AbortController();
   suggestTown(gpsPoint,controller.signal).then(name=>{
     if(!controller.signal.aborted&&name)setNearby(name);
   }).catch(()=>{}); // A missing suggestion must never block location selection.
   return ()=>controller.abort();
 },[gpsFix]);
 function jump(result){
   const view=map.current;
   interacted.current=true;
   setPlace(result);
   setPin(null);setCoords(['','']);setError('');
   if(result?.precise)pick(...result.point);
   const dest=result?{center:result.point,zoom:result.zoom}:world();
   camera.current=dest;
   view?.setView(dest.center,dest.zoom,{animate:false});
   if(!result)setSearchId(n=>n+1);
 }
 function confirm(){
   if(!pin)return;
   const near=(center,meters)=>center&&L.latLng(center).distanceTo(pin)<meters;
   const anchor=known || (validCoordinates(latitude,longitude)?[latitude,longitude]:null);
   const label=place ? (near(place.point,60000)?place.city:'') : (searchId || (anchor&&!near(anchor,60000))?'':city);
   const street=place?.precise&&near(place.point,150)?place.title:null;
   onSelect(...pin,suggested&&useNearby?nearby:label,street);
 }
 const pick=(lat,lng)=>{
   interacted.current=true;
   const p=rounded(lat,lng);
   setCoords(p.map(String));setPin(p);setError('');
 };
 function pickVisible(view,point){
   if(!tileAt(view,loaded.current,point)){
     setError('Street detail is missing here. Retry the map or enter the coordinates.');
     return;
   }
   interacted.current=true;
   if(view.getZoom()<11){view.setView(point,Math.min(13,view.getZoom()+4),{animate:false});return}
   const p=point.wrap();pick(p.lat,p.lng);
 }
 useEffect(()=>{
   // The picker opens below the report fields and can otherwise be offscreen on phones.
   const picker=host.current.closest('.location-picker');
   if(picker&&host.current.getBoundingClientRect().bottom>window.innerHeight){
     picker.scrollIntoView({block:'start'});
   }
 },[]);
 useEffect(()=>{
   const el=host.current;
   let view,observer,timer,closed=false;
   const tiles=loaded.current;
   tiles.clear();
   function resize(){
     if(closed||!view)return;
     const size=view.getSize();
     if(size.x!==el.clientWidth||size.y!==el.clientHeight)view.invalidateSize({pan:false});
   }
   function update(){
     if(closed)return;
     if(tileAt(view,tiles,view.getCenter())){
       clearTimeout(timer);setState('ready');
     }
   }
   function waitForCenter(){
     clearTimeout(timer);
     camera.current={center:view.getCenter(),zoom:view.getZoom()};
     setOverview(view.getZoom()<11);
     if(tileAt(view,tiles,view.getCenter())){update();return}
     setState('loading');
     timer=setTimeout(()=>{if(!closed)setState('offline')},8500);
   }
   try{
     view=L.map(el,{zoomControl:false,attributionControl:false,scrollWheelZoom:false,
       minZoom:0,maxZoom:19,zoomAnimation:false,fadeAnimation:false,
       maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1});
     map.current=view;
     camera.current??=world();
     view.on('dragstart',()=>{interacted.current=true});
     view.setView(camera.current.center,camera.current.zoom);
     view.on('click',e=>pickVisible(view,e.latlng));
     view.on('moveend',waitForCenter);
     waitForCenter();
     const layer=L.tileLayer(streets,{noWrap:true,keepBuffer:1,updateWhenIdle:true,maxZoom:19});
     layer.on('tileload',e=>{if(!closed){tiles.add(tileKey(e.coords));update()}});
     layer.on('tileunload',e=>tiles.delete(tileKey(e.coords)));
     layer.on('tileerror',e=>{e.tile.style.visibility='hidden'});
     layer.on('load',()=>{
       if(closed)return;
       if(!tileAt(view,tiles,view.getCenter())){
         clearTimeout(timer);setState('offline');
       }else update();
     });
     layer.addTo(view);
     if(typeof ResizeObserver==='function'){
       observer=new ResizeObserver(resize);observer.observe(el);
     }else window.addEventListener('resize',resize);
   }catch{
     clearTimeout(timer);setState('offline');
   }
   return ()=>{
     closed=true;clearTimeout(timer);observer?.disconnect();window.removeEventListener('resize',resize);
     view?.remove();map.current=null;marker.current=null;tiles.clear();
   };
 },[attempt]);
 useEffect(()=>{
   const view=map.current;
   if(!view||!gpsPoint)return;
   const group=L.layerGroup().addTo(view);
   const color='#166bd5';
   if(gpsFix.accuracy){
     L.circle(gpsPoint,{radius:gpsFix.accuracy,color,weight:1,fillOpacity:0.12,interactive:false}).addTo(group);
   }
   L.circleMarker(gpsPoint,{radius:7,color:'#fff',weight:2,fillColor:color,fillOpacity:1,interactive:false}).addTo(group);
   return ()=>group.remove();
 },[gpsFix,attempt]);
 useEffect(()=>{
   marker.current?.remove();marker.current=null;
   if(pin&&map.current){
     marker.current=L.marker(pin,{icon:markerIcon,interactive:false,keyboard:false}).addTo(map.current);
   }
 },[pin,attempt]);
 function enterPair(i,value){
   interacted.current=true;
   const next=[...coords];next[i]=value;
   setCoords(next);setPin(null);setError('');
 }
 function setCoordinates(pair=coords){
   if(!validCoordinates(...pair)){setError('Enter latitude from −90 to 90 and longitude from −180 to 180.');return}
   const p=rounded(...pair);pick(...p);
   map.current?.setView(p,16,{animate:false});
 }
 function useCenter(){
   const view=map.current;
   if(view)pickVisible(view,view.getCenter());
 }
 const ready=state==='ready';
 function manual(e){
   if(finding&&!e.target.closest('[data-locate]')&&e.key!=='Tab')onInteract();
 }
 return <section className="location-picker" aria-label="Choose issue location"
     onPointerDownCapture={manual} onKeyDownCapture={manual}>
  <div className="location-head"><div><h3>Choose location on map</h3>
    <p>Search anywhere or tap the map to zoom in. Tap a street to drop a pin.</p></div>
    <button type="button" aria-label="Close location picker" onClick={onClose}><X size={18}/></button>
  </div>
  <div className="device-tools">
   {locateButton}
   {finding&&<small role="status">Finding your location… Allow access if asked.</small>}
   {notice&&<div className="live-error" role="alert">{notice}</div>}
  </div>
  <PlaceSearch key={searchId} start={!known&&!initial&&!searchId?city.trim():''} interacted={interacted}
    onChoose={jump} onCoordinates={setCoordinates}/>
  <div className="location-map" onPointerDownCapture={()=>{interacted.current=true}}>
   <div ref={host} className="location-map-host" aria-label="Interactive street map"/>
   {ready&&!overview&&<span className="location-crosshair" aria-hidden="true">+</span>}
   <div className="location-zoom">
    <button type="button" aria-label="Zoom in" onClick={()=>map.current?.zoomIn()}><Plus size={18}/></button>
    <button type="button" aria-label="Zoom out" onClick={()=>map.current?.zoomOut()}><Minus size={18}/></button>
   </div>
   {state==='loading'&&<div className="location-map-message" role="status">Loading streets…</div>}
   {state==='offline'&&<div className="map-recovery" role="status">
    <strong>Street map unavailable</strong><span>Use GPS, paste coordinates below or report with a landmark only.</span>
    <button type="button" onClick={()=>{setState('loading');setError('');retry(n=>n+1)}}><RefreshCw size={16}/> Retry map</button>
   </div>}
   <div className="location-attribution">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></div>
  </div>
  {nearDevice&&<div className="device-result">
    <div role="status"><strong>{originalPin?'Current location':'Adjusted pin'}</strong>
      {originalPin&&<span> · {accuracyLabel(gpsFix.accuracy)}</span>}</div>
    <small>{originalPin&&gpsFix.accuracy>100?'Location is approximate. ':''}
      {ready?'Tap the issue site to adjust the red pin.':'Check the coordinates before confirming.'}</small>
    {suggested&&<label className="live-check"><input type="checkbox" checked={useNearby}
      onChange={e=>setUseNearby(e.target.checked)}/>Use nearby {nearby} as the report city</label>}
  </div>}
  {place&&<div className="chosen-area" role="status"><b>{place.title}</b>{place.wiki?<> · <a href={'https://en.wikipedia.org/wiki/'+encodeURIComponent(place.title)} target="_blank" rel="noopener noreferrer">Wikipedia</a> · Check the pin and enter the city.</>:place.detail?' · '+place.detail:''}</div>}
  {overview&&ready&&<small className="live-help">Tap an area to zoom in before choosing a street.</small>}
  <div className="location-actions">
   <button type="button" onClick={()=>jump(null)}><Globe2 size={17}/> World view</button>
   <button type="button" onClick={useCenter} disabled={!ready||overview}><LocateFixed size={17}/> Select map center</button>
   {known&&<button type="button" onClick={()=>jump({title:city.trim(),city,point:known,zoom:13})}>Recenter on {city.trim()}</button>}
  </div>
  <div className="live-fields">
    {['Latitude','Longitude'].map((label,i)=><label key={label}>{label}
     <input type="text" inputMode="decimal" value={coords[i]} onChange={e=>enterPair(i,e.target.value)}
       onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setCoordinates()}}}
       onPaste={e=>{const pair=parsePair(e.clipboardData.getData('text'));if(pair){e.preventDefault();setCoordinates(pair)}}}
       placeholder={i?'−180 to 180':'−90 to 90'}/></label>)}
  </div>
  <small className="live-help">You can paste a latitude, longitude pair into either box.</small>
  {error&&<div role="alert" className="live-error">{error}</div>}
  <div className="location-actions">
    <button type="button" onClick={()=>setCoordinates()}>Set coordinates</button>
    <button type="button" className="live-primary" disabled={!pin||finding} onClick={confirm}><Check size={18}/> Confirm location</button>
    <button type="button" onClick={onClose}>Cancel</button>
  </div>
  <small className="live-help">OpenStreetMap receives the area you view. CivicLens saves the pin when you submit. City index adapted from <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> via <a href="https://github.com/lutangar/cities.json" target="_blank" rel="noopener">cities.json</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>).</small>
 </section>;
}

export function ReportLocation({form,open,setOpen,savePin,finding,setFinding}){
 const [notice,setNotice]=useState('');
 const [gpsFix,setGpsFix]=useState(null);
 const cancel=useRef(null);
 const serial=useRef(0);
 useEffect(()=>()=>cancel.current?.(),[]);
 function stop(){
   cancel.current?.();cancel.current=null;setFinding(false);
 }
 function close(){
   stop();setGpsFix(null);setOpen(false);setNotice('');
 }
 function gps(){
   stop();setNotice('');setFinding(true);
   const fail=code=>{setFinding(false);setNotice(gpsMessage(code))};
   try{
     cancel.current=locateOnce(navigator.geolocation,fix=>{
       setFinding(false);setGpsFix({...fix,id:++serial.current});setOpen(true);
     },fail);
   }catch{fail(0)}
 }
 const locateButton=<button type="button" className="live-primary device-locate" data-locate="true" onClick={finding?stop:gps}>
   <LocateFixed size={18}/>{finding?'Cancel location request':'Use current location'}
 </button>;
 const hasPin=form.latitude!=null;
 return <>
  <div className="location-actions">
   {!open&&locateButton}
   <button type="button" aria-expanded={open} onClick={()=>{setNotice('');if(open)close();else{stop();setOpen(true)}}}><MapPin size={18}/> {open?'Close map':hasPin?'Change location on map':'Choose location on map'}</button>
  </div>
  {!open&&finding&&<small role="status">Finding your location… Allow access if asked.</small>}
  {!open&&notice&&<div className="live-error" role="alert">{notice}</div>}
  {open&&<LocationPicker key={gpsFix?.id||0} gpsFix={gpsFix} onInteract={stop}
   locateButton={locateButton} finding={finding} notice={notice}
   city={form.city} latitude={form.latitude} longitude={form.longitude}
   onSelect={(...args)=>{close();setNotice('');savePin(...args)}} onClose={close}/>}
  {hasPin&&!open&&<div className="location-selected" role="status"><MapPin size={18}/>
    <div><b>Location selected</b><br/><small>{form.latitude.toFixed(6)}, {form.longitude.toFixed(6)}</small>
     {!form.city.trim()&&<div>Enter the city or town above to complete this location.</div>}</div>
    <button type="button" onClick={()=>{stop();savePin(null,null)}}>Remove pin</button>
  </div>}
  {!hasPin&&!open&&!finding&&<small className="live-help">No GPS? Enter a public street or landmark above and submit without a pin.</small>}
 </>;
}
