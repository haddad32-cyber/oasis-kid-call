'use strict';
const fs = require('node:fs');
const path = require('node:path');
const KC = require('../website/products/kid-call/engine.js');
const dir = path.resolve(__dirname,'../examples/v1');
const design = JSON.parse(fs.readFileSync(path.join(dir,'design.json')));
const round = x => x === null ? null : Number(x.toFixed(5));
const fraction = (n,d) => d ? round(n/d) : null;

function renderInput(voice,seed,device) {
  const {samples,rate} = KC.sample(voice,seed);
  const mix = {flat:0,rounded:.10,soft:.26}[device];
  let previous = 0;
  for (let i = 0; i<samples.length; i++) {
    const x = samples[i];
    samples[i] = Math.round(32767*((1-mix)*x+mix*previous))/32768;
    previous = x;
  }
  return {samples,rate};
}
function enumerate() {
  const rows = [];
  for (const split of design.splits) {
    for (let session = 0; session < split.sessions; session++) {
      for (const voice of split.voices) {
        const sessionId = split.name+'-'+(session+1);
        const recordingId = sessionId+'-'+voice;
        const recordedAt = new Date(Date.UTC(2026,0,split.day,8+session)).toISOString();
        const seed = split.seedStart+session;
        const {samples,rate} = renderInput(voice,seed,split.device);
        rows.push({split:split.name,sessionId,recordingId,recordedAt,seed,
          device:split.device,observedId:voice,analysis:KC.analyze(samples,rate)});
      }
    }
  }
  return rows;
}
function verifySplits(rows) {
  for (const field of ['sessionId','recordingId']) {
    const seen = new Map();
    for (const row of rows) {
      if (seen.has(row[field]) && seen.get(row[field])!==row.split)
        throw Error(field+' crosses splits: '+row[field]);
      seen.set(row[field],row.split);
    }
  }
  const fingerprints = new Set(), unknownFolds = new Map();
  for (const row of rows) {
    if (fingerprints.has(row.analysis.fingerprint)) throw Error('Duplicate fixture signal');
    fingerprints.add(row.analysis.fingerprint);
    if (design.enrolled.includes(row.observedId)) continue;
    if (unknownFolds.has(row.observedId) && unknownFolds.get(row.observedId)!==row.split)
      throw Error('Unknown identity crosses splits');
    unknownFolds.set(row.observedId,row.split);
  }
}
function score(rows,templates) {
  return rows.map(row => {
    const res = KC.rank(row.analysis,templates,row,{maxDistance:Infinity,minMargin:0});
    return {sessionId:row.sessionId,recordingId:row.recordingId,observedId:row.observedId,
      known:design.enrolled.includes(row.observedId),closest:res.candidate,
      distance:res.ranking[0]?.distance ?? null,margin:res.margin};
  });
}
function accepted(row,cfg) {
  return row.closest!==null && row.distance<=cfg.maxDistance && row.margin>=cfg.minMargin;
}
function metrics(rows,cfg) {
  const passed = rows.filter(r=>accepted(r,cfg));
  const correct = passed.filter(r=>r.closest===r.observedId).length;
  const unknown = rows.filter(r=>!r.known).length;
  const unknownAccepted = passed.filter(r=>!r.known).length;
  return {attempts:rows.length,accepted:passed.length,correct,unknown,unknownAccepted,
    coverage:fraction(passed.length,rows.length),acceptedAccuracy:fraction(correct,passed.length),
    unknownFalseAcceptance:fraction(unknownAccepted,unknown),
    wrongSuggestionsPerQuery:fraction(passed.length-correct,rows.length)};
}
function calibrate(dev) {
  const grid = design.maxDistanceGrid.flatMap(maxDistance=>design.minMarginGrid.map(minMargin=>{
    const cfg = {maxDistance,minMargin};
    return {...cfg,...metrics(dev,cfg)};
  }));
  const eligible = grid.filter(x=>x.acceptedAccuracy>=design.requiredDevelopmentAccuracy &&
    x.unknownFalseAcceptance<=design.requiredDevelopmentUnknownFalseAcceptance && x.accepted>0);
  eligible.sort((a,b)=>b.coverage-a.coverage || a.maxDistance-b.maxDistance || b.minMargin-a.minMargin);
  if (!eligible.length) throw Error('No acceptable threshold on development sessions');
  const {maxDistance,minMargin} = eligible[0];
  return {maxDistance,minMargin};
}
function sessionIntervals(test,cfg) {
  const ids = [...new Set(test.map(r=>r.sessionId))];
  const draws = {};
  let state = 17177;
  for (let i = 0; i<1000; i++) {
    const resampled = [];
    for (let n=0;n<ids.length;n++) {
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      const id = ids[Math.floor(state/4294967296*ids.length)];
      resampled.push(...test.filter(r=>r.sessionId===id));
    }
    const m=metrics(resampled,cfg);
    for(const key of ['coverage','acceptedAccuracy','unknownFalseAcceptance','wrongSuggestionsPerQuery']) {
      if (m[key]===null) continue;
      (draws[key] ||= []).push(m[key]);
    }
  }
  return Object.fromEntries(Object.entries(draws).map(([k,v])=>{
    v.sort((a,b)=>a-b);
    return [k,[v[Math.floor(.025*(v.length-1))],v[Math.ceil(.975*(v.length-1))]]];
  }));
}
function wav({samples,rate}) {
  const b=Buffer.alloc(44+2*samples.length);
  b.write('RIFF',0); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(rate,24); b.writeUInt32LE(rate*2,28); b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(2*samples.length,40);
  samples.forEach((x,i)=>b.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(x*32768))),44+2*i));
  return b;
}
function report() {
  const rows = enumerate();
  verifySplits(rows);
  const templates = rows.filter(r=>r.split==='enroll').map(r=>({...r,kidId:r.observedId}));
  const dev = score(rows.filter(r=>r.split==='dev'),templates);
  const test = score(rows.filter(r=>r.split==='test'),templates);
  const threshold = calibrate(dev);
  const bins = [[0,.25],[.25,.55],[.55,1.1],[1.1,Infinity]].map(([lo,hi])=>{
    const items=dev.filter(r=>r.closest && r.distance>=lo && r.distance<hi && r.margin>=threshold.minMargin);
    return {minInclusive:lo,maxExclusive:hi===Infinity?null:hi,n:items.length,
      observedCorrectFraction:fraction(items.filter(r=>r.closest===r.observedId).length,items.length)};
  });
  return {schema:'kid-call.bench-report/1',provenance:design.provenance,algorithm:KC.version,
    threshold,development:metrics(dev,threshold),developmentDistanceReliability:bins,
    heldOut:metrics(test,threshold),sessionBootstrap95:sessionIntervals(test,threshold),
    accuracyCoverage:design.maxDistanceGrid.map(maxDistance=>({maxDistance,
      minMargin:threshold.minMargin,...metrics(test,{...threshold,maxDistance})})),
    simulatedNearNeighbour:metrics(test.filter(r=>r.observedId==='near'),threshold),
    wrongAssignmentsPerAttemptedReunion:null,timeToConfirmedReunionSeconds:null,
    fieldObservation:'No handler, newborn, sibling, reunion times or confirmed outcomes in the fixture.',
    inputs:rows.map(({analysis,...r})=>({...r,fingerprint:analysis.fingerprint})),
    heldOutPredictions:test.map(r=>({...r,accepted:accepted(r,threshold),distance:round(r.distance),margin:round(r.margin)}))};
}
function main() {
  const result = report();
  const files = new Map([['expected.json',Buffer.from(JSON.stringify(result,null,2)+'\n')]]);
  for(const [name,voice,seed,device] of [
    ['SYNTHETIC-A-query','A',41,'soft'],['SYNTHETIC-B-query','B',41,'soft'],
    ['SYNTHETIC-overlap','overlap',41,'soft'],['SYNTHETIC-silence','silence',41,'soft']])
    files.set(name+'.wav',wav(renderInput(voice,seed,device)));
  for(const [name,bytes] of files) {
    const file=path.join(dir,name);
    if(process.argv.includes('--write')) fs.writeFileSync(file,bytes);
    else if(!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes))
      throw Error('Fixture mismatch: '+name+' (use --write to regenerate deliberately).');
  }
  console.log('SYNTHETIC bench replay',JSON.stringify({threshold:result.threshold,heldOut:result.heldOut}));
}
if(require.main===module) main();
module.exports={enumerate,verifySplits,report,metrics,calibrate};
