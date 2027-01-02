import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize,partName,matchTowns,placeResults} from '../src/placeSearch.js';

test('city suggestions ignore case, extra spaces and Latin accents',()=>{
 const list=[['São Paulo','São Paulo','BR',-23.55,-46.63],['Santo André','São Paulo','BR',-23.67,-46.53]];
 assert.equal(partName('São Paulo'),partName(' SAO Paulo '));
 assert.deepEqual(matchTowns(list,'sao PAULO')[0].point,[-23.55,-46.63]);
 assert.equal(matchTowns(list,'são')[0].exact,false);
 assert.equal(matchTowns(list,'s').length,0);
 assert.equal(normalize('वाराणसी'),'वाराणसी');
});

test('towns with the same name remain distinct and can be qualified by region',()=>{
 const rows=[['London','England','GB',51.5,-0.12],['London','Ontario','CA',42.98,-81.25]];
 assert.equal(matchTowns(rows,'London').filter(p=>p.exact).length,2);
 for(const q of ['London, Canada','london ontario','London, CA']){
  const places=matchTowns(rows,q);
  assert.equal(places.length,1);
  assert.deepEqual(places[0].point,[42.98,-81.25]);
 }
});

test('landmark search converts GeoJSON longitude first and filters malformed results',()=>{
 const point=(coordinates,properties={name:'Central Library',city:'Sydney',type:'house'})=>({geometry:{type:'Point',coordinates},properties});
 const places=placeResults({features:[
  point([151.2,-33.86]),point([151.2,-33.86]),point([200,1]),point([null,null]),point([23,143]),
  {geometry:{type:'LineString',coordinates:[[1,2],[3,4]]}},null,
  point([0,0],{name:'Example',type:'village'})
 ]});
 assert.equal(places.length,2);
 assert.deepEqual(places[0].point,[-33.86,151.2]);
 assert.equal(places[0].precise,true);
 assert.equal(places[0].city,'Sydney');
 assert.equal(places[1].city,'Example');
 assert.equal(places[1].precise,false);
 assert.deepEqual(placeResults({features:[]}),[]);
 assert.throws(()=>placeResults(null));
});

test('a country match does not fill the report city or drop a street pin',()=>{
 const [place]=placeResults({features:[{geometry:{type:'Point',coordinates:[-51,-14]},properties:{type:'country',name:'Brazil'}}]});
 assert.equal(place.city,'');
 assert.equal(place.precise,false);
 assert.ok(place.zoom<11);
});

import {handle} from '../cloudflare/worker.js';
import {fallbackTowns} from '../src/placeSearch.js';

test('place lookup uses one explicit query without report fields or database access',async t=>{
 const req=(body,origin='https://example.test')=>new Request('https://example.test/api/places',{
   method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)
 });
 const env={get REPORTS_DB(){throw Error('Search must stay separate from reporting')}};
 const fetchMock=t.mock.method(globalThis,'fetch',async (url,options)=>{
   assert.equal(url.origin,'https://photon.komoot.io');
   assert.deepEqual([...url.searchParams],[['q','Test Street, Test City'],['limit','6']]);
   assert.equal(options.headers.Cookie,undefined);
   return Response.json({features:[{type:'Feature'}]});
 });
 assert.equal((await handle(req({q:'A'}),env)).status,400);
 assert.equal((await handle(req({q:'a'.repeat(141)}),env)).status,400);
 assert.equal((await handle(req({q:'Test'},'https://other.example'),env)).status,403);
 assert.equal((await handle(new Request('https://example.test/api/places'),env)).status,405);
 for(let i=0;i<2;i++){
   const r=await handle(req({q:' Test Street, Test City ',description:'Private',latitude:33}),env);
   assert.equal(r.status,200);
   assert.deepEqual(await r.json(),{features:[{type:'Feature'}]});
 }
 assert.equal(fetchMock.mock.callCount(),1);
});
test('street fallback locates the named city without inventing a landmark',async t=>{
 t.mock.method(globalThis,'fetch',async ()=>Response.json([['New Delhi','Delhi','IN',28.62,77.21]]));
 const rows=await fallbackTowns('India Gate, New Delhi',new AbortController().signal);
 assert.equal(rows.length,1);
 assert.equal(rows[0].title,'New Delhi');
 assert.equal(rows[0].precise,undefined);
});

test('a geotagged landmark can be shown when street lookup is unavailable',async t=>{
 const realNow=Date.now();
 t.mock.method(Date,'now',()=>realNow+1500);
 const requests=[];
 t.mock.method(globalThis,'fetch',async url=>{
  requests.push(url.hostname);
  if(url.hostname==='photon.komoot.io')return new Response(null,{status:503});
  return Response.json({query:{pages:[{title:'Test Park',coordinates:[{lat:12.3,lon:45.6,globe:'earth'}]},{title:'Unmapped'}]}});
 });
 const r=await handle(new Request('https://example.test/api/places',{method:'POST',
  headers:{origin:'https://example.test','content-type':'application/json'},body:JSON.stringify({q:'Test Park'})}),{});
 assert.deepEqual(requests,['photon.komoot.io','en.wikipedia.org']);
 const [hit]=placeResults(await r.json());
 assert.equal(hit.wiki,true);
 assert.equal(hit.city,'');
 assert.deepEqual(hit.point,[12.3,45.6]);
});
