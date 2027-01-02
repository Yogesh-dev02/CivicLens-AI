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
