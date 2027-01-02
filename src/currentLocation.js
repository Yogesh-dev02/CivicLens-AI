import {rounded, validCoordinates, wrapLng} from './location.js';

// Read once per tap. The browser may leave a permission prompt open longer
// than its own timeout, so also bound the UI wait and ignore late callbacks.
export function locateOnce(geo,onFix,onError){
 let active=true;
 let timer;
 function cancel(){active=false;clearTimeout(timer)}
 function fail(code){
  if(!active)return;
  cancel();onError(code);
 }
 function success(position){
  if(!active)return;
  const {latitude,longitude,accuracy}=position?.coords||{};
  if(!validCoordinates(latitude,longitude)){fail(2);return}
  cancel();
  onFix({point:rounded(latitude,longitude),
   accuracy:Number.isFinite(accuracy)&&accuracy>0?accuracy:null});
 }
 if(!geo?.getCurrentPosition){fail(0);return cancel}
 timer=setTimeout(()=>fail(3),20000);
 try{
  geo.getCurrentPosition(success,e=>fail(e?.code),
    {enableHighAccuracy:true,maximumAge:0,timeout:15000});
 }catch{fail(0)}
 return cancel;
}

export function accuracyLabel(meters){
 if(!meters)return 'Accuracy unavailable';
 return 'Estimated accuracy ±'+(meters<1000?Math.ceil(meters)+' m':(meters/1000).toFixed(1)+' km');
}

// Each static file combines many unrelated 5-degree areas. The nearest
// town is calculated on the device without sending a coordinate pair.
export function areaFile(lat,lng){
 const row=Math.floor((lat+90)/5), col=Math.floor((wrapLng(lng)+180)/5);
 return 'places-v1/near-'+((row*29+col*13)%64)+'.json';
}
const rad=Math.PI/180;
export function areaFiles([lat,lng]){
 // Include the neighbouring area when within 8 km of a grid boundary.
 if(Math.abs(lat)>85)return [];
 const dx=0.08/Math.cos(lat*rad);
 return [...new Set([lat-0.08,lat+0.08].flatMap(y=>[areaFile(y,lng-dx),areaFile(y,lng+dx)]))];
}
export function nearestTown(rows,[lat,lng]){
 let nearest=null,limit=8000;
 for(const [name,y,x] of rows){
  if(Math.abs(lat-y)>0.08||!validCoordinates(y,x)||typeof name!=='string'||name.length<2||name.length>80)continue;
  const meters=111195*Math.hypot(lat-y,wrapLng(lng-x)*Math.cos((lat+y)/2*rad));
  if(meters<limit){nearest=name;limit=meters}
 }
 return nearest;
}
export async function suggestTown(point,signal){
 const parts=await Promise.all(areaFiles(point).map(async path=>{
  const r=await fetch('/'+path,{signal,credentials:'omit'});
  if(!r.ok)throw Error('Town suggestions unavailable');
  return r.json();
 }));
 return nearestTown(parts.flat(),point);
}
