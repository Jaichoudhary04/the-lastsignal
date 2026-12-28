import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {RoomService} from './rooms.mjs';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json'};
export function createGameServer(root) {
  const rooms=new RoomService();
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/lobby'&&req.method==='POST') {
      let body='';
      try {
        for await(const chunk of req){body+=chunk;if(body.length>8192)throw Error('Request too large');}
        const result=rooms.request(JSON.parse(body));
        res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(result));
      } catch {res.writeHead(400);res.end('Invalid request');}
      return;
    }
    if(url.pathname==='/api/events'&&req.method==='GET') {
      const q=url.searchParams;
      if(!rooms.connect(q.get('code'),q.get('id'),q.get('ticket'),res)){res.writeHead(404);res.end('Lobby unavailable');}
      return;
    }
    try {
      let p=decodeURIComponent(url.pathname);
      if(p==='/')p='/dist/index.html';
      if(p==='/dev/'||p==='/dev')p='/index.html';
      else if(p.startsWith('/dev/'))p=p.slice(4);
      let file=path.resolve(root,'.'+p);
      if(!file.startsWith(root+path.sep))throw Error('path');
      if((await stat(file)).isDirectory())file=path.join(file,'index.html');
      const body=await readFile(file);
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(body);
    } catch {res.writeHead(404);res.end('Not found');}
  });
  const timer=setInterval(()=>rooms.tick(),100);timer.unref();
  server.on('close',()=>clearInterval(timer));return {server,rooms};
}

