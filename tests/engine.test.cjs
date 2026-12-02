'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const KC = require('../website/products/kid-call/engine.js');
const demo = require('../scripts/demo.cjs');
function clip(kind,seed=6) {
  const s=KC.sample(kind,seed);
  return KC.analyze(s.samples,s.rate);
}
const templates = ['A','B'].flatMap(kidId=>[1,2,3].map(i=>({
  kidId,sessionId:'e'+i,recordingId:kidId+i,recordedAt:'2026-01-01T12:00:00Z',analysis:clip(kidId,i)})));
const query={sessionId:'q',recordingId:'q1',recordedAt:'2026-01-02T12:00:00Z'};
const match=(a,t=templates,q=query)=>KC.rank(a,t,q);
test('A and B have reproducible but distinct rising contours and held-out candidates',()=>{
  for (const id of ['A','B']) {
    const a=clip(id);
    assert.equal(a.usable,true);
    assert.ok(a.features.pitch[1]>a.features.pitch[0]);
    assert.equal(a.spectrum.frames[0].length,64);
    assert.equal(match(a).candidate,id);
  }
});
test('silence, competing callers, clipping, low-pitched fixture and machinery abstain',()=>{
  for(const kind of ['silence','overlap','clipped','adult','machinery']) {
    const m=match(clip(kind));
    assert.equal(m.status,'uncertain',kind);
    assert.ok(m.reason);
  }
});
test('quality gate accepts a 48 kHz version of a query and rejects bad inputs',()=>{
  const a=KC.sample('A',6), inflated=Float32Array.from({length:a.samples.length*6},(_,i)=>a.samples[Math.floor(i/6)]);
  assert.equal(match(KC.analyze(inflated,48000)).candidate,'A');
  assert.equal(KC.analyze(new Float32Array(80),8000).usable,false);
  inflated[12]=NaN;
  assert.equal(KC.analyze(inflated,48000).usable,false);
});
test('duplicate segments caught even with renamed recording and session',()=>{
  assert.match(match(clip('A',1)).reason,/Duplicate/);
});
test('original recording and session partitions are indivisible',()=>{
  for(const change of [{sessionId:'e2'},{recordingId:'A1'}])
    assert.match(match(clip('A'),templates,{...query,...change}).reason,/shares/);
  const rows=demo.enumerate();
  assert.throws(()=>demo.verifySplits([...rows,{...rows[0],split:'test'}]),/crosses splits/);
});
test('missing, stale or future enrollment is ineligible',()=>{
  assert.match(match(clip('A'),[]).reason,/Empty/);
  for (const when of ['2026-01-12','2025-12-31'])
    assert.match(match(clip('A'),templates,{...query,recordedAt:when}).reason,/eligible/);
  assert.match(match(clip('A'),templates,{...query,recordedAt:'unspecified'}).reason,/Missing/);
});
test('one candidate cannot produce a separation margin',()=>{
  assert.match(match(clip('A'),templates.filter(t=>t.kidId==='A')).reason,/two eligible/);
});
test('ambiguous neighbours and distant unseen identities abstain',()=>{
  assert.match(match(clip('near')).reason,/too close/);
  assert.match(match(clip('unknown')).reason,/distant/);
});
test('changed dam records cannot affect acoustic scores or stored evaluation',()=>{
  const a=clip('A');
  const before=match(a,templates.map(t=>({...t,damId:'D1'})));
  const snapshot=JSON.stringify(before);
  assert.deepEqual(match(a,templates.map(t=>({...t,damId:'D2'}))),before);
  assert.equal(JSON.stringify(before),snapshot);
});
test('frozen defaults agree with development-only selection and replay',()=>{
  const actual=demo.report();
  assert.deepEqual(actual,require('../examples/v1/expected.json'));
  assert.equal(actual.threshold.maxDistance,KC.defaults.maxDistance);
  assert.equal(actual.threshold.minMargin,KC.defaults.minMargin);
  assert.ok(actual.heldOut.unknownAccepted>0,'lookalike is a genuine false match');
  assert.equal(actual.timeToConfirmedReunionSeconds,null);
});
test('export reports preserve frozen gallery, separate provenance, count missing truth',()=>{
  const {report}=require('../scripts/session-report.cjs');
  const base={query:{sessionId:'s',recordingId:'r',origin:'field'},gallery:[{kidId:'a'}],
    prediction:{status:'candidate',candidate:'a'},decision:{chosenKid:'a'}};
  const archive={schema:'oasis.kid-call.session/1',enrollments:[{kidId:'z'}],trials:[
    {...base,outcome:{kidId:'z',damId:'d',truthStatus:'unfamiliar',attempted:true,
      assignedKid:'z',assignedDam:'other',encounterAt:'2026-01-01T11:00:00Z',confirmedAt:'2026-01-01T11:00:35Z'}},
    base,{...base,query:{...base.query,origin:'synthetic'}}]};
  const r=report(archive).byProvenance;
  assert.deepEqual(r.field.unknownFalseAcceptanceAmongVerified,{count:1,denominator:1,fraction:1});
  assert.equal(r.field.acceptedAccuracyAmongVerified.fraction,0);
  assert.equal(r.field.acceptedAwaitingConfirmation,1);
  assert.equal(r.synthetic.acceptedAccuracyAmongVerified.fraction,null);
  assert.equal(r.field.wrongAssignmentsPerScorableAttempt.fraction,1);
  assert.equal(r.field.wrongAssignmentsPerAttemptedReunion,null);
  assert.equal(r.field.medianSecondsToConfirmedReunion,35);
});
