'use strict';
// Headless Chromium interaction check. Set BROWSER to a Chromium executable if needed.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),makeServer=require('../scripts/serve.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'kid-call-browser-')),server=makeServer();
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/products/kid-call/';
 const browser=process.env.BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 const child=spawn(browser,['--headless=new','--disable-gpu','--disable-background-networking','--disable-extensions','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],{stdio:'ignore',windowsHide:true});
 let ws;
 try{
  console.log('Starting temporary headless profile');const portFile=path.join(tmp,'DevToolsActivePort');for(let i=0;i<200&&!fs.existsSync(portFile);i++)await sleep(100);
  const port=fs.readFileSync(portFile,'utf8').split('\n')[0];
  console.log('Connecting to headless Chromium');const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no;});
  let seq=0;const pending=new Map(),errors=[];
  ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.exception?.description||x.params.exceptionDetails.text);const f=pending.get(x.id);if(f){pending.delete(x.id);if(x.error)f.no(Error(x.error.message));else f.ok(x.result);}};
  const cmd=(method,params={})=>new Promise((ok,no)=>{const id=++seq;const timer=setTimeout(()=>no(Error('DevTools timeout '+method)),12000);pending.set(id,{ok:v=>{clearTimeout(timer);ok(v);},no});ws.send(JSON.stringify({id,method,params}));});
  const js=async expression=>{const v=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;};
  const wait=async expr=>{for(let i=0;i<150;i++){if(await js(expr))return;await sleep(55);}throw Error('Timed out: '+expr+' / '+await js("document.querySelector('#fieldStatus')?.textContent"));};
  console.log('Opening clean lab');await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Page.navigate',{url});
  await wait("document.querySelector('#storage')?.textContent.includes('Stored on')");
  console.log('Checking links');const links=await js("Array.from(document.querySelectorAll('a[href]'),a=>a.href).filter(u=>u.startsWith(location.origin))");
  const visited=new Set();const queue=[url,...links];while(queue.length){const u=new URL(queue.shift());const anchor=u.hash;u.hash='';const r=await fetch(u);assert.equal(r.status,200,u.href);const type=r.headers.get('content-type');if(u.pathname.endsWith('.pdf')||u.pathname.endsWith('.zip')){const bytes=Buffer.from(await r.arrayBuffer());assert.ok(bytes.length>1000);assert.ok(bytes.subarray(0,4).toString()==='%PDF'||bytes.subarray(0,2).toString()==='PK');}if(!type?.includes('text/html'))continue;const html=await r.text();if(anchor)assert.ok(html.includes('id="'+decodeURIComponent(anchor.slice(1))+'"'),anchor);if(visited.has(u.href))continue;visited.add(u.href);for(const match of html.matchAll(/(?:href|src)="([^"]+)"/g)){const next=new URL(match[1],u);if(next.origin===u.origin)queue.push(next.href);}}
  console.log('Inspecting widths and workflow');for(const [size,width,height] of [['wide',1280,900],['narrow',390,844]]){
    await cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'),size+' layout overflows');
    if(process.env.PREVIEW_DIR){const pic=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(process.env.PREVIEW_DIR,'kid-call-'+size+'.png'),Buffer.from(pic.data,'base64'));}
  }
  await js("el('guess').value='A';el('reveal').click();");assert.match(await js("el('abStatus').textContent"),/generator used voice/);
  await js("el('case').value='overlap';el('challenge').click()");assert.match(await js("el('challengeOut').textContent"),/Uncertain/);
  await js("el('fieldpanel').open=true;el('consent').checked=true;el('origin').value='synthetic';el('observed').value='Single kid';el('device').value='TEST-device';");
  const load=async(kind,seed,date,session)=>{
    // Create a WAV file in memory, then dispatch through the actual file input.
    await js(`(()=>{const c=KC.sample('${kind}',${seed}),a=new ArrayBuffer(44+c.samples.length*2),d=new DataView(a);
      const str=(p,s)=>[...s].forEach((v,i)=>d.setUint8(p+i,v.charCodeAt(0)));str(0,'RIFF');d.setUint32(4,a.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,c.rate,true);d.setUint32(28,c.rate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,a.byteLength-44,true);c.samples.forEach((x,i)=>d.setInt16(44+i*2,Math.round(x*32767),true));const dt=new DataTransfer();dt.items.add(new File([a],'SYNTHETIC.wav',{type:'audio/wav'}));el('fieldStatus').textContent='';el('file').files=dt.files;el('file').dispatchEvent(new Event('change'));})()`);
    await wait("el('fieldStatus').textContent.startsWith('Loaded')");
    await js(`el('when').value='${date}T12:00:00';el('session').value='${session}';`);
  };
  for(const kind of ['A','B'])for(const seed of [1,2]){
    await load(kind,seed,'2026-01-01','enroll');
    await js(`el('kid').value='${kind}';el('dam').value='dam-${kind}';el('ref').value='bench-register';el('enroll').click();`);
    await wait("el('fieldStatus').textContent.startsWith('Saved enrollment')");
  }
  await js("el('enroll').click()");await wait("el('fieldStatus').textContent.includes('Duplicate')");
  await load('A',6,'2026-01-03','query');await js("el('query').click()");await wait("el('prediction').textContent.includes('Candidate A')");
  await js("el('decision').value='Check suggested kid';el('saveDecision').click()");await wait("el('fieldStatus').textContent.startsWith('Decision saved')");
  await js("el('finalKid').value='A';el('lookup').click()");await wait("el('linkResult').textContent.includes('dam-A')");
  await js("el('finalKid').value='A';el('finalDam').value='dam-A';el('method').value='fixture key';el('truth').value='enrolled';el('finish').click()");await wait("el('fieldStatus').textContent.includes('confirmation saved')");
  await js("window.confirm=()=>true;el('kid').value='A';el('dam').value='revised-dam';el('gallery').querySelector('button').click()");await wait("el('gallery').textContent.includes('revised-dam')");
  const out=path.join(tmp,'downloads');fs.mkdirSync(out);await cmd('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:out});
  await js("el('export').click()");let file;for(let i=0;i<100&&!file;i++){file=fs.readdirSync(out).find(v=>v.endsWith('.json'));await sleep(60);}
  const archive=JSON.parse(fs.readFileSync(path.join(out,file),'utf8'));assert.equal(archive.trials[0].pairing.damId,'dam-A');assert.equal(archive.trials[0].outcome.kidId,'A');assert.equal(archive.enrollments[0].damId,'revised-dam');assert.equal(Object.keys(archive.recordings).length,5);assert.ok(Object.values(archive.recordings).every(x=>x.origin==='synthetic'&&Buffer.from(x.data,'base64').toString('ascii',0,4)==='RIFF'));
  await js("el('gallery').querySelectorAll('button')[1].click()");await wait("el('gallery').querySelectorAll('article').length===3");
  await cmd('Page.reload');await wait("document.querySelectorAll('#gallery article').length===3");
  assert.deepEqual(errors,[]);console.log('PASS: local links and downloads, both viewport widths, A/B reveal, overlap abstention, enrollment, duplicate rejection, query, independent decision and outcome, correction, deletion, persistence and portable original audio.');
 }finally{ws?.close();child.kill();server.closeAllConnections();server.close();for(let i=0;i<20;i++){await sleep(150);try{fs.rmSync(tmp,{recursive:true,force:true});break;}catch{}}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
