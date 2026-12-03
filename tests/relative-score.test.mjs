import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../shared/materials.mjs';
import {evaluate} from '../shared/engine.mjs';
const options=catalog.concrete.slice(0,2);
const p={category:'All',strength:3000,weeks:10,life:null,cap:null};
const band=x=>[x,x,x];
// Deliberate test fixture: one mix costs less, the other can arrive sooner.
const estimates={c3000:{price:band(150),lead:band(3)},c4000:{price:band(180),lead:band(1)}};
test('a concrete cost/lead tradeoff reverses the ranking when priorities reverse',()=>{
 for(const [weights,id] of [[[70,15,15],'c3000'],[[15,70,15],'c4000']]){
  const r=evaluate(options,estimates,{...p,weights});
  assert.equal(r.eligible[0].id,id);
  assert.ok(Math.abs(r.eligible[0].score-100*70/85)<1e-10);
  assert.equal(r.eligible[0].scores[2],null);
 }
});
test('a shared life value ties, missing life is omitted, and single eligibility gives exact relative maximum',()=>{
 const shared=Object.fromEntries(Object.entries(estimates).map(([id,e])=>[id,{...e,life:35,lifeBand:[25,35,45]}]));
 assert.deepEqual(evaluate(options,shared,{...p,weights:[0,0,100]}).eligible.map(x=>x.score),[100,100]);
 const single=evaluate(options,shared,{...p,strength:4000,weights:[1,1,1]}).eligible;
 assert.equal(single.length,1);assert.equal(single[0].score,100);
 assert.equal(evaluate(options,shared,{...p,strength:5000,weights:[1,1,1]}).eligible.length,0);
});
