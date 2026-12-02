'use strict';
const el = id => document.getElementById(id);
const labDate = '2026-01-03T10:00:00Z';
let audioContext, activeSound, round = 0, mystery;
function plotWave(canvas, samples) {
  const ctx = canvas.getContext('2d'), w=canvas.width, h=canvas.height;
  ctx.fillStyle='#0b2627'; ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#264743'; ctx.beginPath();
  for(let x=0;x<w;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,h);}
  for(let y=h/2;y<h;y+=h/4){ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.moveTo(0,h-y);ctx.lineTo(w,h-y);}
  ctx.stroke();ctx.strokeStyle='#b9ed85';ctx.beginPath();
  for(let x=0;x<w;x++){let lo=0,hi=0;
    for(let i=Math.floor(x*samples.length/w);i<(x+1)*samples.length/w && i<samples.length;i++){lo=Math.min(lo,samples[i]);hi=Math.max(hi,samples[i]);}
    ctx.moveTo(x,h*(.5-.46*hi));ctx.lineTo(x,h*(.5-.46*lo)+1);}
  ctx.stroke();
}
function plotSpec(canvas, spectrum) {
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,frames=spectrum.frames;
  ctx.fillStyle='#0b2627';ctx.fillRect(0,0,w,h);
  frames.forEach((frame,i)=>frame.forEach((db,j)=>{
    const v=Math.max(0,Math.min(1,(db+65)/65));
    ctx.fillStyle='rgb('+Math.round(11+210*v*v)+','+Math.round(38+197*v)+','+Math.round(39+90*v)+')';
    ctx.fillRect(i*w/frames.length,h-(j+1)*h/frame.length,Math.ceil(w/frames.length),Math.ceil(h/frame.length));
  }));
}
function drawClip(clip,title){
  const analysis=KC.analyze(clip.samples,clip.rate);
  el('scopeTitle').textContent=title;
  plotWave(el('wave'),clip.samples);plotSpec(el('spec'),analysis.spectrum);
  el('freqScale').textContent='0–'+Math.round((analysis.spectrum.frames[0]?.length||0)*analysis.spectrum.hzPerBin)+' Hz ↑';
  el('t1').textContent=(clip.samples.length/clip.rate).toFixed(2)+' s';
}
async function listen(clip,title){
  drawClip(clip,title);
  try{
    audioContext ||= new AudioContext();await audioContext.resume();if(activeSound){activeSound.stop();activeSound=null;}
    const buffer=audioContext.createBuffer(1,clip.samples.length,clip.rate);buffer.copyToChannel(clip.samples,0);
    activeSound=audioContext.createBufferSource();activeSound.buffer=buffer;activeSound.connect(audioContext.destination);activeSound.start();
  }catch(e){el('abStatus').textContent='Audio output unavailable. '+e.message;}
}
function syntheticRank(clip){
  const templates=['A','B'].flatMap(k=>[1,2].map(i=>({kidId:k,analysis:KC.analyze(KC.sample(k,i).samples,8000),sessionId:'enroll',recordingId:k+i,recordedAt:'2026-01-01T10:00:00Z'})));
  return KC.rank(KC.analyze(clip.samples,clip.rate),templates,{sessionId:'query',recordingId:'query-'+round,recordedAt:labDate});
}
function rankText(r){
  return (r.candidate?'Candidate '+r.candidate:'Uncertain')+' · '+r.reason+(r.ranking.length?'\nTemplate distance (smaller is closer): '+r.ranking.map(i=>i.kidId+' '+i.distance.toFixed(3)).join(' / '):'');
}
function newRound(){
  round++;mystery=Math.random()<.5?'A':'B';el('guess').value='';el('abStatus').textContent='';el('reveal').disabled=false;
  drawClip(KC.sample(mystery,round+10),'Mystery call');
}
for(const k of ['A','B'])el('play'+k).onclick=()=>listen(KC.sample(k,1),'Enrolled voice '+k);
el('blind').onclick=()=>listen(KC.sample(mystery,round+10),'Mystery call');
el('next').onclick=newRound;
el('reveal').onclick=()=>{if(!el('guess').value){el('abStatus').textContent='Choose a voice first.';return;}
  el('abStatus').textContent=(el('guess').value===mystery?'Correct. ':'The other voice was closer. ')+'The generator used voice '+mystery+'. '+rankText(syntheticRank(KC.sample(mystery,round+10)));el('reveal').disabled=true;};
el('challenge').onclick=()=>{const clip=KC.sample(el('case').value,31);listen(clip,el('case').selectedOptions[0].text);el('challengeOut').textContent=rankText(syntheticRank(clip));};
plotWave(el('heroPlot'),KC.sample('B',11).samples);newRound();
