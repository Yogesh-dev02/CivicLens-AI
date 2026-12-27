import {test} from 'node:test';
import assert from 'node:assert/strict';
import {project,unproject,cityCenter,validCoordinates,rounded} from '../src/location.js';
test('map projection round trips manual pin coordinates',()=>{for(const z of [3,10,18])for(const loc of [[26.4499,80.3319],[28.6139,77.209],[-33.8,151.2]]){const r=unproject(...project(...loc,z),z);assert.deepEqual(rounded(...r),rounded(...loc))}});
test('coordinates must be a complete finite in-range pair',()=>{assert.equal(validCoordinates('','80'),false);assert.equal(validCoordinates(null,80),false);assert.equal(validCoordinates(91,80),false);assert.equal(validCoordinates(26.4,181),false);assert.equal(validCoordinates(26.4,80.3),true);assert.equal(cityCenter('kanpur')[0],26.4499);assert.equal(cityCenter('Other town'),null)});
