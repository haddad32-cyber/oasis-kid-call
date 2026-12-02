'use strict';
// Aggregate an operator export offline. Do not print identities, filenames or raw sound.
const fs = require('node:fs');
const fraction=(n,d)=>({count:n,denominator:d,fraction:d?Number((n/d).toFixed(5)):null});
function summarize(trials) {
  const accepted=trials.filter(t=>t.prediction.status==='candidate');
  const verified=trials.filter(t=>t.outcome?.kidId && t.outcome.truthStatus!=='unresolved');
  const verifiedAccepted=verified.filter(t=>t.prediction.status==='candidate');
  const unknown=verified.filter(t=>t.outcome.truthStatus==='unfamiliar');
  const wrongChosen=verified.filter(t=>t.decision?.chosenKid && t.decision.chosenKid!==t.outcome.kidId);
  const chosen=verified.filter(t=>t.decision?.chosenKid);
  const attempted=trials.filter(t=>t.outcome?.attempted===true);
  const scorable=attempted.filter(t=>verified.includes(t) && t.outcome.damId &&
    (t.outcome.assignedKid!==undefined && t.outcome.assignedDam!==undefined));
  const wrong=scorable.filter(({outcome:o})=>
    (o.assignedKid && o.assignedKid!==o.kidId) || (o.assignedDam && o.assignedDam!==o.damId));
  const seconds=verified.flatMap(({outcome:o})=>{
    if(!o.encounterAt || !o.confirmedAt) return [];
    const duration=(Date.parse(o.confirmedAt)-Date.parse(o.encounterAt))/1000;
    return Number.isFinite(duration) && duration>=0 ? [duration] : [];
  }).sort((a,b)=>a-b);
  const mid=Math.floor(seconds.length/2);
  return {
    querySegments:trials.length,originalRecordings:new Set(trials.map(t=>t.query.recordingId)).size,
    sessions:new Set(trials.map(t=>t.query.sessionId)).size,awaitingConfirmation:trials.length-verified.length,
    coverage:fraction(accepted.length,trials.length),
    acceptedAwaitingConfirmation:accepted.length-verifiedAccepted.length,
    acceptedAccuracyAmongVerified:fraction(verifiedAccepted.filter(t=>t.prediction.candidate===t.outcome.kidId).length,verifiedAccepted.length),
    unknownFalseAcceptanceAmongVerified:fraction(unknown.filter(t=>t.prediction.status==='candidate').length,unknown.length),
    wrongSelectedKidAmongVerifiedChoices:fraction(wrongChosen.length,chosen.length),
    confirmedIdentityWithoutOpenSetStatus:verified.filter(t=>!['enrolled','unfamiliar'].includes(t.outcome.truthStatus)).length,
    attemptsLogged:attempted.length,attemptStatusMissing:trials.filter(t=>typeof t.outcome?.attempted!=='boolean').length,
    attemptedReunionsMissingAssignmentOrTruth:attempted.length-scorable.length,
    wrongAssignmentsPerScorableAttempt:fraction(wrong.length,scorable.length),
    wrongAssignmentsPerAttemptedReunion:attempted.length===scorable.length && trials.every(t=>typeof t.outcome?.attempted==='boolean')
      ? fraction(wrong.length,attempted.length).fraction : null,
    timedConfirmedReunions:seconds.length,
    medianSecondsToConfirmedReunion:seconds.length?(seconds.length%2?seconds[mid]:(seconds[mid-1]+seconds[mid])/2):null
  };
}
function sessionIntervals(trials) {
  const groups=new Map();
  for(const t of trials) {
    const id=t.query.sessionId;
    if(!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(t);
  }
  if(groups.size<2) return null;
  const blocks=[...groups.values()];
  const fields=['coverage','acceptedAccuracyAmongVerified','unknownFalseAcceptanceAmongVerified',
    'wrongAssignmentsPerAttemptedReunion','medianSecondsToConfirmedReunion'];
  const draws=Object.fromEntries(fields.map(k=>[k,[]]));
  let state=435799;
  for(let i=0;i<1000;i++) {
    const selected=[];
    for(let j=0;j<blocks.length;j++) {
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      selected.push(...blocks[Math.floor(state/4294967296*blocks.length)]);
    }
    const m=summarize(selected);
    for(const key of fields) {
      const v=m[key]?.fraction ?? m[key];
      if(Number.isFinite(v)) draws[key].push(v);
    }
  }
  return Object.fromEntries(fields.map(key=>{
    const values=draws[key].sort((a,b)=>a-b);
    return [key,{definedReplicates:values.length,percentile95:values.length?
      [values[Math.floor(.025*(values.length-1))],values[Math.ceil(.975*(values.length-1))]]:null}];
  }));
}
function report(archive) {
  if(archive.schema!=='oasis.kid-call.session/1' || !Array.isArray(archive.trials))
    throw Error('Expected a version 1 Kid Call session archive.');
  const groups=new Map();
  for(const t of archive.trials) {
    if(!t.query?.origin || !Array.isArray(t.gallery) || !['candidate','uncertain'].includes(t.prediction?.status))
      throw Error('Invalid trial structure.');
    if(!groups.has(t.query.origin)) groups.set(t.query.origin,[]);
    groups.get(t.query.origin).push(t);
  }
  return {schema:'oasis.kid-call.session-summary/1',byProvenance:Object.fromEntries(
    [...groups].map(([origin,trials])=>[origin,{...summarize(trials),sessionBootstrap:sessionIntervals(trials)}])),
    notes:['Each query uses its original gallery and recorded outcome. Repeated segments remain clustered within recordings and sessions.',
      'Retain the denominator of unverified calls: missing confirmations can bias performance estimates.',
      'The operator must record unfamiliar status independently. Use whole unseen kids for an open-set test.',
      'A physical assignment is wrong if the first assigned kid or dam disagrees with independent verification. Null assignments denote abstention. Missing assignment or attempt status prevents a complete per-attempt rate.',
      'Time uses operator-observed encounter and verified-correct reunion timestamps. Notebook entry time is excluded. Keep one query per encounter for prospective reunion endpoints.',
      'Session bootstrap intervals use 1,000 deterministic resamples of complete sessions and report the number of defined replicates. Very few sessions or repeated kids across sessions limit interpretation.']};
}
if(require.main===module) {
  try {
    if(process.argv.length!==3) throw Error('Usage: node scripts/session-report.cjs <private-session-export.json>');
    console.log(JSON.stringify(report(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2));
  } catch(error) {console.error(error.message);process.exitCode=1;}
}
module.exports={report};
