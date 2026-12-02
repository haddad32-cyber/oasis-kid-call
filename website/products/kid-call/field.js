'use strict';
(() => {
let db, current, recorder, stream, selectedTrial, loading=0;
const now=()=>new Date().toISOString(), uid=()=>crypto.randomUUID();
const message=s=>{el('fieldStatus').textContent=s;};
const val=id=>el(id).value.trim();
function requireValue(id,label){const s=val(id);if(!s)throw Error('Enter '+label+'.');return s;}
function fresh(){return {schema:'oasis.kid-call.session/1',engine:KC.version,mode:'operator notebook / unvalidated; see provenance on every recording',recordings:{},enrollments:[],events:[],trials:[]};}
function transact(change){
  return new Promise((resolve,reject)=>{
    if(!db)return reject(Error('Local storage unavailable. Open the localhost preview in a normal browser.'));
    const tx=db.transaction('archive',change?'readwrite':'readonly'),st=tx.objectStore('archive'),req=st.get('current');let state,failure;
    req.onsuccess=()=>{state=req.result||fresh();try{if(change){change(state);st.put(state,'current');}}catch(e){failure=e;tx.abort();}};
    tx.oncomplete=()=>resolve(state);tx.onabort=()=>reject(failure||tx.error||Error('Local save interrupted.'));
    tx.onerror=()=>reject(failure||tx.error||Error('Local save failed.'));
  });
}
function handle(id,fn){el(id).onclick=async()=>{const b=el(id);b.disabled=true;try{await fn();}catch(e){message(e.message);}finally{if(id!=='record'||!recorder)b.disabled=false;}};}
function timeInput(date){const d=new Date(date.getTime()-date.getTimezoneOffset()*60000);return d.toISOString().slice(0,19);}
el('when').value=timeInput(new Date());
function permission(){if(!el('consent').checked)throw Error('Confirm permission to retain the original audio.');}
function asBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});}
async function loadAudio(blob,name,captured){
  const token=++loading;resetAudio();permission();
  if(blob.size>20*1024*1024)throw Error('Use an original file up to 20 MiB.');
  const bytes=await blob.arrayBuffer();const hash=await crypto.subtle.digest('SHA-256',bytes);
  // A fixed decode rate makes features independent of the playback device.
  const ctx=new OfflineAudioContext(1,1,16000),buffer=await ctx.decodeAudioData(bytes.slice(0));
  if(buffer.duration>180)throw Error('Use an original recording up to 180 s.');
  const samples=new Float32Array(buffer.length);
  for(let c=0;c<buffer.numberOfChannels;c++){const channel=buffer.getChannelData(c);for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/buffer.numberOfChannels;}
  const data=await asBase64(blob);if(token!==loading)return;permission();
  current={id:Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join(''),original:{name,mime:blob.type,bytes:blob.size,data},samples,rate:buffer.sampleRate,url:URL.createObjectURL(blob)};
  el('player').src=current.url;el('start').value=0;el('end').value=Math.min(10,buffer.duration).toFixed(3);
  if(captured)el('when').value=timeInput(captured);else el('when').value='';
  message('Loaded '+buffer.duration.toFixed(2)+' s. '+(captured?'':'Enter the original recording time. '));
}
function resetAudio(){if(current)URL.revokeObjectURL(current.url);current=null;el('player').removeAttribute('src');el('player').load();el('signal').textContent='';el('fieldscope').hidden=true;}
el('file').onchange=async()=>{try{if(el('file').files.length)await loadAudio(el('file').files[0],el('file').files[0].name,null);}catch(e){message(e.message);}finally{el('file').value='';}};
handle('listMic',async()=>{
 if(!navigator.mediaDevices?.enumerateDevices)throw Error('Input list unavailable. Select the input in your recorder and import the file.');
 const devices=await navigator.mediaDevices.enumerateDevices();const select=el('mic');select.length=1;
 devices.filter(d=>d.kind==='audioinput'&&d.deviceId).forEach((d,i)=>select.add(new Option(d.label||'Audio input '+(i+1),d.deviceId)));
 message('Listed accessible inputs. Some devices show names only after microphone permission.');
});
handle('record',async()=>{
  permission();if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Microphone capture unavailable. Import a phone recording or open the lab on localhost or HTTPS.');
  let started;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{...(val('mic')?{deviceId:{exact:val('mic')}}:{}),echoCancellation:false,noiseSuppression:false,autoGainControl:false}});permission();
    recorder=new MediaRecorder(stream);const parts=[];recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
    recorder.onstop=async()=>{const type=recorder.mimeType;stream.getTracks().forEach(t=>t.stop());recorder=null;stream=null;el('stop').disabled=true;el('record').disabled=false;clearTimeout(timer);
      try{await loadAudio(new Blob(parts,{type}),'microphone-original',started);}catch(e){message(e.message);}};
    recorder.start();started=new Date();el('stop').disabled=false;message('Recording locally. Stop after the encounter. Automatic stop at 60 s.');
    var timer=setTimeout(()=>{if(recorder?.state==='recording')recorder.stop();},60000);
  }catch(e){stream?.getTracks().forEach(t=>t.stop());recorder=null;throw e;}
});
el('stop').onclick=()=>{if(recorder?.state==='recording')recorder.stop();};
function segment(){
  permission();if(!current)throw Error('Load or record original audio first.');
  const start=Number(requireValue('start','segment start')),end=Number(requireValue('end','segment end')),sr=current.rate;
  if(!Number.isFinite(start+end)||start<0||end<=start||end*sr>current.samples.length+sr*.00051||end-start>10)throw Error('Choose a segment inside the recording, up to 10 s.');
  const samples=current.samples.subarray(Math.round(start*sr),Math.round(end*sr));
  const measured=KC.analyze(samples,sr), observed=requireValue('observed','the handler’s source observation');
  const {spectrum,...analysis}=measured;
  if(observed!=='Single kid'){analysis.usable=false;analysis.reason='Handler flagged '+observed.toLowerCase()+'.';}
  plotWave(el('fwave'),samples);plotSpec(el('fspec'),spectrum);el('fieldscope').hidden=false;
  el('faxis').textContent=start.toFixed(3)+'–'+end.toFixed(3)+' s · spectrum 0–4 kHz, upward';
  el('signal').textContent=analysis.reason+(analysis.features?' Pitch contour '+analysis.features.pitch.map(Math.round).join(' / ')+' Hz. Active duration '+analysis.features.duration.toFixed(2)+' s.':'');
  return {start,end,observed,analysis};
}
handle('inspect',async()=>{segment();message('Segment inspected.');});
function metadata(){
  const t=new Date(requireValue('when','recording time'));if(!Number.isFinite(+t))throw Error('Invalid recording time.');
  return {origin:val('origin'),recordingId:current.id,recordedAt:t.toISOString(),sessionId:requireValue('session','session ID'),device:requireValue('device','device ID')};
}
function keepOriginal(s,m){
  const before=s.recordings[m.recordingId];
  if(before && ['recordedAt','sessionId','device','origin'].some(k=>before[k]!==m[k]))throw Error('This original already belongs to another time, session or device. Use its original metadata.');
  if(!before)s.recordings[m.recordingId]={...m,...current.original,consentedAt:now(),source:'field operator import or capture'};
}
function profile(){return {kidId:requireValue('kid','observed kid ID'),damId:requireValue('dam','verified dam ID'),reference:requireValue('ref','farm record reference')};}
function render(s){
  const g=el('gallery');g.replaceChildren();
  if(!s.enrollments.length)g.textContent='The field gallery is empty.';
  for(const item of s.enrollments){const a=document.createElement('article'),title=document.createElement('strong'),detail=document.createElement('div');title.textContent=item.origin+' · '+item.kidId+' · dam '+item.damId;detail.textContent=item.sessionId+' · '+item.recordedAt+' · '+item.start.toFixed(3)+'–'+item.end.toFixed(3)+' s · '+item.reference;a.append(title,detail);
    for(const action of ['Correct from fields','Delete enrollment']){const b=document.createElement('button');b.textContent=action;b.onclick=async()=>{
      try{const correction=action.startsWith('Correct'),replacement=correction?profile():null;
        if(!confirm(correction?'Apply the kid, dam and reference fields to this enrollment?':'Delete this template from the gallery? Historical trials retain their original evidence.'))return;
        const state=await transact(st=>{const idx=st.enrollments.findIndex(x=>x.id===item.id);if(idx<0)throw Error('Enrollment has already been removed.');
          const old=st.enrollments[idx];if(old.revision!==item.revision)throw Error('Enrollment changed in another tab. Reload before editing.');
          const after=correction?{...old,...replacement,revision:old.revision+1}:null;
          st.events.push({event:correction?'correction':'deletion',at:now(),enrollment:item.id,old:{kidId:old.kidId,damId:old.damId,reference:old.reference,revision:old.revision},replacement});
          if(after)st.enrollments[idx]=after;else{st.enrollments.splice(idx,1);if(!st.enrollments.some(x=>x.recordingId===old.recordingId)&&!st.trials.some(x=>x.query.recordingId===old.recordingId||x.gallery.some(y=>y.recordingId===old.recordingId)))delete st.recordings[old.recordingId];}
        });render(state);message('Gallery updated. Saved trials retain their original record versions.');
      }catch(e){message(e.message);}};a.append(b);}g.append(a);}
}
handle('enroll',async()=>{
  const clip=segment(),m=metadata(),p=profile();if(!clip.analysis.usable)throw Error(clip.analysis.reason);
  const original=current;
  const s=await transact(st=>{if(current!==original)throw Error('Recording changed.');keepOriginal(st,m);
    if(st.trials.some(x=>x.query.recordingId===m.recordingId||x.query.sessionId===m.sessionId))throw Error('This recording or session is already query evidence.');
    if(st.enrollments.some(x=>x.analysis.fingerprint===clip.analysis.fingerprint||(x.recordingId===m.recordingId&&clip.start<x.end&&clip.end>x.start)))throw Error('Duplicate or overlapping enrollment clip.');
    st.enrollments.push({id:uid(),revision:1,enrolledAt:now(),...m,...clip,...p});});render(s);message('Saved enrollment for '+p.kidId+'.');
});
function eligible(all,at){
  const recent=all.filter(x=>{const age=(Date.parse(at)-Date.parse(x.recordedAt))/86400000;return age>=0&&age<=KC.defaults.maxAgeDays;});
  return recent.filter(x=>recent.filter(y=>y.kidId===x.kidId).length>=2);
}
handle('query',async()=>{
  const clip=segment(),m=metadata(),id=uid(),original=current;
  const s=await transact(st=>{if(current!==original)throw Error('Recording changed.');keepOriginal(st,m);
    const gallery=eligible(st.enrollments.filter(x=>x.origin===m.origin),m.recordedAt);
    const result=KC.rank(clip.analysis,gallery,m);
    const leak=st.enrollments.some(x=>x.sessionId===m.sessionId||x.recordingId===m.recordingId||x.analysis.fingerprint===clip.analysis.fingerprint);
    if(leak)throw Error('Use a different recording and session from every enrollment.');
    if(st.trials.some(x=>x.query.analysis.fingerprint && x.query.analysis.fingerprint===clip.analysis.fingerprint||x.query.recordingId===m.recordingId&&clip.start<x.query.end&&clip.end>x.query.start))throw Error('This query segment was already evaluated.');
    const pairings=gallery.filter(x=>result.candidate===x.kidId);
    const dams=[...new Set(pairings.map(x=>x.damId))];const pairing=dams.length===1?{damId:dams[0],references:[...new Set(pairings.map(x=>x.reference))]}:null;
    st.trials.push({id,createdAt:now(),query:{...m,...clip},gallery:gallery.map(x=>({id:x.id,revision:x.revision,kidId:x.kidId,damId:x.damId,reference:x.reference,recordingId:x.recordingId,start:x.start,end:x.end,recordedAt:x.recordedAt,sessionId:x.sessionId,analysis:x.analysis})),prediction:result,pairing,decision:null,outcome:null,engine:KC.version,thresholds:{...KC.defaults}});
  });
  const trial=s.trials.find(x=>x.id===id);listTrials(s);showTrial(trial);message('Prediction saved. Record the handler’s decision before entering independent verification.');
});
function listTrials(state){
 const list=el('trialList');list.replaceChildren();
 if(!state.trials.length)list.add(new Option('No saved queries',''));
 for(const t of [...state.trials].reverse())list.add(new Option(t.query.origin+' · '+t.query.sessionId+' · '+t.query.recordedAt+' · '+t.query.start.toFixed(2)+' s',t.id));
}
el('trialList').onchange=async()=>{const t=(await transact()).trials.find(x=>x.id===val('trialList'));if(t)showTrial(t);};
function showTrial(trial){selectedTrial=trial.id;el('trialList').value=trial.id;
 el('trialState').textContent=trial.outcome?'Independent outcome recorded.':trial.decision?'Decision recorded. Awaiting independent verification.':'Awaiting handler decision.';el('prediction').textContent=trial.query.origin.toUpperCase()+' · '+rankText(trial.prediction)+'\nQuery '+trial.query.sessionId+' · '+trial.query.recordedAt;el('linkResult').textContent='';el('finalKid').value='';el('finalDam').value='';el('method').value='';for(const id of ['assignedKid','assignedDam','encounterTime','confirmedTime','truth','alternate'])el(id).value='';el('attempt').value='no';el('decision').value=trial.decision?.choice||'Abstain';}
