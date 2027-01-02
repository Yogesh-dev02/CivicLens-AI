import React,{useEffect,useRef,useState} from 'react';
import {MapPin, Plus, Minus, LocateFixed, Check, X, RefreshCw} from 'lucide-react';
import L from 'leaflet';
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

export default function LocationPicker({city,latitude,longitude,onSelect,onClose}){
 const known=cityCenter(city);
 const initial=validCoordinates(latitude,longitude)?rounded(latitude,longitude):null;
 const [pin,setPin]=useState(initial);
 const [coords,setCoords]=useState(initial?initial.map(String):['','']);
 const [state,setState]=useState('loading');
 const [attempt,retry]=useState(0);
 const [error,setError]=useState('');
 const host=useRef(null),map=useRef(null),marker=useRef(null),loaded=useRef(new Set());
 const camera=useRef({center:initial||known||[22.5,79],zoom:initial?16:known?13:5});
 const pick=(lat,lng)=>{
   const p=rounded(lat,lng);
   setCoords(p.map(String));setPin(p);setError('');
 };
 function pickVisible(view,point){
   if(!tileAt(view,loaded.current,point)){
     setError('Street detail is missing here. Retry the map or enter the coordinates.');
     return;
   }
   const p=point.wrap();pick(p.lat,p.lng);
 }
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
     if(tileAt(view,tiles,view.getCenter())){update();return}
     setState('loading');
     timer=setTimeout(()=>{if(!closed)setState('offline')},8500);
   }
   try{
     view=L.map(el,{zoomControl:false,attributionControl:false,scrollWheelZoom:false,
       minZoom:2,maxZoom:19,zoomAnimation:false,fadeAnimation:false,
       maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1});
     map.current=view;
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
   marker.current?.remove();marker.current=null;
   if(pin&&map.current){
     marker.current=L.marker(pin,{icon:markerIcon,interactive:false,keyboard:false}).addTo(map.current);
   }
 },[pin,attempt]);
 function enterPair(i,value){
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
 return <section className="location-picker" aria-label="Choose issue location">
  <div className="location-head"><div><h3>Choose location on map</h3>
    <p>Drag to move or pinch to zoom, then tap the street to drop a pin.</p></div>
    <button type="button" aria-label="Close location picker" onClick={onClose}><X size={18}/></button>
  </div>
  <div className="location-map">
   <div ref={host} className="location-map-host" aria-label="Interactive street map"/>
   {ready&&<span className="location-crosshair" aria-hidden="true">+</span>}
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
  <div className="location-actions">
   <button type="button" onClick={useCenter} disabled={!ready}><LocateFixed size={17}/> Select map center</button>
   {known&&<button type="button" onClick={()=>map.current?.setView(known,13)}>Recenter on {city.trim()}</button>}
  </div>
  <div className="live-fields">
    {['Latitude','Longitude'].map((label,i)=><label key={label}>{label}
     <input type="text" inputMode="decimal" value={coords[i]} onChange={e=>enterPair(i,e.target.value)}
       onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setCoordinates()}}}
       onPaste={e=>{const pair=parsePair(e.clipboardData.getData('text'));if(pair){e.preventDefault();setCoordinates(pair)}}}
       placeholder={i?'80.3319':'26.4499'}/></label>)}
  </div>
  <small className="live-help">You can paste a latitude, longitude pair into either box.</small>
  {error&&<div role="alert" className="live-error">{error}</div>}
  <div className="location-actions">
    <button type="button" onClick={()=>setCoordinates()}>Set coordinates</button>
    <button type="button" className="live-primary" disabled={!pin} onClick={()=>onSelect(...pin)}><Check size={18}/> Confirm location</button>
    <button type="button" onClick={onClose}>Cancel</button>
  </div>
  <small className="live-help">OpenStreetMap receives the area you view. CivicLens saves your pin only when you submit the report.</small>
 </section>;
}

export function ReportLocation({form,open,setOpen,savePin,finding,setFinding}){
 const [notice,setNotice]=useState('');
 const request=useRef(0);
 useEffect(()=>()=>{request.current++},[]);
 const stop=()=>{request.current++;setFinding(false)};
 function gps(){
   setNotice('');
   if(!navigator.geolocation){setNotice(gpsMessage(0));return}
   const id=++request.current;
   setFinding(true);
   const fail=e=>{
     if(request.current!==id)return;
     stop();setNotice(gpsMessage(e?.code));
   };
   try{
     navigator.geolocation.getCurrentPosition(p=>{
       if(request.current!==id)return;
       if(!validCoordinates(p.coords.latitude,p.coords.longitude)){fail();return}
       stop();savePin(...rounded(p.coords.latitude,p.coords.longitude));
     },fail,{enableHighAccuracy:true,timeout:12000,maximumAge:0});
   }catch{fail()}
 }
 const hasPin=form.latitude!=null;
 return <>
  <div className="location-actions">
   <button type="button" aria-expanded={open} onClick={()=>{stop();setOpen(!open);setNotice('')}}><MapPin size={18}/> {open?'Close map':hasPin?'Change location on map':'Choose location on map'}</button>
   <button type="button" onClick={finding?stop:gps}><LocateFixed size={17}/> {finding?'Cancel GPS search':'Use current GPS'}</button>
  </div>
  {finding&&<small role="status">Finding your location… Allow location access if asked.</small>}
  {notice&&<div className="live-error" role="alert">{notice}</div>}
  {open&&<LocationPicker city={form.city} latitude={form.latitude} longitude={form.longitude}
   onSelect={(lat,lng)=>{stop();setNotice('');savePin(lat,lng)}} onClose={()=>{stop();setOpen(false)}}/>}
  {hasPin&&!open&&<div className="location-selected" role="status"><MapPin size={18}/>
    <div><b>Location selected</b><br/><small>{form.latitude.toFixed(6)}, {form.longitude.toFixed(6)}</small></div>
    <button type="button" onClick={()=>{stop();savePin(null,null)}}>Remove pin</button>
  </div>}
  {!hasPin&&!open&&!finding&&<small className="live-help">No GPS? Enter a public street or landmark above and submit without a pin.</small>}
 </>;
}
