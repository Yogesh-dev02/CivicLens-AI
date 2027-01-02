import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accuracyLabel,areaFiles,areaFile,nearestTown,locateOnce} from '../src/currentLocation.js';

test('current location requests one fresh reading and rounds only the coordinates',()=>{
 let read,options;
 const geo={getCurrentPosition(success,fail,args){read=success;options=args}};
 const fixes=[];
 locateOnce(geo,fix=>fixes.push(fix),assert.fail);
 assert.equal(options.maximumAge,0);
 assert.equal(options.enableHighAccuracy,true);
 assert.ok(options.timeout>0);
 read({coords:{latitude:-33.8678501,longitude:151.20732,accuracy:24.5}});
 read({coords:{latitude:2,longitude:3}});
 assert.deepEqual(fixes,[{point:[-33.86785,151.20732],accuracy:24.5}]);
 assert.equal(accuracyLabel(24.5),'Estimated accuracy ±25 m');
 assert.equal(accuracyLabel(null),'Accuracy unavailable');
});

test('cancelled, late, denied and invalid locations never set a report pin',()=>{
 let ok,fail;
 const geo={getCurrentPosition(s,e){ok=s;fail=e}};
 const values=[];
 const cancel=locateOnce(geo,assert.fail,assert.fail);
 cancel();ok({coords:{latitude:26,longitude:80}});fail({code:1});
 locateOnce(geo,assert.fail,n=>values.push(n));fail({code:1});ok({coords:{latitude:26,longitude:80}});
 locateOnce(geo,assert.fail,n=>values.push(n));ok({coords:{latitude:91,longitude:80}});
 locateOnce(undefined,assert.fail,n=>values.push(n));
 assert.deepEqual(values,[1,2,0]);
});

test('the location preview times out even when the browser never calls back',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const errors=[];
 locateOnce({getCurrentPosition(){}},assert.fail,code=>errors.push(code));
 t.mock.timers.tick(20001);
 assert.deepEqual(errors,[3]);
});

test('town suggestions include nearby regions and reject distant matches',()=>{
 assert.ok(areaFiles([26.5,79.99]).includes(areaFile(26.5,80.01)));
 assert.ok(areaFiles([0,179.99]).includes(areaFile(0,-179.99)));
 assert.equal(nearestTown([['Far town',2,2],['Near town',0,-179.99]],[0,179.99]),'Near town');
 assert.equal(nearestTown([['Far town',2,2]],[0,0]),null);
 assert.equal(nearestTown([['East',26.46,80.37],['West',26.45,80.33]],[26.449,80.331]),'West');
});
