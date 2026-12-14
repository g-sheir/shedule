import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rotation,validLibrary} from '../src/lib/rotation.js';

test('reading dates rotate in chosen order across weekends and year boundaries',()=>{
 const base={first:'2026-12-26',last:'2027-01-03',days:[0,6],books:['b','a'],time:'19:30'};
 const slots=rotation(base);
 assert.deepEqual(slots.map(r=>r.date),['2026-12-26','2026-12-27','2027-01-02','2027-01-03']);
 assert.deepEqual(slots.map(r=>r.bookId),['b','a','b','a']);
 assert.deepEqual(rotation({...base,days:[]}),[]);
 assert.deepEqual(rotation({...base,last:'2027-02-01'}),[]);
 assert.equal(rotation({...base,last:base.first}).length,1);
 assert.equal(rotation({...base,first:'2024-02-29',last:'2024-02-29',days:[4]})[0].date,'2024-02-29');
});
test('library backup requires a matching book for every session',()=>{
 const book={id:'a',title:'星星',author:'',note:''};
 const reading={id:'r',bookId:'a',date:'2026-12-14',time:'20:00',note:'',done:false};
 const data={books:[book],readings:[reading]};
 assert.ok(validLibrary({}));
 assert.ok(validLibrary(data));
 assert.ok(!validLibrary({...data,books:[]}));
});
