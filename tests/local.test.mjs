import {family} from './session.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {join} from 'node:path';
import {developmentServer} from '../server/local.mjs';

test('HTTP server persists the profile, entries and image bytes after restart',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'bud-test-'));
  let app,origin;
  async function start(){
    app=developmentServer(folder);
    app.listen(0,'127.0.0.1');
    await once(app,'listening');
    origin='http://127.0.0.1:'+app.address().port;
  }
  async function stop(){
    if(app?.listening)await new Promise(resolve=>app.close(resolve));
  }
  t.after(async()=>{await stop();await rm(folder,{recursive:true,force:true})});
  let cookie='';
  const read=url=>fetch(origin+url,{headers:{cookie}});
  const send=(url,body,method='PUT')=>fetch(origin+url,{method,
    headers:{cookie,'Content-Type':'application/json','X-Bud-Request':'1',Origin:origin},
    body:JSON.stringify(body)});
  await start();
  const health=await read('/healthz');
  assert.equal(health.status,200);
  assert.equal(health.headers.get('cache-control'),'no-store');
  assert.deepEqual(await health.json(),{status:'ok'});
  assert.equal((await fetch(origin+'/healthz',{headers:{Origin:'https://external.example'}})).status,403);
  for(const asset of ['/','/spring.png','/bud.svg','/friends.webp','/duckling.webp','/landscapes.webp','/routines.webp']){
    const res=await fetch(origin+asset)
    assert.equal(res.status,200)
    const bytes=Buffer.from(await res.arrayBuffer())
    assert.ok(bytes.length>100)
    if(asset.endsWith('.webp'))assert.equal(bytes.toString('ascii',0,4),'RIFF')
  }
  assert.equal((await read('/api/diary')).status,401);
  const registered=await send('/api/auth/register',family(),'POST');
  assert.equal(registered.status,200);
  cookie=registered.headers.get('set-cookie').split(';')[0];
  const bytes=Buffer.from('ffd8ffe000104a46494600010101006000600000ffd9','hex');
  const photo='data:image/jpeg;base64,'+bytes.toString('base64');
  const path='/api/entries/test';
  assert.equal((await send('/api/profile',{name:'测试',birth:''})).status,200);
  const saved=await send(path,{type:'outing',title:'春游',date:'2023-04-01',place:'湖边',photos:[photo]});
  assert.equal(saved.status,201);
  const entry=await saved.json();
  await stop();
  await start();
  const data=await (await read('/api/diary')).json();
  assert.equal(data.child.name,'测试');
  assert.deepEqual(data.items,[entry]);
  assert.deepEqual(Buffer.from(await (await read(entry.photos[0])).arrayBuffer()),bytes);
  assert.equal((await fetch(origin+'/api/diary',{headers:{Origin:'https://external.example'}})).status,403);
  assert.equal((await send(path,{rev:entry.rev},'DELETE')).status,200);
  assert.deepEqual(await readdir(join(folder,'photos')),[]);
});
