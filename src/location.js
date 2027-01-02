export const cityCenters={
 Kanpur:[26.4499,80.3319],Mathura:[27.4924,77.6737],Lucknow:[26.8467,80.9462],Ghaziabad:[28.6692,77.4538],Delhi:[28.6139,77.209],Noida:[28.5355,77.391],Agra:[27.1767,78.0081],Varanasi:[25.3176,82.9739],Prayagraj:[25.4358,81.8463],Bengaluru:[12.9716,77.5946],Mumbai:[19.076,72.8777],Jaipur:[26.9124,75.7873],Pune:[18.5204,73.8567],Kolkata:[22.5726,88.3639],Chennai:[13.0827,80.2707],Hyderabad:[17.385,78.4867]
};
export const maxLat=85.05112878;
export const clampLat=lat=>Math.max(-maxLat,Math.min(maxLat,lat));
export const wrapLng=lng=>((lng+180)%360+360)%360-180;
export const worldSize=z=>256*2**z;
export function project(lat,lng,z){const n=worldSize(z),r=clampLat(lat)*Math.PI/180;return [(wrapLng(lng)+180)/360*n,(1-Math.asinh(Math.tan(r))/Math.PI)/2*n];}
export function unproject(x,y,z){const n=worldSize(z);return [clampLat(Math.atan(Math.sinh(Math.PI*(1-2*Math.max(0,Math.min(n,y))/n)))*180/Math.PI),wrapLng(x/n*360-180)];}
const decimal = v => typeof v==='number' ? Number.isFinite(v) :
 typeof v==='string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v.trim());
export function validCoordinates(lat,lng){
 return decimal(lat)&&decimal(lng)&&Math.abs(Number(lat))<=90&&Math.abs(Number(lng))<=180;
}
export function parsePair(value){
 if(typeof value!=='string')return null;
 const pair=value.trim().split(/\s*,\s*|\s+/);
 return pair.length===2&&validCoordinates(...pair)?rounded(...pair):null;
}
export function gpsMessage(code){
 const reason=code===1?'Location permission is off. Allow it in your browser settings to use GPS.':
  code===3?'GPS timed out. Try again in an open area.':'GPS is unavailable.';
 return reason+' You can also choose a map point or just enter a public landmark.';
}
export const rounded=(lat,lng)=>[Number(Number(lat).toFixed(6)),Number(Number(lng).toFixed(6))];
export function cityCenter(city){return Object.entries(cityCenters).find(([name])=>name.toLowerCase()===city.trim().toLowerCase())?.[1]??null;}
