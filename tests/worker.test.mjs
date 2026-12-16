import {gatewayCookies} from './session.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker from '../server/index.js';
import {request} from '../src/lib/cloud.js';

function setup(){
 const db=new DatabaseSync(':memory:');
 for(const file of readdirSync('drizzle').sort())db.exec(readFileSync('drizzle/'+file,'utf8'));
 const objects=new Map();
 const env={
  DB:{
   prepare(sql){
    const q=db.prepare(sql);
    return {bind(...args){return {
     raw:async()=>q.all(...args).map(Object.values),
     first:async()=>q.get(...args)??null,
     run:async()=>({meta:q.run(...args)}),
     all:()=>({results:q.all(...args)})
    }}}
   },
   batch:async statements=>Promise.all(statements.map(s=>s.all()))
  },
  BUCKET:{
   put:async(key,body)=>objects.set(key,{body}),
   get:async key=>objects.get(key),
   delete:async keys=>keys.forEach(k=>objects.delete(k))
  }
 };
 const cookie=gatewayCookies(env);
 const api=async(path,user='a',method='GET',data,origin='https://example.org')=>{
  const headers={cookie:await cookie(user),'Content-Type':'application/json','X-Bud-Request':'1',Origin:origin};
  if(user)headers['oai-authenticated-user-id']=user;
  return worker.fetch(new Request('https://example.org'+path,{method,headers,body:JSON.stringify(data)}),env);
 };
 return {api,objects};
}
const sample={type:'growth',title:'学会游泳',body:'今天',tag:'第一次',date:'2024-01-06',photos:[]};
const path='/api/entries/event-1';
const jpeg='data:image/jpeg;base64,'+Buffer.from('ffd8ffe000104a46494600010101006000600000ffd9','hex').toString('base64');

test('API rejects unsigned and cross-origin writes',async()=>{
 const {api}=setup();
 assert.equal((await api('/api/diary','')).status,401);
 assert.equal((await api(path,'a','PUT',sample,'https://bad.example')).status,403);
 assert.equal((await api('/api/diary','a','POST',{})).status,405);
});
test('same profile across devices, isolated across users, old revisions are rejected',async()=>{
 const {api}=setup();
 const profile={name:'豆豆',birth:'2022-03-08'};
 const created=await (await api('/api/profile','a','PUT',profile)).json();
 assert.ok(created.rev);
 const diary=await api('/api/diary');
 assert.match(diary.headers.get('cache-control'),/no-store/);
 assert.deepEqual((await diary.json()).child,created);
 assert.equal((await (await api('/api/diary','b')).json()).child.rev,null);
 assert.equal((await api('/api/profile','a','PUT',profile)).status,409);
 assert.equal((await api('/api/profile','a','PUT',{...created,name:'豆宝'})).status,200);
 assert.equal((await api('/api/profile','a','PUT',created)).status,409);
});
test('photos are private and removed after edit or deletion',async()=>{
 const {api,objects}=setup();
 const res=await api(path,'a','PUT',{...sample,photos:[jpeg,jpeg]});
 assert.equal(res.status,201);
 const entry=await res.json();assert.equal(objects.size,2);
 const [p,q]=entry.photos;
 assert.equal((await api(p,'b')).status,404);
 assert.equal((await api(p,'')).status,401);
 assert.equal((await api(path,'b','DELETE',{rev:entry.rev})).status,409);
 assert.equal((await api(path,'b','PUT',{...sample,photos:[p]})).status,400);
 const img=await api(p);
 assert.equal(img.headers.get('content-type'),'image/jpeg');
 assert.match(img.headers.get('cache-control'),/no-store/);
 assert.equal(Buffer.from(await img.arrayBuffer()).toString('base64'),jpeg.split(',')[1]);
 const edited=await (await api(path,'a','PUT',{...entry,photos:[q]})).json();
 assert.equal(objects.size,1);assert.equal((await api(p)).status,404);
 assert.equal((await api(q)).status,200);
 assert.equal((await api(path,'a','DELETE',{rev:entry.rev})).status,409);
 assert.equal((await api(path,'a','DELETE',{rev:edited.rev})).status,200);
 assert.equal(objects.size,0);assert.equal((await api(q)).status,404);
});
test('plan completion, edits, two-user data separation and outing history',async()=>{
 const {api}=setup();
 const plan={...sample,type:'plan',done:false};
 const created=await (await api(path,'a','PUT',plan)).json();
 const outing={...sample,type:'outing',place:'公园'};
 assert.equal((await api(path,'b','PUT',outing)).status,201);
 assert.equal((await api('/api/entries/weekend','a','PUT',outing)).status,201);
 assert.equal((await api(path,'a','PUT',{...created,done:true})).status,200);
 assert.equal((await api(path,'a','PUT',{...created,title:'覆盖'})).status,409);
 const a=await (await api('/api/diary')).json();
 assert.equal(a.items.length,2);
 assert.ok(a.items.find(x=>x.type==='plan').done);
 assert.equal(a.items.find(x=>x.type==='outing').place,'公园');
 assert.equal((await (await api('/api/diary','b')).json()).items.length,1);
});
test('invalid input and partial uploads leave no diary data',async()=>{
 const {api,objects}=setup();
 for(const patch of [{date:'2024-02-31'},{title:''},{type:'outing',place:''},{tag:'身高体重',weight:'800'},{photos:[jpeg,'abc']},{photos:Array(7).fill(jpeg)}]){
  assert.equal((await api(path,'a','PUT',{...sample,...patch})).status,400);
 }
 assert.equal(objects.size,0);assert.equal((await (await api('/api/diary')).json()).items.length,0);
});
test('browser client uses no-store requests and surfaces conflict errors',async t=>{
 const {api}=setup();
 t.mock.method(globalThis,'fetch',(path,options)=>{
  assert.equal(options.cache,'no-store');
  return api(path,'a',options.method,options.body&&JSON.parse(options.body));
 });
 const saved=await request('entries/test','PUT',sample);
 assert.deepEqual((await request('diary')).items,[saved]);
 await assert.rejects(request('entries/test','PUT',sample),/刷新/);
 await request('entries/test','DELETE',{rev:saved.rev});
 assert.equal((await request('diary')).items.length,0);
});

