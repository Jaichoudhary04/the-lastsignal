import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {createGameServer} from '../server/http.mjs';

test('production build serves a valid standalone module',async()=>{
  const root=path.resolve(import.meta.dirname,'..');
  const html=await readFile(path.join(root,'dist/index.html'),'utf8');
  const script=html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(script);assert.ok(html.includes('data:text/javascript;base64,'));
  const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:script[1],encoding:'utf8'});
  assert.equal(check.status,0,check.stderr);
  const {server}=createGameServer(root);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/');
    assert.equal(response.status,200);assert.equal(await response.text(),html);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
