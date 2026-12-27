import React,{useEffect,useRef,useState} from 'react';
import {MapPin,Plus,Minus,LocateFixed,Check,X} from 'lucide-react';
import {cityCenter,validCoordinates,rounded} from './location';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
export default function LocationPicker({city,latitude,longitude,onSelect,onClose}){
 const known=cityCenter(city),initial=validCoordinates(latitude,longitude)?[latitude,longitude]:known||[22.5,79];
 const [selected,setSelected]=useState(latitude!=null?[latitude,longitude]:null),[coords,setCoords]=useState(latitude!=null?[String(latitude),String(longitude)]:['','']),[mapState,setMapState]=useState('loading'),[error,setError]=useState('');
 const host=useRef(null),map=useRef(null),marker=useRef(null),library=useRef(null),selection=useRef(selected),initialRef=useRef(initial);
 const select=(lat,lng)=>{const v=rounded(lat,lng);selection.current=v;setSelected(v);setCoords(v.map(String));setError('');if(map.current&&library.current){if(!marker.current)marker.current=new library.current.Marker({color:'#cc4434'});marker.current.setLngLat([v[1],v[0]]).addTo(map.current)}};
 useEffect(()=>{let disposed=false,m;const observer=new ResizeObserver(()=>m?.resize());observer.observe(host.current);
 import('maplibre-gl').then(lib=>{if(disposed)return;library.current=lib;lib.setWorkerUrl(workerUrl);try{m=new lib.Map({container:host.current,style:'https://tiles.openfreemap.org/styles/liberty',center:[initialRef.current[1],initialRef.current[0]],zoom:known||latitude!=null?13:5,attributionControl:true,maxZoom:18,renderWorldCopies:true});map.current=m;m.on('load',()=>{if(!disposed)setMapState('ready')});m.on('error',()=>{if(!disposed)setMapState(s=>s==='ready'?'ready':'error')});m.on('click',e=>select(e.lngLat.lat,e.lngLat.wrap().lng));if(selection.current)marker.current=new lib.Marker({color:'#cc4434'}).setLngLat([selection.current[1],selection.current[0]]).addTo(m)}catch{setMapState('error')}}).catch(()=>{if(!disposed)setMapState('error')});
 return()=>{disposed=true;observer.disconnect();marker.current?.remove();m?.remove();map.current=null;library.current=null};
 },[]);
 const selectCoords=()=>{if(!validCoordinates(...coords)){setError('Enter a valid latitude and longitude.');return}const loc=rounded(...coords);map.current?.jumpTo({center:[loc[1],loc[0]],zoom:15});select(...loc)};
 const setCenter=()=>{const center=map.current?.getCenter();if(center)select(center.lat,center.wrap().lng);else select(...initialRef.current)};
 const edit=(index,value)=>{setCoords(c=>c.map((v,i)=>i===index?value:v));setSelected(null);selection.current=null;marker.current?.remove();marker.current=null};
 return <section className="location-picker" aria-label="Choose issue location">
 <div className="location-head"><div><h3>Choose location on map</h3><p>Drag to move, zoom in, then tap the issue location to set a pin.</p></div><button type="button" aria-label="Close location picker" onClick={onClose}><X size={18}/></button></div>
 <div className="location-map" onKeyDown={e=>{if(e.key==='Enter'&&!e.target.closest('button,a')){e.preventDefault();setCenter()}}}>
 <div ref={host} className="location-map-host" aria-label="Interactive map"/>
 <div className="location-crosshair" aria-hidden="true">+</div><div className="location-zoom"><button type="button" aria-label="Zoom in" disabled={mapState!=='ready'} onClick={()=>map.current?.zoomIn()}><Plus size={18}/></button><button type="button" aria-label="Zoom out" disabled={mapState!=='ready'} onClick={()=>map.current?.zoomOut()}><Minus size={18}/></button></div>
 {mapState!=='ready'&&<div className="location-map-message" role="status">{mapState==='loading'?'Loading map…':'Map imagery is unavailable. Enter coordinates below.'}</div>}
 </div>
 <div className="location-actions"><button type="button" onClick={setCenter}><LocateFixed size={17}/> Select map center</button>{known&&<button type="button" onClick={()=>{map.current?.jumpTo({center:[known[1],known[0]],zoom:13});initialRef.current=known}}>Recenter on {city}</button>}</div>
 <div className="live-fields"><label>Latitude<input type="number" step="any" min="-90" max="90" value={coords[0]} onChange={e=>edit(0,e.target.value)} placeholder="26.4499"/></label><label>Longitude<input type="number" step="any" min="-180" max="180" value={coords[1]} onChange={e=>edit(1,e.target.value)} placeholder="80.3319"/></label></div>
 <div className="location-actions"><button type="button" onClick={selectCoords}>Set coordinates</button><button type="button" className="live-primary" disabled={!selected} onClick={()=>onSelect(...selected)}><Check size={18}/> Confirm location</button></div>{error&&<p role="alert" className="live-error">{error}</p>}
 <small className="live-help">Map imagery uses OpenFreeMap and OpenStreetMap data. The viewed map area is requested from the map provider; the selected coordinates are stored with your report only when submitted.</small>
 </section>;
}
