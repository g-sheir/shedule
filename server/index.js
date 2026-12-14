// Authenticated Worker. The hosting gateway verifies identity before forwarding.
const NO_CACHE = {
  'Cache-Control':'private, no-store, max-age=0',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin'
};
const keyPattern = /^[A-Za-z0-9-]{1,64}$/;
const categories = ['成长瞬间','第一次','童言童语','身高体重','亲子时光','小小作品'];
const MAX_SIZE = 20*1024*1024;
const uuid = () => crypto.randomUUID();
const conflict = '其他设备已更改这条数据，请刷新后再编辑。';
class Problem extends Error {
  constructor(status,message) { super(message); this.status=status; }
}
function requireThat(ok,message='数据格式不正确',status=400) {
  if (!ok) throw new Problem(status,message);
}
const json = (data,status=200) => Response.json(data,{status,headers:NO_CACHE});
const text = (val,max,mandatory=false) => {
  requireThat(typeof val==='string' && val.length<=max && (!mandatory || val.trim()),'文字为空或过长');
  return val.trim();
};
function date(s,allowFuture=false) {
  requireThat(typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && s>='1900-01-01','日期无效');
  const stamp=Date.parse(s+'T00:00:00Z');
  requireThat(Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10)===s,'日期无效');
  requireThat(allowFuture || stamp<=Date.now()+14*3600000,'记录日期不能晚于今天');
  return s;
}
function metric(s,max) {
  if (!s) return '';
  requireThat(typeof s==='string' && /^\d{1,3}(\.\d)?$/.test(s) && +s>0 && +s<=max,'身高或体重超出范围');
  return s;
}
function validate(data) {
  const {type,photos=[]}=data;
  requireThat(['growth','plan','outing'].includes(type),'记录类型无效');
  requireThat(Array.isArray(photos) && photos.length<=(type==='plan'?0:6),'照片数量超出限制');
  const tag=type==='growth'?data.tag:'';
  requireThat(type!=='growth'||categories.includes(tag),'请选择有效分类');
  const height=tag==='身高体重'?metric(data.height,260):'';
  const weight=tag==='身高体重'?metric(data.weight,300):'';
  requireThat(tag!=='身高体重'||height||weight,'请填写身高或体重');
  requireThat(type!=='plan'||typeof data.done==='boolean','计划状态无效');
  return [type,date(data.date,type==='plan'),text(data.title,60,true),text(data.body??'',4000),tag,
    type==='outing'?text(data.place,60,true):'',height,weight,Number(type==='plan'&&data.done)];
}
function entry(row) {
  return {id:row.id,type:row.type,date:row.entry_date,title:row.title,body:row.content,tag:row.category,
    place:row.place,height:row.height,weight:row.weight,done:!!row.done,photos:JSON.parse(row.photos),rev:row.revision};
}
const bookFields='id,title,author,note,revision AS rev,story';
function asBook(row){
  return {...row,story:row.story?JSON.parse(row.story):null};
}
const readingFields='id,book_id AS bookId,day AS date,clock AS time,note,done,revision AS rev';
function reading(row){return {...row,done:Boolean(row.done)}}
function checkId(value){
  requireThat(typeof value==='string'&&keyPattern.test(value),'无效的记录编号');
  return value;
}
function sessionFields(data){
  requireThat(data && typeof data==='object' && typeof data.time==='string'
    && /^([01]\d|2[0-3]):[0-5]\d$/.test(data.time),'请选择讲读时间');
  requireThat(typeof data.done==='boolean','请选择共读状态');
  return {bookId:checkId(data.bookId),date:date(data.date,true),time:data.time,
    note:text(data.note??'',1000),done:Number(data.done)};
}
async function book(env,owner,id,data){
  if(data.generate){
    requireThat(!data.rev,'生成绘本时请使用新的书目。');
    data=generateBook(data.generate);
  }
  const story=data.story?JSON.stringify(cleanStory(data.story)):null;
  const fields=[text(data.title,80,true),text(data.author??'',60),text(data.note??'',1000),story,uuid(),owner,id];
  const result=data.rev
    ?await env.DB.prepare('UPDATE books SET title=?,author=?,note=?,story=COALESCE(?,story),revision=? WHERE owner=? AND id=? AND revision=? RETURNING '+bookFields).bind(...fields,data.rev).first()
    :await env.DB.prepare('INSERT INTO books (title,author,note,story,revision,owner,id,created_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING '+bookFields).bind(...fields,Date.now()).first();
  requireThat(result,conflict,409);
  return json(asBook(result),data.rev?200:201);
}
async function schedule(env,owner,data){
  requireThat(Array.isArray(data.sessions)&&data.sessions.length>0&&data.sessions.length<=31,'一次可安排 1 至 31 次共读');
  const rows=data.sessions.map(item=>({...sessionFields(item),id:checkId(item.id),rev:uuid()}));
  // Validate ownership for every row in the same statement. An unknown book
  // must not leave a partial week of tasks. Replaying a schedule skips duplicates.
  const inserted=await env.DB.prepare(`
    WITH slots AS (
      SELECT json_extract(value,'$.id') AS id,json_extract(value,'$.bookId') AS book,
        json_extract(value,'$.date') AS day,json_extract(value,'$.time') AS clock,
        json_extract(value,'$.note') AS note,json_extract(value,'$.done') AS done,
        json_extract(value,'$.rev') AS rev FROM json_each(?1)
    )
    INSERT INTO readings(owner,id,book_id,day,clock,note,done,revision)
    SELECT ?2,id,book,day,clock,note,done,rev FROM slots
    WHERE NOT EXISTS (
      SELECT 1 FROM slots s WHERE NOT EXISTS
        (SELECT 1 FROM books b WHERE b.owner=?2 AND b.id=s.book)
    ) ON CONFLICT DO NOTHING RETURNING `+readingFields).bind(JSON.stringify(rows),owner).all();
  if(!inserted.results.length){
    const missing=await env.DB.prepare(`SELECT 1 FROM json_each(?) j WHERE NOT EXISTS
      (SELECT 1 FROM books WHERE owner=? AND id=json_extract(j.value,'$.bookId')) LIMIT 1`)
      .bind(JSON.stringify(rows),owner).first();
    requireThat(!missing,'书架已变动，请刷新后重新选择绘本。',409);
  }
  return json({readings:inserted.results.map(reading),skipped:rows.length-inserted.results.length});
}
async function updateReading(env,owner,id,data){
  const r=sessionFields(data);
  requireThat(data.rev,conflict,409);
  const updated=await env.DB.prepare(`UPDATE readings SET day=?1,clock=?2,note=?3,done=?4,revision=?5
    WHERE owner=?6 AND id=?7 AND revision=?8 AND book_id=?9 AND NOT EXISTS
    (SELECT 1 FROM readings WHERE owner=?6 AND id<>?7 AND book_id=?9 AND day=?1 AND clock=?2)
    RETURNING `+readingFields).bind(r.date,r.time,r.note,r.done,uuid(),owner,id,data.rev,r.bookId).first();
  requireThat(updated,'该时间已有同一本书的安排，或记录已更新。请检查时间并刷新。',409);
  return json(reading(updated));
}
async function libraryApi(env,owner,kind,id,data,remove){
  if(!id && kind==='readings' && !remove)return schedule(env,owner,data);
  checkId(id);
  if(remove){
    requireThat(data.rev,conflict,409);
    const sql=kind==='books'?'DELETE FROM books WHERE owner=? AND id=? AND revision=?'
      :'DELETE FROM readings WHERE owner=? AND id=? AND revision=?';
    const result=await env.DB.prepare(sql).bind(owner,id,data.rev).run();
    requireThat(result.meta.changes===1,conflict,409);
    return json({deleted:id});
  }
  return kind==='books'?book(env,owner,id,data):updateReading(env,owner,id,data);
}

