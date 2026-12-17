import test from 'node:test';
import assert from 'node:assert/strict';
import {BOOKS,ORIGINAL,createState,getPlan,position,record,toggleGoal,frenchChunks,allocateSpread,allocateCarry,unallocatedBooks,validateImport,validDate,plusDays,bookmarkLabel} from '../planner.js';

function contiguous(rows,book,start,end){let p=start;for(const r of rows){assert.ok(Math.abs(r[book].from-p)<1e-7,`gap before ${r.date}`);assert.ok(r[book].to>=p);p=r[book].to;}assert.equal(p,end);}

test('first launch exactly matches all fifteen agreed daily targets',()=>{
  const s=createState(),p=getPlan(s,'2026-12-17');assert.equal(p.length,15);
  for(let i=0;i<p.length;i++){assert.equal(p[i].ringe.to,ORIGINAL[i].ringe);assert.equal(p[i].saussure.to,ORIGINAL[i].saussure);}
  contiguous(p,'ringe',102.5,343);contiguous(p,'saussure',101,281);
});
test('all 180 French pages are assigned once in small chunks',()=>{
  const p=getPlan(createState(),'2026-12-17'),pages=[];
  for(const d of p)for(const c of frenchChunks(d.saussure.from,d.saussure.to)){assert.ok(c.to-c.from+1<=5);for(let n=c.from;n<=c.to;n++)pages.push(n);}
  assert.deepEqual(pages,Array.from({length:180},(_,i)=>i+101));
});
test('ticking a goal records its exact endpoint and closes today',()=>{
  const s=createState();toggleGoal(s,'ringe','2026-12-17',true);const p=getPlan(s,'2026-12-17');
  assert.equal(position(s,'ringe'),112);assert.equal(p[0].ringe.closed,true);assert.equal(p[0].ringe.done,true);contiguous(p.slice(1),'ringe',112,343);
});
test('Ukrainian check-in does not reshuffle either untouched reading plan',()=>{
  const s=createState(),before=getPlan(s,'2026-12-17');toggleGoal(s,'ukrainian','2026-12-17',true);const after=getPlan(s,'2026-12-17');
  assert.deepEqual(after.map(d=>d.ringe.to),before.map(d=>d.ringe.to));assert.deepEqual(after.map(d=>d.saussure.to),before.map(d=>d.saussure.to));
});
test('finishing early with fewer pages reallocates every unread page',()=>{
  const s=createState();getPlan(s,'2026-12-17');record(s,{book:'saussure',date:'2026-12-17',cursor:108,closed:true});const p=getPlan(s,'2026-12-17');
  assert.equal(p[0].saussure.to,114);assert.equal(p[0].saussure.done,true);contiguous(p.slice(1),'saussure',108,281);
});
test('reading ahead reduces future work and never asks for those pages again',()=>{
  const s=createState();record(s,{book:'saussure',date:'2026-12-17',cursor:150,closed:true});const p=getPlan(s,'2026-12-17');
  contiguous(p.slice(1),'saussure',150,281);assert.ok(p[1].saussure.to-p[1].saussure.from<13);
});
test('saving mid-session holds the existing goal steady and reserves its remainder',()=>{
  const s=createState();getPlan(s,'2026-12-17');record(s,{book:'saussure',date:'2026-12-17',cursor:108,closed:false});
  const p=getPlan(s,'2026-12-17');assert.equal(p[0].saussure.to,114);assert.equal(p[0].saussure.done,false);assert.equal(p[1].saussure.from,114);
});
test('new day carries an unfinished session from the actual bookmark',()=>{
  const s=createState();record(s,{book:'saussure',date:'2026-12-17',cursor:108,closed:false});
  const p=getPlan(s,'2026-12-18');contiguous(p,'saussure',108,281);assert.equal(p[0].saussure.from,108);
});
test('a wholly missed day is automatically shared across the days left',()=>{
  const s=createState();getPlan(s,'2026-12-17');const p=getPlan(s,'2026-12-18');
  contiguous(p,'saussure',101,281);contiguous(p,'ringe',102.5,343);assert.equal(p.length,14);assert.ok(p[0].saussure.to-p[0].saussure.from<26);
});
test('carry forward puts exactly the missed French goal into the next day',()=>{
  const s=createState();s.config.mode='carry';const p=getPlan(s,'2026-12-18');
  assert.equal(p[0].saussure.from,101);assert.equal(p[0].saussure.to,127);contiguous(p,'saussure',101,281);
});
test('carry forward leaves breathing room after reading far ahead',()=>{
  const s=createState();s.config.mode='carry';record(s,{book:'saussure',date:'2026-12-17',cursor:150,closed:true});const p=getPlan(s,'2026-12-18');
  assert.equal(p[0].saussure.rest,true);assert.equal(p[1].saussure.rest,true);assert.equal(p[2].saussure.from,150);assert.equal(p[2].saussure.to,153);
});
test('Christmas Day stays free of new Ringe while French remains small',()=>{
  const s=createState();record(s,{book:'ringe',date:'2026-12-17',cursor:112});record(s,{book:'saussure',date:'2026-12-17',cursor:114});
  const p=getPlan(s,'2026-12-17'),x=p.find(d=>d.date==='2026-12-25');assert.equal(x.ringe.rest,true);assert.ok(x.saussure.to-x.saussure.from<=7);
});
test('an extra day off removes work there and keeps complete coverage',()=>{
  const s=createState();s.config.daysOff=['2026-12-20'];const p=getPlan(s,'2026-12-17');assert.equal(p[3].ringe.rest,true);assert.equal(p[3].saussure.rest,true);contiguous(p,'ringe',102.5,343);contiguous(p,'saussure',101,281);
});
test('unchecking an accidental completion restores that book only',()=>{
  const s=createState();toggleGoal(s,'ringe','2026-12-17',true);toggleGoal(s,'saussure','2026-12-17',true);toggleGoal(s,'ringe','2026-12-17',false);
  assert.equal(position(s,'ringe'),102.5);assert.equal(position(s,'saussure'),114);assert.equal(getPlan(s,'2026-12-17')[0].ringe.done,false);
});
test('custom backwards correction is retained and the remaining work is rebuilt',()=>{
  const s=createState();record(s,{book:'saussure',date:'2026-12-17',cursor:140});record(s,{book:'saussure',date:'2026-12-17',cursor:120});const p=getPlan(s,'2026-12-17');contiguous(p.slice(1),'saussure',120,281);
});
test('Ukrainian never accumulates a missed-day backlog',()=>{
  const s=createState();toggleGoal(s,'ukrainian','2026-12-17',true);const p=getPlan(s,'2026-12-19');assert.equal(p[0].ukrainian.minutes,0);assert.equal(p[0].ukrainian.done,false);assert.equal(s.config.ukrainianMinutes,15);
});
test('both completed books remain complete for every remaining day',()=>{
  const s=createState();record(s,{book:'ringe',date:'2026-12-17',cursor:343});record(s,{book:'saussure',date:'2026-12-17',cursor:281});const p=getPlan(s,'2026-12-18');assert.ok(p.every(d=>d.ringe.rest&&d.saussure.rest));
});
test('the last available study day contains all remaining reading',()=>{
  const s=createState();s.config.daysOff=['2026-12-31'];s.config.mode='carry';const p=getPlan(s,'2026-12-29');assert.equal(p[1].ringe.to,343);assert.equal(p[1].saussure.to,281);assert.equal(p[2].ringe.rest,true);
});
test('a changed deadline reallocates all work through the new final day',()=>{
  const s=createState();s.config.deadline='2027-01-07';const p=getPlan(s,'2026-12-17');assert.equal(p.at(-1).date,'2027-01-07');contiguous(p,'ringe',102.5,343);contiguous(p,'saussure',101,281);
});
test('past-deadline plan is empty without erasing progress',()=>{
  const s=createState();record(s,{book:'saussure',date:'2026-12-17',cursor:190});assert.deepEqual(getPlan(s,'2027-01-01'),[]);assert.equal(position(s,'saussure'),190);
});
test('JSON backup restores bookmarks, history, settings and frozen goals',()=>{
  const s=createState();record(s,{book:'ringe',date:'2026-12-17',cursor:112});record(s,{book:'ukrainian',date:'2026-12-17',minutes:18,location:'A0.1, exercise 3'});const backup=validateImport(JSON.parse(JSON.stringify(s)));assert.deepEqual(backup,s);assert.deepEqual(getPlan(backup,'2026-12-18'),getPlan(s,'2026-12-18'));
});
test('malformed backups, nonfinite positions and impossible dates are rejected',()=>{
  assert.throws(()=>validateImport({schema:1,config:{},events:[]}));const s=createState();s.events=[{book:'ringe',date:'2026-12-17',cursor:Infinity}];assert.throws(()=>validateImport(s));assert.equal(validDate('2026-02-31'),false);assert.equal(validDate('hello'),false);assert.equal(plusDays('2026-12-31'),'2027-01-01');
});
test('half-section starting bookmark is stated without inventing an exact page',()=>{assert.equal(bookmarkLabel('ringe',102.5),'Halfway through 3.2.3');});
test('closing early on the final day identifies reading that needs a new date',()=>{
  const s=createState();record(s,{book:'saussure',date:'2026-12-31',cursor:190,closed:true});const p=getPlan(s,'2026-12-31');assert.deepEqual(unallocatedBooks(s,p),['saussure']);
});
test('marking every remaining date off identifies both unallocated books',()=>{
  const s=createState();s.config.daysOff=['2026-12-30','2026-12-31'];const p=getPlan(s,'2026-12-30');assert.deepEqual(unallocatedBooks(s,p),['ringe','saussure']);
});
