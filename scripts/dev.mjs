import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
const sql=new DatabaseSync(':memory:');
sql.exec('PRAGMA foreign_keys=ON;');sql.exec(readFileSync('drizzle/0000_phase2.sql','utf8').replaceAll('--> statement-breakpoint',''));
class Statement{constructor(q,p=[]){this.q=q;this.p=p}bind(...p){return new Statement(this.q,p)}first(){return Promise.resolve(sql.prepare(this.q).get(...this.p)??null)}all(){return Promise.resolve(this.execute())}run(){return Promise.resolve(this.execute())}execute(){let s=sql.prepare(this.q);return /^\s*SELECT/i.test(this.q)?{results:s.all(...this.p),success:true}:{results:[],success:true,meta:s.run(...this.p)}}}
const db={prepare:q=>new Statement(q),async batch(stmts){sql.exec('BEGIN');try{let r=stmts.map(s=>s.execute());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
let port=Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||4173;
createServer(async (req,res)=>{try{let chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);const response=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:{...req.headers,'oai-authenticated-user-id':'local-demo-admin'},...(!['GET','HEAD'].includes(req.method)?{body}: {})}),{DB:db});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))}catch(e){res.writeHead(500);res.end('Preview error');console.error(e)}}).listen(port,'0.0.0.0',()=>console.log('AEGIS preview at http://127.0.0.1:'+port));
