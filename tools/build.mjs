import {readFile,writeFile,mkdir,copyFile,readdir} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>readFile(path.join(root,p),'utf8');
const modules={};
const names=(await readdir(path.join(root,'src'))).filter(n=>n.endsWith('.js'));
for(const name of names) {
  let source=await read('src/'+name), exports=[];
  source=source.replace(/import \* as (\w+) from ['"]([^'"]+)['"];?/g,(_,n,p)=>'const '+n+'=require('+JSON.stringify(p)+');');
  source=source.replace(/import \{([^}]+)\} from ['"]([^'"]+)['"];?/g,(_,n,p)=>'const {'+n+'}=require('+JSON.stringify(p)+');');
  source=source.replace(/export (class|function|const|let) (\w+)/g,(_,kind,n)=>{exports.push(n);return kind+' '+n;});
  source=source.replace(/await new Promise\(resolve=>requestAnimationFrame\(resolve\)\);/g,'await new Promise(resolve=>requestAnimationFrame(resolve));');
  modules['src/'+name]=(name==='main.js'?'async ':'')+'function(module,exports,require){\n'+source+'\nObject.assign(exports,{'+exports.join(',')+'});\n}';
}
const core=await read('vendor/three.core.js');
const three=(await read('vendor/three.module.js')).replaceAll('./three.core.js','three-core');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const imports={three:data(three),'three-core':data(core)};
let bundle='import * as THREE from "three";\nconst factories=Object.create(null), cache=Object.create(null);\n';
bundle+='factories.three=function(module){module.exports=THREE;};\n';
for(const [name,source] of Object.entries(modules))bundle+='factories['+JSON.stringify(name)+']='+source+';\n';
bundle+=`function load(id,from='') {
  let key=id;
  if(id.startsWith('.')) {
    const parts=from.split('/');parts.pop();
    for(const p of id.split('/')) {if(p==='..')parts.pop();else if(p!=='.')parts.push(p);}
    key=parts.join('/');
  }
  if(cache[key])return cache[key].exports;
  if(!factories[key])throw new Error('Missing module '+key);
  const m={exports:{}};cache[key]=m;
  const result=factories[key](m,m.exports,p=>load(p,key));
  return result instanceof Promise?result:m.exports;
}
load('src/main.js');`;
let html=await read('index.html');
html=html.replace(/<script type="importmap">[\s\S]*?<\/script>/,'<script type="importmap">'+JSON.stringify({imports})+'</script>');
html=html.replace('<link rel="stylesheet" href="./style.css">','<style>'+await read('style.css')+'</style>');
html=html.replace('</head>','<!-- Three.js license\n'+await read('vendor/LICENSE')+'\n-->\n</head>');
html=html.replace('<script type="module" src="./src/main.js"></script>','<script type="module">'+bundle.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir(path.join(root,'dist'),{recursive:true});
await writeFile(path.join(root,'dist/index.html'),html);
await copyFile(path.join(root,'vendor/LICENSE'),path.join(root,'dist/THREE-LICENSE.txt'));
console.log('Built standalone dist/index.html ('+Math.round(Buffer.byteLength(html)/1024)+' KiB)');