test('book rotation is atomic, scoped by owner and safe to retry',async()=>{
  const {api}=setup();
  const put=async(path,data,user='a')=>api('/api/'+path,user,'PUT',data);
  const diary=async(user='a')=>(await api('/api/diary',user)).json();
  const book=await (await put('books/sun',{title:'小太阳',author:'小月亮'})).json();
  const other=await (await put('books/sun',{title:'另一个家庭'},'b')).json();
  const slot={id:'one',bookId:'sun',date:'2026-12-14',time:'20:00',done:false};
  const sessions=[slot,{...slot,id:'two',bookId:'moon',date:'2026-12-15'}];
  assert.equal((await put('readings',{sessions})).status,409);
  assert.equal((await diary()).readings.length,0);
  assert.equal((await put('books/moon',{title:'弯月亮'})).status,201);
  assert.equal((await put('readings',{sessions},'b')).status,409);
  assert.equal((await put('readings',{sessions:[{...slot,time:'25:00'}]})).status,400);
  assert.equal((await put('readings',{sessions:Array(32).fill(slot)})).status,400);
  const batch=await (await put('readings',{sessions})).json();
  assert.equal(batch.readings.length,2);
  assert.equal((await (await put('readings',{sessions})).json()).skipped,2);
  assert.equal((await (await put('readings',{sessions:[{...slot,id:'extra'}]})).json()).skipped,1);
  const task=batch.readings.find(x=>x.id==='one');
  assert.equal((await put('readings/one',{...task,done:true},'b')).status,409);
  assert.equal((await put('readings/one',{...task,done:true,note:'喜欢结尾'})).status,200);
  assert.equal((await put('readings/one',task)).status,409);
  assert.equal((await diary()).readings[0].note,'喜欢结尾');
  assert.equal((await diary('b')).readings.length,0);
  assert.equal((await put('books/sun',{...other,title:'改名'})).status,409);
  const revised=await (await put('books/sun',{...book,title:'太阳'})).json();
  assert.equal(revised.title,'太阳');
  assert.equal((await api('/api/books/sun','a','DELETE',book)).status,409);
  assert.equal((await api('/api/books/sun','a','DELETE',revised)).status,200);
  assert.equal((await diary()).readings.length,1);
  assert.equal((await diary('b')).books.length,1);
  assert.equal((await api('/api/readings/two','a','DELETE',(await diary()).readings[0])).status,200);
  assert.equal((await diary()).readings.length,0);
});