function findTrial(st){const t=st.trials.find(x=>x.id===selectedTrial);if(!t)throw Error('Rank a new call first.');return t;}
handle('lookup',async()=>{
 const state=await transact(),t=findTrial(state);
 if(!t.decision)throw Error('Save the handler decision before looking up a verified kid.');
 const kid=requireValue('finalKid','the independently confirmed kid ID');
 const records=state.enrollments.filter(r=>r.kidId===kid&&r.origin===t.query.origin);
 const dams=[...new Set(records.map(r=>r.damId))];
 el('linkResult').textContent=dams.length===1?'Current gallery record for '+kid+' lists '+dams[0]+' · '+[...new Set(records.map(r=>r.reference))].join(', ')+'. Verify against the farm register.':dams.length?'Conflicting dam records. Consult the farm register.':'No current gallery record for this kid. Consult the farm register.';
});
handle('saveDecision',async()=>{await transact(st=>{const t=findTrial(st);if(t.decision)throw Error('Decision already recorded.');const choice=val('decision');if(choice==='Check suggested kid'&&!t.prediction.candidate)throw Error('This query has no suggested kid.');t.decision={at:now(),choice,chosenKid:choice==='Check another kid'?requireValue('alternate','the kid selected by the handler'):choice==='Check suggested kid'?t.prediction.candidate:null};});el('trialState').textContent='Awaiting independent verification.';message('Decision saved. Verify using the farm record.');});
handle('finish',async()=>{await transact(st=>{const t=findTrial(st);if(!t.decision||t.outcome)throw Error('A pending trial with a saved decision is required.');const truthStatus=requireValue('truth','independent identity status'),attempted=val('attempt')==='yes';
const toISO=id=>val(id)?new Date(val(id)).toISOString():null;
const encounterAt=toISO('encounterTime'),confirmedAt=toISO('confirmedTime'),assignedKid=val('assignedKid')||null,assignedDam=val('assignedDam')||null;
if(attempted&&!encounterAt)throw Error('Enter when the search began.');
if(!!assignedKid!==!!assignedDam)throw Error('Enter both physical assignment IDs.');
if(!attempted&&(encounterAt||confirmedAt||assignedKid))throw Error('Select a physical attempt to record its timing or assignment.');
if(confirmedAt&&(confirmedAt<encounterAt||truthStatus==='unresolved'))throw Error('Check the reunion time and verified identity.');
t.outcome={at:now(),kidId:truthStatus==='unresolved'?null:requireValue('finalKid','confirmed kid ID'),damId:truthStatus==='unresolved'?null:requireValue('finalDam','confirmed dam ID'),method:requireValue('method','verification method or unresolved reason'),truthStatus,attempted,assignedKid,assignedDam,encounterAt,confirmedAt};});el('trialState').textContent='Independent outcome recorded.';message('Independent confirmation saved.');});
handle('export',async()=>{const state=await transact();const url=URL.createObjectURL(new Blob([JSON.stringify({...state,exportedAt:now()})],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='kid-call-field-v1-'+now().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);message('Private session archive prepared. Audio is stored as base64 original bytes.');});
try{const req=indexedDB.open('oasis-kid-call-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('archive');req.onerror=()=>el('storage').textContent='Local storage unavailable. Use the public listening lab.';req.onsuccess=async()=>{db=req.result;const s=await transact();render(s);listTrials(s);const pending=s.trials.filter(t=>!t.outcome).at(-1)||s.trials.at(-1);if(pending)showTrial(pending);el('storage').textContent='Stored on this browser and origin. Export before clearing browser data. Microphone '+(navigator.mediaDevices?.getUserMedia?'available to request.':'unavailable here; import an original audio file.');};}catch(e){el('storage').textContent=e.message;}
})();