async function diary(env,owner) {
  const [profiles,entries,books,readings]=await env.DB.batch([
    env.DB.prepare('SELECT nickname AS name,birthday AS birth,revision AS rev FROM profiles WHERE owner=?').bind(owner),
    env.DB.prepare('SELECT * FROM entries WHERE owner=? ORDER BY entry_date DESC,created_at DESC,rowid DESC').bind(owner),
    env.DB.prepare('SELECT '+bookFields+' FROM books WHERE owner=? ORDER BY created_at DESC,rowid DESC').bind(owner),
    env.DB.prepare('SELECT '+readingFields+' FROM readings WHERE owner=? ORDER BY day,clock,rowid').bind(owner)
  ]);
  return json({child:profiles.results[0]??{name:'宝贝',birth:'',rev:null},items:entries.results.map(entry),books:books.results.map(asBook),readings:readings.results.map(reading)});
}
async function profile(env,owner,data) {
  const name=text(data.name,10,true),birth=data.birth?date(data.birth):'',rev=uuid();
  const result=data.rev
    ?await env.DB.prepare('UPDATE profiles SET nickname=?,birthday=?,revision=? WHERE owner=? AND revision=?').bind(name,birth,rev,owner,data.rev).run()
    :await env.DB.prepare('INSERT INTO profiles (nickname,birthday,revision,owner) VALUES (?,?,?,?) ON CONFLICT DO NOTHING').bind(name,birth,rev,owner).run();
  requireThat(result.meta.changes===1,conflict,409);
  return json({name,birth,rev});
}
const find=(env,owner,id)=>env.DB.prepare('SELECT * FROM entries WHERE owner=? AND id=?').bind(owner,id).first();
function decodePhoto(v) {
  requireThat(typeof v==='string'&&v.startsWith('data:image/jpeg;base64,'),'仅支持应用处理后的 JPEG 照片');
  requireThat(v.length<4*1024*1024,'单张照片不能超过 3 MB',413);
  let raw;
  try {raw=atob(v.slice(23))} catch {throw new Problem(400,'照片损坏')}
  requireThat(raw.length>16 && raw.startsWith('\xff\xd8\xff') && raw.endsWith('\xff\xd9'),'照片损坏');
  const bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}
