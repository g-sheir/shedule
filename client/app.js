import {makeLibrary,validLibrary} from './library.js';
import {request,readLegacy,downloadBackup} from './cloud.js';
'use strict';
const $=s=>document.querySelector(s), main=$('main'), sheet=$('dialog');
const paths={
books:'<rect x="2" y="4" width="5" height="16" rx="1"/><rect x="7" y="3" width="5" height="17" rx="1"/><path d="m13 6 4-1 5 14-4 1zM3 8h3m2 7h3"/>',
home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
book:'<path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15"/>',
plan:'<rect x="4" y="5" width="16" height="17" rx="3"/><rect x="8" y="2" width="8" height="5" rx="2" fill="white"/><path d="m8 14 3 3 5-6"/>',
pin:'<path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
down:'<path d="m6 9 6 6 6-6"/>',plus:'<path d="M4 12h16M12 4v16"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15h.1m4 0h.1m4 0h.1"/>',
check:'<path d="m5 12 4 4L19 6"/>',
leaf:'<path d="M12 21v-5C5 16 3 13 3 8c7 0 9 4 9 8m0-2c0-7 3-10 9-11 0 7-3 10-9 11"/>',
heart:'<path d="M12 20C9 18 0 12 3 6q4-6 9 2Q18 0 21 6c2 5-6 13-9 14Z" stroke-width="2.3"/>',
camera:'<path d="M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/>',
edit:'<path d="m4 16 13-13 4 4-13 13-5 1Z M15 5l4 4"/>',
download:'<path d="M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5"/>',
upload:'<path d="M4 16v5h16v-5M12 3v13m-5-8 5-5 5 5"/>',
trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 5v6m4-6v6"/>',
prev:'<path d="m15 6-6 6 6 6"/>',next:'<path d="m9 6 6 6-6 6"/>',
map:'<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15m8-12v15"/>'
};
function icon(s){return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[s]}</svg>`}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0'), fmt=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'), today=()=>fmt(new Date()), dt=s=>new Date(s+'T12:00:00'), shift=(s,n)=>{let d=dt(s);d.setDate(d.getDate()+n);return fmt(d)},week=s=>shift(s,-((dt(s).getDay()+6)%7)),dayName=s=>'周'+'日一二三四五六'[dt(s).getDay()],md=s=>+s.slice(5,7)+'月'+ +s.slice(8)+'日',long=s=>s.slice(0,4)+'年'+md(s), id=()=>crypto.randomUUID();
function age(s){
 let b=dt(s),d=dt(today()),m=(d.getFullYear()-b.getFullYear())*12+d.getMonth()-b.getMonth()-(d.getDate()<Math.min(b.getDate(),new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
 let days=Math.round((d-b)/86400000);
 return (m>0?((m>=12?Math.floor(m/12)+'岁':'')+(m%12?m%12+'个月':'')):(days?days+'天':'出生第一天'))+'　·　已陪伴 <b>'+days.toLocaleString('zh-CN')+'</b> 天'
}
const shortNames={home:'首页',growth:'成长',plan:'计划',library:'绘本',outing:'周末'};
const types={growth:'成长记录',plan:'家庭计划',outing:'周末打卡'},pages={home:'家庭首页',growth:types.growth,plan:types.plan,library:'绘本馆',outing:types.outing},icons={library:'books',home:'home',growth:'book',plan:'plan',outing:'pin'},tags=['成长瞬间','第一次','童言童语','身高体重','亲子时光','小小作品'];
let state,page='home',filter='all',query='',category='',start=week(today()),toastTimer,draft,pending,busy=false;
const library=makeLibrary({getState:()=>state,icon,esc,field,actions,modal,confirmUI,save,error,today,shift,week,id,render});
let lastDay=today(),loading=0,network='正在读取云端数据…';
function status(msg){
 network=msg;
 if($('#status'))$('#status').textContent=msg;
}
async function init(silent=false){
 if(busy||sheet.open)return;
 const ticket=++loading;
 if(!state)main.innerHTML='<div class="panel empty">正在读取云端记录…</div>';
 try{
  const current=await request('diary');
  if(ticket!==loading||busy||sheet.open)return;
  current.books??=[];current.readings??=[];
  const changed=lastDay!==today()||JSON.stringify(current)!==JSON.stringify(state);
  if(lastDay!==today() && start===week(lastDay))start=week(today());
  lastDay=today();
  state=current;
  if(page==='home')start=week(today());
  status('云端已同步');
  if(!silent||changed)render();
 }catch(e){
  if(ticket!==loading)return;
  if(!state)main.innerHTML='<div class="panel empty">'+esc(e.message)+'<button class="soft" data-act="retry">重新连接</button></div>';
  else {status('连接中断，显示上次读取的记录');if(!silent)toast(e.message)}
 }
}
function waitForServer(active){
 busy=active;
 if(active)loading++;
 sheet.querySelectorAll('button,input,textarea,select').forEach(el=>{el.disabled=active});
 if(sheet.open && $('.error'))$('.error').textContent=active?'正在处理，请稍候…':'';
}
async function save(path,data,message,after,method='PUT'){
 if(busy)return;
 waitForServer(true);
 status('正在同步…');
 try{
  const result=await request(path,method,data);
  if(path==='profile')state.child=result;
  else if(path==='readings')state.readings.push(...result.readings);
  else if(path.startsWith('books/')||path.startsWith('readings/')){
    const key=path.split('/')[0],collection=state[key];
    if(method==='DELETE'){
      state[key]=collection.filter(x=>x.id!==result.deleted);
      if(key==='books')state.readings=state.readings.filter(x=>x.bookId!==result.deleted);
    }else if(collection.some(x=>x.id===result.id))state[key]=collection.map(x=>x.id===result.id?result:x);
    else collection.unshift(result);
  }
  else if(method==='DELETE')state.items=state.items.filter(x=>x.id!==result.deleted);
  else if(state.items.some(x=>x.id===result.id))state.items=state.items.map(x=>x.id===result.id?result:x);
  else state.items.unshift(result);
  pending=null;
  if(sheet.open)sheet.close();
  status('云端已同步');
  after?.();render();if(!sheet.open)toast(typeof message==='function'?message(result):message);
 }catch(e){
  waitForServer(false);
  status('同步未确认，请刷新核对');
  error(e.message);
  if(!sheet.open)await init(true);
  return;
 }
 waitForServer(false);
 await init(true);
}
function toast(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;toastTimer=setTimeout(()=>$('#toast').textContent='',2600)}
function error(msg){if(sheet.open){$('.error').textContent=msg;$('.error').scrollIntoView({block:'nearest'})}else toast(msg)}
function nav(p){if(p==='library')library.reset();page=p;filter='all';query=category='';start=week(today());render();window.scrollTo(0,0)}
const sorted=()=>state.items.filter(x=>x.type!=='plan').sort((a,b)=>b.date.localeCompare(a.date));
const plans=()=>[...state.items,...library.tasks()].filter(x=>x.type==='plan'&&x.date>=start&&x.date<=shift(start,6)).sort((a,b)=>(a.date+(a.time??'')).localeCompare(b.date+(b.time??'')));
const get=i=>state.items.find(x=>x.id===i);
function tag(x){return `<span class="tag">${icon(x.type==='growth'?'leaf':'pin')}${x.type==='growth'?esc(x.tag):'周末打卡'}</span>`}
function photo(v,cls='thumbnail',count=1){
 if(typeof v==='string'&&cls==='fullpic')return `<img class="fullpic" src="${esc(v)}" alt="记录照片">`;
 return `<span role="img" aria-label="记录照片" class="photo ${cls} ${typeof v==='number'?'sample s'+v:''}" ${typeof v==='string'?'style="background-image:url('+esc(v)+')"':''}>${count>1?'<b>'+count+' 张</b>':''}</span>`
}
const measure=x=>[x.height&&'身高 '+x.height+' cm',x.weight&&'体重 '+x.weight+' kg'].filter(Boolean).map(esc).join('　');
function list(arr){
 if(!arr.length && page==='home' && !state.items.length && !state.child.rev)return `<div class="empty welcome">${icon('leaf')}<b>从第一条成长记录开始</b><p class="note">设置孩子的昵称和生日，或从旧版迁移记录。</p><button class="soft" data-act="settings">设置资料与迁移</button></div>`;
 if(!arr.length)return `<div class="empty">${icon('book')}${query||category?'没有找到符合条件的记录':('还没有'+(types[page]||types[filter]||'记录'))}<button class="soft" data-act="new" data-kind="${page!=='home'?page:filter==='outing'?'outing':'growth'}">${icon('plus')}添加记录</button></div>`;
 let y=today().slice(0,4);
 return arr.map(x=>{
 let year=x.date.slice(0,4),label=year!==y?'<div class="yearMark">'+year+' 年</div>':'';y=year;
 return `${label}<article class="record ${x.type}"><time class="day" datetime="${x.date}"><b>${x.date.slice(-2)}</b>${+x.date.slice(5,7)}月</time><div class="rail"><span class="dot"></span></div>
 <button class="entry" data-open="${x.id}"><div class="entryText">${tag(x)}<h3>${esc(x.title)}</h3>${measure(x)?'<p>'+measure(x)+'</p>':''}${x.body?'<p>'+esc(x.body)+'</p>':''}${x.place?'<span class="meta">'+icon('pin')+esc(x.place)+'</span>':''}</div>${x.photos.length?photo(x.photos[0],'thumbnail',x.photos.length):''}</button></article>`
 }).join('')
}
const add=(type,text)=>`<button class="primary" data-act="new" data-kind="${type}">${icon('plus')}${text}</button>`;
function planContent(){
 let arr=plans(),cnt=arr.filter(x=>x.done).length,pct=arr.length?Math.round(cnt/arr.length*100):0;
 return `<div class="progressText"><span>已完成 <strong>${cnt}</strong> / ${arr.length} 项</span><strong>${pct}%</strong></div><div class="meter"><span style="width:${pct}%"></span></div>
 ${arr.map(x=>x.reading?library.task(x):`<div class="task ${x.done?'done':''}"><button class="check" role="checkbox" aria-checked="${!!x.done}" aria-label="${esc(x.title)}" data-check="${x.id}">${icon('check')}</button><button class="taskText" data-open="${x.id}"><span>${esc(x.title)}</span><time>${dayName(x.date)}${page==='plan'?' · '+md(x.date):''}</time></button></div>`).join('')||'<div class="empty">这周还没有安排</div>'}
 <button class="addPlan" data-act="new" data-kind="plan">${icon('plus')}添加计划</button>`
}
function home(){
 const t=today(),c=state.child,arr=sorted(),out=arr.filter(x=>x.type==='outing'),records=arr.filter(x=>filter==='all'||x.type===filter);
 return `<section class="hero"><div><span class="date">${icon('calendar')}${long(t)}　星期${dayName(t)[1]}</span>
 <h1>${esc(c.name.length>6?c.name.slice(0,6)+'…':c.name)}的成长日记${icon('heart')}</h1>
 <p>${c.birth?age(c.birth):'把一家人的小事，慢慢记下来。'}</p>${add('growth','记一笔')}</div></section>
 <div class="grid"><section class="panel"><div class="line feedHeader"><h2 class="heading">${icon('book')}最近记录</h2><div class="tabs">${['all','growth','outing'].map(k=>`<button data-filter="${k}" class="${filter===k?'on':''}">${types[k]||'全部'}</button>`).join('')}</div></div>
 ${list(records.slice(0,5))}${records.length>5?'<button class="soft wide" data-act="history">查看全部记录</button>':''}</section>
 <div class="side">${library.todayCard()}<section class="panel"><div class="line"><h2 class="heading orange">${icon('plan')}本周家庭计划</h2><button class="more" data-go="plan">查看全部</button></div>${planContent()}</section>
 <section class="panel"><div class="line"><h2 class="heading">${icon('map')}周末足迹</h2><button class="more" data-go="outing">查看全部</button></div><p class="sub">已打卡 ${out.length} 次，去过 ${new Set(out.map(x=>x.place)).size} 个地方</p>
 ${out.slice(0,2).map(x=>`<button class="footprint" data-open="${x.id}">${x.photos.length?photo(x.photos[0],'mini'):icon('pin')}<div><b>${esc(x.place)}</b><span class="meta">${long(x.date)}</span></div></button>`).join('')}<button class="addPlan" data-act="new" data-kind="outing">${icon('pin')}添加打卡</button></section></div></div>`
}
function results(){return list(sorted().filter(x=>(page==='history'||x.type===page)&&(!category||[x.tag,x.type,x.place].includes(category))&&[x.place,x.title,x.body,x.date,x.tag].join(' ').toLowerCase().includes(query.trim().toLowerCase())))}
function section(){
 const isPlan=page==='plan',arr=sorted().filter(x=>page==='history'||x.type===page),places=[...new Set(arr.map(x=>x.place))],opts=page==='growth'?tags:page==='history'?['growth','outing']:places;
 return `<div class="page"><div class="line"><div><h1>${types[page]||'全部记录'}</h1><p class="sub">${isPlan?'和家人一起，把计划变成回忆':page==='outing'?'打卡 '+arr.length+' 次 · '+places.length+' 个地点':'共 '+arr.length+' 条记录'}</p></div>${add(page==='history'?'growth':page,page==='outing'?'去打卡':isPlan?'新建计划':'记一笔')}</div>
 <section class="panel">${isPlan?`<div class="line"><div class="dateControl"><button class="icon" data-week="-7" aria-label="上一周">${icon('prev')}</button><b><span>${start.slice(0,4)}年</span><span>${md(start)} – ${md(shift(start,6))}</span></b><button class="icon" data-week="7" aria-label="下一周">${icon('next')}</button></div><button class="soft" data-week="0">本周</button></div>${planContent()}`:
 `<div class="line filters"><input type="search" autocomplete="off" enterkeyhint="search" id="query" aria-label="搜索记录" placeholder="搜索标题、内容或日期" value="${esc(query)}"><select id="category" aria-label="筛选"><option value="">全部${page==='outing'?'地点':'分类'}</option>${opts.map(k=>`<option value="${esc(k)}" ${category===k?'selected':''}>${esc(page==='history'?types[k]:k)}</option>`).join('')}</select></div><div id="results">${results()}</div>`}</section></div>`
}
function render(){
 $('nav').innerHTML=Object.entries(pages).map(([k,v])=>`<button data-go="${k}" aria-label="${v}" class="${page===k?'on':''}" ${page===k?'aria-current="page"':''}>${icon(icons[k])}<span class="navLong">${v}</span><span class="navShort">${shortNames[k]}</span></button>`).join('');
 $('#family').textContent=state.child.name+'的家';$('.family i').innerHTML=icon('down');
 main.innerHTML=(page==='home'?home():page==='library'?library.page():section())+`<div class="footer"><span id="status">${esc(network)}</span><button data-act="retry">刷新</button><button data-act="settings">家庭设置与迁移</button></div>`;
 if(page==='library')library.bind();
 if($('#query')){$('#query').oninput=e=>{query=e.target.value;$('#results').innerHTML=results()};$('#category').onchange=e=>{category=e.target.value;$('#results').innerHTML=results()}}
}
function modal(title,content,submit){
 sheet.innerHTML=`<div class="inner"><div class="line"><h2 id="dialogTitle">${title}</h2><button class="icon" aria-label="关闭" data-act="close">${icon('close')}</button></div>${submit?'<form autocomplete="off">':''}${content}<p role="alert" class="error"></p>${submit?'</form>':''}</div>`;
 sheet.setAttribute('aria-labelledby','dialogTitle');
 if(submit) $('form').onsubmit=e=>{e.preventDefault();submit(Object.fromEntries(new FormData(e.target)))};if(!sheet.open)sheet.showModal();sheet.scrollTop=0;fitSheet()
}
function actions(text,extra=''){return `<div class="actions">${extra}<button type="button" class="secondary" data-act="close">取消</button><button class="primary">${text}</button></div>`}
function field(label,key,val,opts=''){return `<label class="field"><span>${label}</span><input name="${key}" value="${esc(val)}" ${opts}></label>`}
function show(x){
 const isPlan=x.type==='plan';
 modal(types[x.type],`<div class="${x.type} itemInfo">${isPlan?`<span class="tag ${x.done?'':'warm'}">${x.done?'已完成':'待完成'}</span>`:tag(x)}<span class="meta">${long(x.date)}　${dayName(x.date)}</span></div>
 <h3>${esc(x.title)}</h3>${x.place?'<div class="meta">'+icon('pin')+esc(x.place)+'</div>':''}
 ${measure(x)?'<aside>'+measure(x)+'</aside>':''}<p class="bodyText">${esc(x.body)}</p>${x.photos.map(v=>photo(v,'fullpic')).join('')}
 <div class="actions"><button class="red" data-del="${x.id}">${icon('trash')}删除</button><button class="secondary" data-edit="${x.id}">${icon('edit')}编辑</button>${isPlan?`<button class="primary" data-check="${x.id}">${x.done?'取消完成':'标记完成'}</button>`:''}</div>`)
}
function edit(x){
 draft=x?{...x,photos:[...x.photos]}:{type:'growth',title:'',date:today(),photos:[],tag:tags[0]};
 if(draft.type==='plan'&&!draft.id&&page==='plan'&&start!==week(today()))draft.date=start;
 formUI()
}
function formUI(){
 let d=draft,isPlan=d.type==='plan',out=d.type==='outing',grow=d.type==='growth';
 let tagField=`<label class="field"><span>记录分类</span><select name="tag">${tags.map(t=>`<option ${t===d.tag?'selected':''}>${t}</option>`).join('')}</select></label>`;
 let dateField=field(isPlan?'计划日期':out?'出游日期':'记录日期','date',d.date,`type="date" required min="1900-01-01" max="${isPlan?'9999-12-31':today()}"`);
 modal(d.id?'编辑'+types[d.type]:'记一笔',`
 ${d.id?'':'<div class="tabs">'+Object.entries(types).map(([k,t])=>`<button type="button" data-type="${k}" class="${k===d.type?'on':''}">${t}</button>`).join('')+'</div>'}
 ${field(isPlan?'计划内容':out?'活动名称':'标题','title',d.title,`required maxlength="60" placeholder="${isPlan?'例如，全家一起做早餐':out?'例如，湖边野餐':'今天发生了什么？'}"`)}
 ${out?field('打卡地点','place',d.place,'required maxlength="60" placeholder="公园、博物馆或游乐场…"'):''}
 ${grow?'<div class="row">'+dateField+tagField+'</div>':dateField}
 ${grow?`<div id="measures" class="row" ${d.tag==='身高体重'?'':'hidden'}>${field('身高（cm）','height',d.height,'type="number" inputmode="decimal" step="0.1" min="1" max="260"')}${field('体重（kg）','weight',d.weight,'type="number" inputmode="decimal" step="0.1" min="0.1" max="300"')}</div>`:''}
 <label class="field"><span>${isPlan?'计划备注':'记录详情'}（选填）</span><textarea name="body" maxlength="4000" placeholder="${isPlan?'有什么需要提前准备的？':'写下值得记住的小细节…'}">${esc(d.body)}</textarea></label>
 ${isPlan?'':'<div class="field">照片（最多 6 张）<div class="uploads"></div><input type="file" id="photos" hidden accept="image/*" multiple><input type="file" id="camera" hidden accept="image/*" capture="environment"></div>'}
 ${actions(isPlan?'保存计划':out?'保存打卡':'保存记录')}`,f=>{
 if(!f.title.trim()||(out&&!f.place.trim()))return error('请填写完整内容，不能只输入空格。');
 if(grow&&f.tag==='身高体重'&&!f.height&&!f.weight)return error('请填写身高或体重。');
 const r={type:d.type,id:d.id||id(),rev:d.rev??null,title:f.title.trim(),date:f.date,body:f.body.trim(),photos:isPlan?[]:d.photos,place:out?f.place.trim():'',tag:grow?f.tag:'',height:f.tag==='身高体重'?f.height:'',weight:f.tag==='身高体重'?f.weight:'',done:isPlan&&!!d.done};
 save('entries/'+r.id,r,d.id?'修改已保存':isPlan?'已添加家庭计划':out?'打卡成功，已收进周末足迹':'已保存成长记录',()=>{
 category=query='';filter='all';if(isPlan){start=week(r.date);if(page!=='home'||start!==week(today()))page='plan'}else if(page!=='home'&&page!=='history')page=d.type;
 })
 });
 if(grow)$('[name=tag]').onchange=e=>{$('#measures').hidden=e.target.value!=='身高体重';$('#measures').querySelectorAll('input').forEach(input=>input.disabled=$('#measures').hidden)};
 if(!isPlan){uploads();$('#photos').onchange=$('#camera').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';if(files.length+d.photos.length>6)return error('每条记录最多可以添加 6 张照片。');
 $('.error').textContent='正在处理照片…';let form=$('form');form.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{for(let f of files){const p=await resize(f);if(form!==$('form'))return;d.photos.push(p)}$('.error').textContent=''}
 catch{if(form===$('form'))error('照片读取失败，请试试 JPG 或 PNG 文件。')}
 finally{if(form===$('form')){form.querySelectorAll('button').forEach(b=>b.disabled=false);uploads()}}
 }}
}
function uploads(){
 $('.uploads').innerHTML=draft.photos.map((v,i)=>`<div style="position:relative">${photo(v,'uploadPic')}<button type="button" class="icon" aria-label="移除第${i+1}张" data-remove="${i}">${icon('close')}</button></div>`).join('')+(draft.photos.length<6?'<button type="button" class="upload" aria-label="选择照片" data-act="upload">'+icon('plus')+'相册</button><button type="button" class="upload camera" data-act="camera">'+icon('camera')+'拍照</button>':'')
}
async function resize(file){
 const url=URL.createObjectURL(file),img=new Image();img.src=url;
 try{await img.decode();let scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.85)}
 finally{URL.revokeObjectURL(url)}
}
function settings(){
 const c=state.child;
 modal('家庭设置',`${field('孩子的昵称','name',c.name,'maxlength="10" required')}${field('出生日期（选填）','birth',c.birth,'type="date" min="1900-01-01" max="'+today()+'"')}
 <button class="primary wide" style="margin-top:18px">保存资料</button>
 <aside>记录和照片保存在私人云端，登录同一账号即可跨设备查看。照片会压缩，请自行保留原图。旧版迁移仅在你确认后上传。</aside>
 <button type="button" class="setting" data-act="legacy">${icon('upload')}迁移此浏览器中的旧版数据</button>
 <button type="button" class="setting" data-act="import">${icon('upload')}从 JSON 备份导入</button><input id="backup" type="file" accept=".json" hidden>
 <button type="button" class="setting" data-act="export">${icon('download')}下载记录与照片备份</button>`,f=>{
 if(!f.name.trim())return error('请填写孩子的昵称。');
 save('profile',{name:f.name.trim(),birth:f.birth,rev:c.rev},'家庭资料已保存')
 });
 $('#backup').onchange=async e=>{
 let file=e.target.files[0];if(!file)return;e.target.value='';
 try{prepareImport(JSON.parse(await file.text()))}
 catch{error('无法读取此备份，请选择从小芽时光导出的 JSON 文件。')}
 }
}
function valid(d){
 const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&fmt(dt(s))===s;
 return d?.version===1&&validLibrary(d)&&typeof d.child?.name==='string'&&d.child.name.length<=10&&(!d.child.birth||date(d.child.birth))&&Array.isArray(d.items)&&d.items.every(r=>r&&typeof r.id==='string'&&/^[a-zA-Z0-9-]+$/.test(r.id)&&Object.hasOwn(types,r.type)&&date(r.date)&&['title','body','place','tag'].every(k=>typeof r[k]==='string')&&Array.isArray(r.photos)&&r.photos.length<=6&&r.photos.every(v=>[0,1,2].includes(v)||typeof v==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(v)))&&new Set(d.items.map(r=>r.id)).size===d.items.length
}
function prepareImport(data){
 if(!data)return error('这台设备上没有旧版数据。如已导出备份，请选择从备份导入。');
 if(!valid({...data,version:data.version??1}))return error('无法读取，请使用小芽时光导出的备份。');
 const items=data.items.filter(x=>!x.demo&&!get(x.id));
 const child=(!data.child.demo&&!state.child.rev)?data.child:null;
 const books=(data.books||[]).filter(b=>!state.books.some(x=>x.id===b.id));
 const readings=(data.readings||[]).filter(r=>!state.readings.some(x=>x.id===r.id));
 if(!child&&!items.length&&!books.length&&!readings.length)return error('没有待导入的资料。示例和已有记录会自动跳过。');
 pending={items,child,books,readings};
 confirmUI('导入到私人云端','即将上传 '+items.length+' 条记录及关联照片、'+books.length+' 本绘本、'+readings.length+' 次讲读'+(child?'，并导入孩子资料':'')+'。保留云端已有内容。旧版原件不会自动删除。','restore','确认导入');
}
async function restore(){
 const data=pending;
 waitForServer(true);
 let count=0;
 try{
  if(data.child)await request('profile','PUT',{name:data.child.name,birth:data.child.birth,rev:null});
  for(const b of data.books){
   await request('books/'+b.id,'PUT',{...b,rev:null});
   count++;
  }
  for(let i=0;i<data.readings.length;i+=31){
   const result=await request('readings','PUT',{sessions:data.readings.slice(i,i+31)});
   count+=result.readings.length;
  }
  let importedItems=0;
  for(const item of data.items){
   $('.error').textContent='正在导入 '+(++importedItems)+' / '+data.items.length;
   await request('entries/'+item.id,'PUT',{...item,rev:null,done:!!item.done});
   count++;
  }
  toast('导入完成，已上传 '+count+' 条记录');
 }catch(e){toast('已导入 '+count+' 条。'+e.message+' 重新导入会跳过已有记录。')}
 finally{
  waitForServer(false);sheet.close();pending=null;
  page='home';filter='all';category=query='';await init();
 }
}
async function exportFile(){
 waitForServer(true);
 try{await downloadBackup();waitForServer(false);$('.error').textContent='已生成备份，请妥善保管文件。'}
 catch(e){waitForServer(false);error(e.message)}
}
function confirmUI(title,body,op,cta){modal(title,`<p class="note">${body}</p><div class="actions"><button data-act="close" class="secondary">取消</button><button class="danger" data-act="${op}">${cta}</button></div>`)}
document.addEventListener('click',async e=>{
 let b=e.target.closest('button');if(!b||busy)return;
 let a=b.dataset;
 if(a.act==='retry')return init();
 if(!state)return;

 if(a.go)return nav(a.go);
 if(a.act==='libraryDelete'||['story','readbook','turn','shelf','library','arrange','book','editbook','preset','session','readcheck','dropbook','dropread'].some(k=>a[k]!==undefined))return library.click(a);
 if(a.filter){filter=a.filter;render();return}
 if(a.week){start=+a.week?shift(start,+a.week):week(today());render();return}
 if(a.open)return show(get(a.open));
 if(a.edit)return edit(get(a.edit));
 if(a.remove){draft.photos.splice(+a.remove,1);return uploads()}
 if(a.type){Object.assign(draft,Object.fromEntries(new FormData($('form'))),{type:a.type});formUI();return}
 if(a.del){pending=a.del;return confirmUI('删除'+types[get(pending).type],'确定删除「'+esc(get(pending).title)+'」吗？删除后无法撤销。','delete','确认删除')}
 if(a.check){
 const x=get(a.check);return save('entries/'+x.id,{...x,done:!x.done},x.done?'已取消完成':'又完成了一项家庭计划！')
 }
 switch(a.act){
 case 'new':return edit({type:a.kind||'growth',date:today(),tag:tags[0],photos:[]});
 case 'history':return nav(filter==='all'?'history':filter);
 case 'settings':return settings();
 case 'close':sheet.close();return;
 case 'upload':$('#photos').click();return;
 case 'camera':$('#camera').click();return;
 case 'export':return exportFile();
 case 'legacy':try{const legacy=await readLegacy();if(sheet.open)prepareImport(legacy)}catch(e){error(e.message)}return;
 case 'import':$('#backup').click();return;
 case 'restore':return restore();
 case 'delete':return save('entries/'+pending,{rev:get(pending).rev},'已删除',()=>{category=''},'DELETE');
 }
});
sheet.addEventListener('click',e=>{if(e.target===sheet&&!busy)sheet.close()});
// iOS Safari can pan the visual viewport instead of shrinking the layout
// viewport when the keyboard opens. Keep the dialog within the visible area.
function fitSheet(){
 const v=window.visualViewport;
 if(!v||!sheet.open||v.scale!==1)return;
 sheet.style.setProperty('--visible-height',v.height+'px');
 sheet.style.setProperty('--visible-bottom',Math.max(0,window.innerHeight-v.height-v.offsetTop)+'px');
 const focused=document.activeElement;
 if(focused?.matches('dialog input,dialog textarea,dialog select')){
  const rect=focused.getBoundingClientRect();
  const bounds=sheet.getBoundingClientRect();
  if(rect.bottom>bounds.bottom-76||rect.top<bounds.top+60)focused.scrollIntoView({block:'center'});
 }
}
window.visualViewport?.addEventListener('resize',fitSheet);
window.visualViewport?.addEventListener('scroll',fitSheet);
sheet.addEventListener('keydown',library.keydown);
sheet.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
sheet.addEventListener('close',()=>{if(!sheet.open){draft=pending=null;sheet.replaceChildren()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)init(true)});
window.addEventListener('online',()=>init(true));
window.addEventListener('pageshow',e=>{if(e.persisted)init()});
setInterval(()=>{if(!document.hidden&&!sheet.open&&!busy&&!document.activeElement?.matches('input,select,textarea'))init(true)},60000);
init();
