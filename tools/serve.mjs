import {createGameServer} from '../server/http.mjs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const port=Number(process.env.PORT||4173),host=process.env.HOST||(process.env.PORT?'0.0.0.0':'127.0.0.1');
const {server}=createGameServer(root);
server.listen(port,host,()=>console.log('NEXORA running at http://'+host+':'+port));
