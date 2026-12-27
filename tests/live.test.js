import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {handle} from '../cloudflare/worker.js';
function adapter(){
 const sqlite=new DatabaseSync(':memory:');
 const prepare=(sql)=>{const statement=()=>sqlite.prepare(sql);let args=[];return {bind(...a){args=a;return this},async first(){return statement().get(...args)??null},async all(){return {results:statement().all(...args)}},async run(){const r=statement().run(...args);return {meta:{changes:r.changes}}}}};
 return {prepare,async batch(items){sqlite.exec('BEGIN');try{const result=[];for(const i of items)result.push(await i.run());sqlite.exec('COMMIT');return result}catch(e){sqlite.exec('ROLLBACK');throw e}}};
}
const post=(route,body)=>new Request('https://example.test/api/live/'+route,{method:'POST',headers:{'content-type':'application/json','origin':'https://example.test','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(body)});
test('live lifecycle persists, isolates private reports and enforces role transitions',async()=>{
 const env={REPORTS_DB:adapter(),ADMIN_KEY:'test-only-admin-key-'.repeat(3)};
 let res=await handle(new Request('https://example.test/api/live/health'),env);assert.equal((await res.json()).live,true);
 const body={city:'Kanpur',category:'Other',place:'Test street',description:'Temporary test only',severity:3,consent:true};
 res=await handle(post('submit',body),env);assert.equal(res.status,201);const receipt=await res.json();
 res=await handle(post('track',{id:receipt.id,key:'0'.repeat(48)}),env);assert.equal(res.status,404);
 res=await handle(post('track',receipt),env);const record=await res.json();assert.equal(record.report.city,'Kanpur');assert.equal(record.report.token_hash,undefined);
 res=await handle(post('admin',{key:'wrong',action:'list'}),env);assert.equal(res.status,403);
 for(const status of ['Assigned','In progress','Awaiting verification']){res=await handle(post('admin',{key:env.ADMIN_KEY,id:receipt.id,status}),env);assert.equal(res.status,200)}
 res=await handle(post('feedback',{...receipt,status:'Resolved'}),env);assert.equal(res.status,200);
 res=await handle(post('track',receipt),env);assert.equal((await res.json()).report.status,'Resolved');
 res=await handle(post('delete',receipt),env);assert.equal(res.status,200);
 res=await handle(post('track',receipt),env);assert.equal(res.status,404);
});
test('live validation blocks missing consent and rejects cross-origin requests',async()=>{
 const env={REPORTS_DB:adapter()};let res=await handle(post('submit',{city:'Kanpur'}),env);assert.equal(res.status,400);
 res=await handle(new Request('https://example.test/api/live/submit',{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'},body:'{}'}),env);assert.equal(res.status,403);
});

test('custom city and manually selected pin persist with report',async()=>{
 const env={REPORTS_DB:adapter()};const data={city:'Lucknow',category:'Pothole',place:'Test public road',description:'Temporary test only',severity:3,consent:true,latitude:26.8467,longitude:80.9462};
 let res=await handle(post('submit',data),env);assert.equal(res.status,201);const receipt=await res.json();res=await handle(post('track',receipt),env);const {report}=await res.json();assert.equal(report.city,'Lucknow');assert.equal(report.latitude,26.8467);assert.equal(report.longitude,80.9462);
 res=await handle(post('submit',{...data,latitude:100}),env);assert.equal(res.status,400);
});
