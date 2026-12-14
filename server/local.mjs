// Development only. No external identities or network interfaces are accepted.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,readdirSync} from 'node:fs';
import {writeFile,readFile,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import worker from '../dist/server/index.js';

function localStorageBindings(directory) {
  const images=join(directory,'photos');
  mkdirSync(images,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(directory,'diary.sqlite'));
  db.exec('PRAGMA journal_mode=WAL');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (file TEXT PRIMARY KEY)');
  for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()){
    if(db.prepare('SELECT file FROM schema_migrations WHERE file=?').get(file))continue;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(readFileSync(join('drizzle',file),'utf8'));
      db.prepare('INSERT INTO schema_migrations VALUES (?)').run(file);
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  function filePath(key){
    if(!/^[a-f0-9]{64}\/[a-zA-Z0-9-]+\/[a-f0-9-]+$/.test(key))throw Error('Invalid object key');
    return join(images,key.replaceAll('/','_')+'.jpg');
  }
  const DB={
    prepare(sql){
      const stmt=db.prepare(sql);
      return {bind(...args){return {
        first:()=>stmt.get(...args)??null,
        run:()=>({meta:stmt.run(...args)}),
        all:()=>({results:stmt.all(...args)})
      }}};
    },
    batch:statements=>statements.map(statement=>statement.all())
  };
  const BUCKET={
    put:async (key,bytes)=>writeFile(filePath(key),bytes,{flag:'wx',mode:0o600}),
    async get(key){
      try{return {body:await readFile(filePath(key))}}
      catch(e){if(e.code==='ENOENT')return null;throw e}
    },
    async delete(keys){
      for(const key of keys){
        try{await unlink(filePath(key))}
        catch(e){if(e.code!=='ENOENT')throw e}
      }
    }
  };
  return {DB,BUCKET,close:()=>db.close()};
}

export function developmentServer(directory) {
  const env=localStorageBindings(directory);
  const server=createServer(async (req,res)=>{
    try {
      const host='127.0.0.1:'+server.address().port;
      const origin='http://'+host;
      if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin)
        || !req.url.startsWith('/') || req.url.startsWith('//')){
        res.writeHead(403).end();return;
      }
      const headers=new Headers();
      for(const key of ['content-type','x-bud-request','origin']){
        if(req.headers[key])headers.set(key,req.headers[key]);
      }
      headers.set('oai-authenticated-user-id','local-development');
      const body=[];
      let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>20*1024*1024){res.writeHead(413).end();return}
        body.push(chunk);
      }
      const request=new Request(origin+req.url,{
        method:req.method,headers,body:body.length?Buffer.concat(body):undefined
      });
      const response=await worker.fetch(request,env);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      // Make the development-only storage destination explicit in the UI.
      if(new URL(request.url).pathname==='/app.js' && response.status===200){
        res.end((await response.text()).replaceAll('私人云端','本机开发服务')
          .replaceAll('云端','本机服务').replace('登录同一账号即可跨设备查看','与线上账号数据隔离'));
      }else res.end(Buffer.from(await response.arrayBuffer()));
    }catch{res.writeHead(500).end()}
  });
  server.on('close',env.close);
  return server;
}

if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const port=Number(process.env.PORT||3000);
  const server=developmentServer(resolve('.diary-data'));
  server.listen(port,'127.0.0.1',()=>console.log('小芽时光本地开发环境 http://127.0.0.1:'+server.address().port));
}
