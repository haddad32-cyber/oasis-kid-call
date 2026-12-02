'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../website');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.ttf':'font/ttf','.wav':'audio/wav','.zip':'application/zip'};
function makeServer(){
 return http.createServer((req,res)=>{
   let relative;try{relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
   if(relative==='/'){res.writeHead(302,{Location:'/products/kid-call/'}).end();return;}
   if(relative.endsWith('/'))relative+='index.html';
   const target=path.resolve(root,'.'+relative);
   if(!target.startsWith(root+path.sep)){res.writeHead(404).end();return;}
   fs.readFile(target,(err,data)=>{if(err){res.writeHead(404).end();return;}
     res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);});
 });
}
module.exports=makeServer;
if(require.main===module){const port=Number(process.argv[2]||8765);const server=makeServer();server.on('error',e=>{console.error(e.message);process.exitCode=1;});server.listen(port,'127.0.0.1',()=>console.log('Kid Call: http://127.0.0.1:'+server.address().port+'/products/kid-call/'));}