test('meal and brushing books keep their scenes and props across creation modes',async()=>{
  const {api}=setup();
  const create=async(id,generate)=>{
    const response=await api('/api/books/'+id,'a','PUT',{generate});
    assert.equal(response.status,201);
    return (await response.json()).story;
  };
  for(const [theme,scene,prop,keyword] of [['meal',12,8,'吃饭'],['brush',14,9,'刷牙']]){
    for(const hero of [0,1,2,3]){
      const id=theme+hero;
      const story=await create(id,{mode:'compose',theme,hero,age:'middle',name:'朵朵'});
      assert.equal(story.pages.length,6);
      assert.ok(story.pages[0].copy.includes(keyword));
      assert.ok(story.pages[0].copy.includes('朵朵'));
      assert.equal(story.pages[0].scene,scene);
      assert.equal(story.pages[0].prop,prop);
      assert.ok(story.pages.some(p=>p.scene===scene+1));
      assert.deepEqual((await (await api('/api/books/'+id)).json()).story,story);
    }
  }
  const own=await create('routine',{mode:'custom',hero:3,title:'今天',source:'吃饭啦。\n米饭山真高！\n到洗漱间刷牙。\n牙刷小火车来了。'});
  assert.deepEqual(own.pages.map(p=>[p.scene,p.prop]),[[12,8],[13,8],[14,9],[15,9]]);
});

test('picture books generate per age group and retain their pages after metadata edits and transfer',async()=>{
  const {api}=setup();
  const put=async(key,data,user='a')=>api('/api/books/'+key,user,'PUT',data);
  const generate={mode:'compose',theme:'friends',age:'little',hero:0,name:'小叶',message:'宝贝晚安'};
  for(const theme of ['sleep','courage','share','feelings','friends','nature','meal','brush']){
    const young=await (await put(theme,{generate:{...generate,theme}})).json();
    const older=await (await put(theme+'2',{generate:{...generate,theme,age:'older'}})).json();
    assert.equal(young.story.pages.length,7);
    assert.equal(young.story.pages.at(-1).copy,'宝贝晚安');
    assert.match(young.story.pages[0].copy,/小叶/);
    assert.ok(older.story.pages[0].copy.length>young.story.pages[0].copy.length);
    assert.ok(new Set(young.story.pages.map(p=>p.scene)).size>=3);
    assert.ok(older.story.question);
  }
  const duck=await (await put('duck',{generate:{...generate,hero:3,name:''}})).json();
  assert.match(duck.story.pages[0].copy,/小鸭子嘎嘎/);
  assert.notEqual(duck.story.friend,duck.story.hero);
  const own=await (await put('own',{generate:{mode:'custom',title:'一封信',hero:3,source:'在森林里。\n两位朋友一起去看大海！\n晚安。'}})).json();
  assert.equal(own.story.hero,3);
  assert.deepEqual(own.story.pages.map(p=>p.scene),[1,5,11]);
  assert.equal(own.story.pages[1].copy,'两位朋友一起去看大海！');
  const renamed=await (await put('own',{title:'新书名',rev:own.rev})).json();
  assert.deepEqual(own.story,renamed.story);
  assert.equal((await put('own',own)).status,409);
  assert.deepEqual((await (await api('/api/diary','b')).json()).books,[]);
  const backup=await (await api('/api/diary')).json();
  const saved=backup.books.find(b=>b.id==='own');
  assert.deepEqual(saved.story,own.story);
  const copy=await (await put('import',{...saved,rev:null},'b')).json();
  assert.deepEqual(copy.story,own.story);
  saved.story.pages[0].scene=16;
  assert.equal((await put('own',saved)).status,400);
  assert.equal((await put('bad',{generate:{...generate,hero:'1'}})).status,400);
  assert.equal((await put('bad',{generate:{...generate,hero:4}})).status,400);
  assert.equal((await put('long',{generate:{mode:'custom',title:'长故事',hero:1,source:'字\n'.repeat(25)}})).status,400);
  const overview=await (await api('/api/overview')).json()
  const summary=overview.books.find(b=>b.id==='own')
  assert.equal(summary.pageCount,3)
  assert.equal(summary.story.pages.length,1)
  assert.deepEqual(await (await api('/api/books/own')).json(),renamed)
  assert.equal((await api('/api/books/own','b')).status,404)
});
