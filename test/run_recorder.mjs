// TEST ONLY: the real recorder, fed by the test exchange, for the phone test.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {urls} from './mock.mjs';import {start} from '../recorder/recorder.mjs';
const d=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-rec-'));const r=await start(d,{config:{port:8790,key:'test-key-for-the-phone-test',weekend:true,minFreeGB:0},feed:{urls:urls(8123)}});console.log('recorder test on',r.port);fs.writeFileSync('/tmp/atlas_pair',r.pair());setInterval(()=>fs.writeFileSync('/tmp/atlas_pair',r.pair()),5000);
