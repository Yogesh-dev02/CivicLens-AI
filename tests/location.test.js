import {test} from 'node:test';
import assert from 'node:assert/strict';
import {project,unproject,cityCenter,validCoordinates,rounded} from '../src/location.js';
test('map projection round trips manual pin coordinates',()=>{for(const z of [3,10,18])for(const loc of [[26.4499,80.3319],[28.6139,77.209],[-33.8,151.2]]){const r=unproject(...project(...loc,z),z);assert.deepEqual(rounded(...r),rounded(...loc))}});
test('coordinates must be a complete finite in-range pair',()=>{assert.equal(validCoordinates('','80'),false);assert.equal(validCoordinates(null,80),false);assert.equal(validCoordinates(91,80),false);assert.equal(validCoordinates(26.4,181),false);assert.equal(validCoordinates(26.4,80.3),true);assert.equal(cityCenter('kanpur')[0],26.4499);assert.equal(cityCenter('Other town'),null)});

import {parsePair,gpsMessage} from '../src/location.js';
test('pasting a coordinate pair accepts decimal values and rounds once',()=>{
 assert.deepEqual(parsePair(' 26.4737127, 80.3069 '),[26.473713,80.3069]);
 assert.deepEqual(parsePair('-33.86 151.2'),[-33.86,151.2]);
 assert.deepEqual(parsePair('0, 0'),[0,0]);
 for(const input of [' ', '0x10,90', '1e2,0', '26,', ',0', '26,80,10', '90.1,0','0,181', null])
   assert.equal(parsePair(input),null);
 assert.equal(validCoordinates('  ','0'),false);
 assert.equal(validCoordinates(false,80),false);
});
test('GPS errors offer a non-GPS way to file',()=>{
 assert.match(gpsMessage(1),/permission/);
 assert.match(gpsMessage(3),/timed out/);
 for(const code of [0,1,2,3]) assert.match(gpsMessage(code),/landmark/);
});
