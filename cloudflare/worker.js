const categories=['Pothole','Garbage','Water leakage','Drainage','Streetlight','Other'];
const schema=[
"CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, city TEXT NOT NULL, category TEXT NOT NULL, place TEXT NOT NULL, description TEXT NOT NULL, latitude REAL, longitude REAL, photo TEXT, severity INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'Reported', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, note TEXT NOT NULL DEFAULT '')",
"CREATE TABLE IF NOT EXISTS report_events (id INTEGER PRIMARY KEY AUTOINCREMENT, report_id TEXT NOT NULL, status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', at TEXT NOT NULL)",
"CREATE INDEX IF NOT EXISTS report_events_idx ON report_events(report_id,id)",
"CREATE TABLE IF NOT EXISTS rate_buckets (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)"
];
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
async function input(req){
 if(!req.headers.get('content-type')?.includes('application/json'))throw new Error('JSON required');
 const reader=req.body?.getReader();if(!reader)throw new Error('Missing body');
 let size=0,parts=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>270000){await reader.cancel();throw new Error('Request too large')}parts.push(value)}
 const bytes=new Uint8Array(size);let off=0;for(const part of parts){bytes.set(part,off);off+=part.length}return JSON.parse(new TextDecoder().decode(bytes));
}
function validate(b){
 const city=clean(b.city,80),category=b.category,place=clean(b.place,120),description=clean(b.description,1500),severity=Number(b.severity);
 if(city.length<2||typeof b.city!=='string'||b.city.trim().length>80||!categories.includes(category)||place.length<3||description.length<10||!Number.isInteger(severity)||severity<1||severity>5||b.consent!==true)throw Error('Complete all required fields and consent.');
 let latitude=null,longitude=null;
 if(b.latitude!==null&&b.latitude!==undefined||b.longitude!==null&&b.longitude!==undefined){latitude=Number(b.latitude);longitude=Number(b.longitude);if(b.latitude==null||b.longitude==null||!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error('Invalid coordinates.')}
 const photo=b.photo||null;if(photo&&(typeof photo!=='string'||photo.length>240000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(photo)))throw Error('Photo must be a compressed JPEG.');
 return {city,category,place,description,severity,latitude,longitude,photo};
}
async function limit(req,db,scope,max){
 const hour=Math.floor(Date.now()/3600000),key=await digest(scope+'|'+hour+'|'+(req.headers.get('CF-Connecting-IP')||'unknown'));
 const row=await db.prepare('INSERT INTO rate_buckets(bucket,count,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(key,hour+2).first();
 if(Math.random()<0.02)await db.prepare('DELETE FROM rate_buckets WHERE expires < ?').bind(hour).run();
 return row.count<=max;
}
async function owner(db,id,key){if(!/^CL-[A-F0-9]{16}$/.test(id)||!/^[a-f0-9]{48}$/.test(key))return null;return db.prepare('SELECT * FROM reports WHERE id=? AND token_hash=?').bind(id,await digest(key)).first();}
const safe=({token_hash,...r})=>r;
// Public place-name searches are separate from reporting. Keep them out
// of the report database and send only the explicit query to Photon.
const placeCache=new Map();
let lastLookup=0;
const searchHeaders={'Accept':'application/json','User-Agent':'CivicLensAI/1.0 (https://github.com/Yogesh-dev02/CivicLens-AI/issues)'};
async function placeJSON(target){
 const control=new AbortController();
 const timer=setTimeout(()=>control.abort(),4200);
 try{
   const res=await fetch(target,{signal:control.signal,headers:searchHeaders});
   if(!res.ok)return null;
   return await res.json();
 }catch{return null}
 finally{clearTimeout(timer)}
}
// Ask only for named articles, never infer a specific address from a city.
async function lookupLandmark(query){
 const target=new URL('https://en.wikipedia.org/w/api.php');
 const name=query.split(',')[0].trim();
 if(name.length<2||/[|\[\]{}<>]/.test(query))return [];
 const titles=[...new Set([query,name])].join('|');
 target.search=new URLSearchParams({
  action:'query',format:'json',formatversion:'2',titles,prop:'coordinates',
  coprimary:'primary',redirects:'1',converttitles:'1'
 });
 const response=await placeJSON(target);
 const features=[];
 for(const page of response?.query?.pages||[]){
  const point=page.coordinates?.[0];
  if(!point||typeof page.title!=='string'||(point.globe&&point.globe!=='earth'))continue;
  if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon))continue;
  features.push({type:'Feature',properties:{type:'landmark',name:page.title,source:'Wikipedia'},
    geometry:{type:'Point',coordinates:[point.lon,point.lat]}});
 }
 return features;
}
async function searchPlaces(req,url){
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(req.headers.get('Origin')!==url.origin)return json({error:'Invalid origin'},403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Use JSON'},400);
 if(Number(req.headers.get('content-length'))>1500)return json({error:'Query too long'},413);
 let q;
 try{
   const input=await req.json();
   if(typeof input?.q==='string')q=input.q.trim().replace(/\s+/g,' ');
 }catch{}
 if(!q||q.length<2||q.length>140)return json({error:'Invalid place name'},400);
 const key=q.toLowerCase(),now=Date.now();
 const hit=placeCache.get(key);
 if(hit&&hit.until>now)return json(hit.data);
 if(now-lastLookup<700)return json({error:'Try again shortly'},429);
 lastLookup=now;
 const target=new URL('https://photon.komoot.io/api/');
 target.searchParams.set('q',q);
 target.searchParams.set('limit','6');
 const data=await placeJSON(target);
 let features=Array.isArray(data?.features)?data.features.slice(0,6):[];
 if(!features.length){
  try{features=await lookupLandmark(q)}catch{features=[]}
 }
 if(!features.length&&!data)return json({error:'Place search unavailable'},503);
 const result={features};
 if(placeCache.size>=64)placeCache.delete(placeCache.keys().next().value);
 placeCache.set(key,{until:now+300000,data:result});
 return json(result);
}

export async function handle(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(path==='/api/places')return searchPlaces(req,url);
 if(!path.startsWith('/api/live/'))return env.ASSETS.fetch(req);
 const db=env.REPORTS_DB;if(!db)return json({error:'Live database not configured.'},503);
 try{
  await db.batch(schema.map(s=>db.prepare(s)));
  if(path==='/api/live/health'&&req.method==='GET'){await db.prepare('SELECT 1 FROM reports LIMIT 1').all();return json({live:true,storage:'D1',municipalIntegration:false});}
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(req.headers.get('Origin')&&req.headers.get('Origin')!==url.origin)return json({error:'Invalid origin'},403);
  if(!await limit(req,db,path,path.endsWith('/submit')?6:45))return json({error:'Too many requests. Try again later.'},429);
  let b;try{b=await input(req)}catch{return json({error:'Invalid or oversized request.'},400)}
  if(path==='/api/live/submit'){
   let r;try{r=validate(b)}catch(e){return json({error:e.message},400)}
   const id='CL-'+token().slice(0,16).toUpperCase(),key=token(),at=new Date().toISOString();
   await db.batch([db.prepare('INSERT INTO reports(id,token_hash,city,category,place,description,latitude,longitude,photo,severity,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,await digest(key),r.city,r.category,r.place,r.description,r.latitude,r.longitude,r.photo,r.severity,at,at),db.prepare('INSERT INTO report_events(report_id,status,at) VALUES(?,?,?)').bind(id,'Reported',at)]);
   return json({id,key,status:'Reported'},201);
  }
  if(path==='/api/live/track'||path==='/api/live/delete'||path==='/api/live/feedback'){
   const r=await owner(db,clean(b.id,24).toUpperCase(),clean(b.key,50).toLowerCase());if(!r)return json({error:'Report or tracking code not found.'},404);
   if(path.endsWith('/delete')){await db.batch([db.prepare('DELETE FROM report_events WHERE report_id=?').bind(r.id),db.prepare('DELETE FROM reports WHERE id=?').bind(r.id)]);return json({deleted:true});}
   if(path.endsWith('/feedback')){
    const status=b.status;if(r.status!=='Awaiting verification'||!['Resolved','Disputed'].includes(status))return json({error:'This report is not awaiting verification.'},409);
    const at=new Date().toISOString(),note=clean(b.note,500);
    const update=await db.prepare("UPDATE reports SET status=?,updated_at=?,note=? WHERE id=? AND status='Awaiting verification'").bind(status,at,note,r.id).run();
    if(!update.meta.changes)return json({error:'Report changed; refresh.'},409);
    await db.prepare('INSERT INTO report_events(report_id,status,note,at) VALUES(?,?,?,?)').bind(r.id,status,note,at).run();
    return json({status});
   }
   const events=await db.prepare('SELECT status,note,at FROM report_events WHERE report_id=? ORDER BY id').bind(r.id).all();return json({report:safe(r),events:events.results});
  }
  if(path==='/api/live/admin'){
   if(!env.ADMIN_KEY||env.ADMIN_KEY.length<32||typeof b.key!=='string'||await digest(b.key)!==await digest(env.ADMIN_KEY))return json({error:'Administrator access not configured or invalid.'},403);
   if(b.action==='list'){const rows=await db.prepare('SELECT id,city,category,place,description,severity,status,created_at,updated_at,note FROM reports ORDER BY created_at DESC LIMIT 100').all();return json({reports:rows.results});}
   const id=clean(b.id,24),status=b.status,note=clean(b.note,500),at=new Date().toISOString();
   if(!['Assigned','In progress','Awaiting verification'].includes(status))return json({error:'Invalid status.'},400);
   const r=await db.prepare('SELECT * FROM reports WHERE id=?').bind(id).first();if(!r)return json({error:'Report not found.'},404);
   const next={'Reported':['Assigned'],'Assigned':['In progress'],'In progress':['Awaiting verification'],'Disputed':['In progress']};
   if(!next[r.status]?.includes(status))return json({error:'Invalid status transition.'},409);
   const result=await db.prepare('UPDATE reports SET status=?,note=?,updated_at=? WHERE id=? AND status=?').bind(status,note,at,id,r.status).run();if(!result.meta.changes)return json({error:'Report changed.'},409);
   await db.prepare('INSERT INTO report_events(report_id,status,note,at) VALUES(?,?,?,?)').bind(id,status,note,at).run();return json({status});
  }
  return json({error:'Not found'},404);
 }catch(e){console.error('Live report service failed',e?.name);return json({error:'Service temporarily unavailable. Please try again.'},503);}
}
export default {fetch:handle};