async function objectKey(owner,url) {
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner)));
  return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')+url.slice(11);
}
async function clean(env,owner,photos) {
  const keys=await Promise.all(photos.filter(v=>typeof v==='string').map(url=>objectKey(owner,url)));
  if(keys.length)await env.BUCKET.delete(keys);
}
async function photo(env,owner,id,path) {
  const row=await find(env,owner,id);
  requireThat(row && JSON.parse(row.photos).includes(path),'照片不存在',404);
  const object=await env.BUCKET.get(await objectKey(owner,path));
  requireThat(object,'照片不存在',404);
  return new Response(object.body,{headers:{...NO_CACHE,'Content-Type':'image/jpeg','Content-Security-Policy':"default-src 'none'"}});
}
async function mutate(env,owner,id,data,remove) {
  const row=await find(env,owner,id), old=row?entry(row):null;
  requireThat((old?.rev??null)===(data.rev??null) && (!remove || old),conflict,409);
  const prior=old?.photos??[];
  if(remove) {
    const r=await env.DB.prepare('DELETE FROM entries WHERE owner=? AND id=? AND revision=?').bind(owner,id,data.rev).run();
    requireThat(r.meta.changes===1,conflict,409);
    await clean(env,owner,prior);
    return json({deleted:id});
  }
  const fields=validate(data);
  requireThat(!row||row.type===data.type,'记录类别不能更改');
  const photos=[],added=[];
  try {
    for(const v of data.photos??[]) {
      if([0,1,2].includes(v)||prior.includes(v)){photos.push(v);continue;}
      const bytes=decodePhoto(v),path='/api/photos/'+id+'/'+uuid();
      await env.BUCKET.put(await objectKey(owner,path),bytes,{httpMetadata:{contentType:'image/jpeg'}});
      added.push(path);photos.push(path);
    }
  } catch(err) {await clean(env,owner,added);throw err}
  const rev=uuid(),values=[...fields,JSON.stringify(photos),rev,owner,id];
  // Compare the version in the same SQL statement that writes the change.
  const saved=row?
    await env.DB.prepare('UPDATE entries SET type=?,entry_date=?,title=?,content=?,category=?,place=?,height=?,weight=?,done=?,photos=?,revision=? WHERE owner=? AND id=? AND revision=? RETURNING *').bind(...values,data.rev).first():
    await env.DB.prepare('INSERT INTO entries (type,entry_date,title,content,category,place,height,weight,done,photos,revision,owner,id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING *').bind(...values,Date.now()).first();
  if(!saved){await clean(env,owner,added);throw new Problem(409,conflict)}
  await clean(env,owner,prior.filter(v=>!photos.includes(v)));
  return json(entry(saved),row?200:201);
}
async function api(request,env,url) {
  const owner=request.headers.get('oai-authenticated-user-id');
  requireThat(owner,'登录已过期，请重新登录。',401);
  const path=url.pathname,method=request.method;
  if(method==='GET') {
    if(path==='/api/diary')return diary(env,owner);
    const match=path.match(/^\/api\/photos\/([\w-]{1,64})\/([a-f0-9-]{36})$/);
    if(match)return photo(env,owner,match[1],path);
    throw new Problem(404,'请求地址不存在');
  }
  requireThat(['PUT','DELETE'].includes(method),'请求方法无效',405);
  const origin=request.headers.get('Origin');
  requireThat((!origin||origin===url.origin) && request.headers.get('X-Bud-Request')==='1','请从手记页面操作',403);
  requireThat(request.headers.get('Content-Type')?.split(';')[0]==='application/json','需要 JSON 数据',415);
  requireThat(Number(request.headers.get('content-length'))<=MAX_SIZE,'照片总大小超出限制，请减少张数',413);
  const raw=await request.text();
  requireThat(raw.length<=MAX_SIZE,'照片总大小超出限制',413);
  let data;
  try{data=JSON.parse(raw)}catch{throw new Problem(400,'数据读取失败')}
  requireThat(data&&typeof data==='object'&&!Array.isArray(data)&&
    (data.rev==null||typeof data.rev==='string'&&keyPattern.test(data.rev)));
  if(path==='/api/profile'&&method==='PUT')return profile(env,owner,data);
  const library=path.match(/^\/api\/(books|readings)(?:\/([A-Za-z0-9-]{1,64}))?$/);
  if(library)return libraryApi(env,owner,library[1],library[2],data,method==='DELETE');
  const id=path.slice('/api/entries/'.length);
  requireThat(path.startsWith('/api/entries/')&&keyPattern.test(id),'请求地址不存在',404);
  return mutate(env,owner,id,data,method==='DELETE');
}
function decodeBytes(value){
  const raw=atob(value),out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
export default {
  async fetch(request,env) {
    try{
      const url=new URL(request.url);
      if(url.pathname.startsWith('/api/'))return await api(request,env,url);
      const asset=assets[url.pathname==='/'?'/index.html':url.pathname];
      if(!asset||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404});
      const [type,value]=asset;
      const content=['image/png','image/webp'].includes(type)?Uint8Array.fromBase64 ? Uint8Array.fromBase64(value) : decodeBytes(value):value;
      return new Response(request.method==='HEAD'?null:content,{headers:{...NO_CACHE,'Content-Type':type,
        'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'"}});
    } catch(e) {
      return e instanceof Problem?json({error:e.message},e.status):json({error:'服务暂时不可用，请刷新核对后再试。'},500);
    }
  }
};
