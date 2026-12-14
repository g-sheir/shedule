import {makeLibrary,validLibrary} from '../client/library.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('UI waits for server writes, restores photos, filters imports and refuses offline writes',async()=>{
 const elements={},events={};
 function node(name){return elements[name]??={
   textContent:'',innerHTML:'',addEventListener(k,f){events[name+k]=f},
   showModal(){this.open=true},setAttribute(){},close(){this.open=false},scrollIntoView(){},querySelectorAll(){return []}
 }}
 const server={child:{name:'宝贝',birth:'',rev:null},items:[]};
 let fail=false;
 const request=async(path,method='GET',data)=>{
  if(fail)throw Error('网络中断');
  if(method==='GET')return structuredClone(server);
  if(path==='profile')return server.child={...data,rev:'1'};
  if(method==='DELETE'){server.items=server.items.filter(x=>path!=='entries/'+x.id);return {deleted:path.split('/')[1]}}
  const result={...data,rev:crypto.randomUUID()};
  server.items=[result,...server.items.filter(x=>x.id!==result.id)];
  return result;
 };
 const ctx=vm.createContext({
  makeLibrary,validLibrary,document:{querySelector:node,addEventListener(k,f){events[k]=f}},request,
  window:{scrollTo(){},addEventListener(){}},setInterval(){},setTimeout(){},clearTimeout(){},
  crypto,FormData:function(){return Object.entries(ctx.fields)}
 });
 const src=readFileSync('client/app.js','utf8').replace(/^import .*?;\n/gm,'');
 const run=s=>vm.runInContext(s,ctx);
 await run(src);
 const click=dataset=>events.click({target:{closest:()=>({dataset})}});
 const submit=async data=>{ctx.fields=data;node('form').onsubmit({preventDefault(){},target:node('form')});await new Promise(resolve=>setImmediate(resolve))};
 assert.match(node('main').innerHTML,/设置资料与迁移/);
 await click({act:'settings'});await submit({name:'小叶',birth:'2021-04-06'});
 assert.match(node('main').innerHTML,/小叶的成长日记/);
 await click({act:'new',kind:'growth'});await submit({title:'坐稳',body:'今天',tag:'第一次',date:'2024-03-02'});
 await click({act:'new',kind:'outing'});await submit({title:'春游',place:'海边',body:'捡贝壳',date:'2024-03-03'});
 await click({act:'new',kind:'plan'});await submit({title:'读书',date:run('today()'),body:''});
 assert.equal(server.items.length,3);
 await click({check:server.items[0].id});assert.ok(server.items[0].done);
 assert.match(node('main').innerHTML,/100%/);
 await click({go:'outing'});assert.match(node('main').innerHTML,/捡贝壳/);
 await click({go:'home'});
 run("prepareImport({child:{name:'旧资料'},items:[...state.items,{...state.items[1],id:'old',photos:[1]},{...state.items[2],id:'example',demo:true}]})");
 assert.equal(run('pending.items.length'),1);
 await click({act:'restore'});assert.equal(server.items.length,4);assert.equal(server.items[0].photos[0],1);
 assert.equal(server.child.name,'小叶');
 await click({act:'new',kind:'growth'});fail=true;
 await submit({title:'网络失败',body:'测试',tag:'第一次',date:'2024-01-01'});
 assert.ok(node('dialog').open);assert.equal(server.items.length,4);
 assert.match(node('.error').textContent,/网络中断/);
});
