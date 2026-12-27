import test from 'node:test';import A from 'node:assert/strict';import {since} from '../app/js/core/market.js';
const U=(...a)=>Date.UTC(2026,11,...a);
test('after a weekend the change counts from the moment gold opened, never from an older price',()=>{const m=new Map([[U(27,23),3644.4],[U(24,0),3622]]),g=t=>m.get(t);A.deepEqual(since(U(27,23,26),U(27),g),{t:U(27,23),o:3644.4});A.equal(since(U(27,23,26),U(27),()=>undefined),null)});
test('on a normal day it counts from the start of the day, and shows nothing when that price is missing',()=>{A.deepEqual(since(U(29,9),U(29),t=>t===U(29)?3700:undefined),{t:U(29),o:3700});A.equal(since(U(29,9),U(29),t=>t===U(29,5)?3700:undefined),null)});
test('weekend trading that the user switched on still counts from its own day',()=>{A.deepEqual(since(U(27,14),U(27),t=>t===U(27)?3647.7:undefined),{t:U(27),o:3647.7});A.equal(since(U(27,14),U(27),()=>undefined),null)});
