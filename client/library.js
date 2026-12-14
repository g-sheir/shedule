import {art,makeReader} from './story-view.js';
// Dates are local calendar days. Noon avoids crossing dates at DST boundaries.
const asDate=s=>new Date(s+'T12:00:00');
const byTime=(a,b)=>(a.date+a.time).localeCompare(b.date+b.time);
const dayLabel=s=>'周'+'日一二三四五六'[asDate(s).getDay()];
const shortDay=s=>Number(s.slice(5,7))+'月'+Number(s.slice(8))+'日';
const keyPattern=/^[a-zA-Z0-9-]{1,64}$/;
export function rotation({first,last,time,days,books}){
  if(!first||!last||!time||!books.length||!days.length)return [];
  const d=asDate(first),end=asDate(last),slots=[];
  if((end-d)/86400000>30.1||end<d)return [];
  while(d<=end){
    if(days.includes(d.getDay())){
      const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
      slots.push({date,time,bookId:books[slots.length%books.length],done:false,note:''});
    }
    d.setDate(d.getDate()+1);
  }
  return slots;
}

export function validLibrary(data){
  if(data.books===undefined && data.readings===undefined)return true;
  if(!Array.isArray(data.books)||!Array.isArray(data.readings))return false;
  const validKey=k=>typeof k==='string'&&keyPattern.test(k);
  if(!data.books.every(b=>b && validKey(b.id)&&typeof b.title==='string'&&b.title.trim()
    &&typeof b.author==='string'&&typeof b.note==='string'))return false;
  const ids=new Set(data.books.map(x=>x.id));
  return ids.size===data.books.length && data.readings.every(r=>r && validKey(r.id)&&ids.has(r.bookId)
    &&typeof r.note==='string'&&typeof r.done==='boolean'&&/^\d{4}-\d\d-\d\d$/.test(r.date)
    &&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time));
}

const coverArt=[
 '<circle cx="39" cy="24" r="12" fill="#ffe999"/><path d="M0 56L30 18L61 54 82 32 120 66H0" fill="#4d8972"/><path d="M0 59Q56 21 120 53V69H0" fill="#23594b"/><path d="M47 63Q80 35 98 60L113 69H40" fill="#a0c879"/>',
 '<path d="M75 4A29 29 0 1 0 95 40Q64 50 75 4" fill="#fff1b7"/><path d="M27 20v12m-6-6h12m60-14v8m-4-4h8M46 4v8m-4-4h8" stroke="#fff6cb" stroke-width="2.5" stroke-linecap="round"/><path d="M0 60Q20 39 40 57Q70 67 80 56T120 52V68H0" fill="#c3c8ea"/>',
 '<path d="M17 63Q58 46 56 23M87 65Q70 38 73 23" stroke="#427664" stroke-width="4" fill="none"/><g fill="#fff7df"><circle cx="56" cy="17" r="11"/><circle cx="46" cy="30" r="10"/><circle cx="65" cy="30" r="11"/><circle cx="56" cy="38" r="9"/></g><circle cx="56" cy="28" r="7" fill="#f2ae48"/><path d="M73 31Q55 28 68 8L75 16 87 8Q97 26 73 31" fill="#e8693e"/><path d="M0 64Q43 49 120 57V69H0" fill="#77a275"/>',
 '<circle cx="84" cy="18" r="11" fill="#ffd876"/><path d="M57 6L30 38H57M61 13V38H80" fill="#fffaf0"/><path d="M27 41H87L78 53H40Z" fill="#d96a42"/><path d="M0 53Q18 44 36 53T72 53T120 54V68H0" fill="#4689ac"/>'
];
function illustration(index){
  const n=index%coverArt.length;
  return `<span class="cover cover-${n}"><svg viewBox="0 0 120 66" aria-hidden="true" preserveAspectRatio="xMidYMax slice">${coverArt[n]}</svg></span>`;
}

export function makeLibrary({getState,icon,esc,field,actions,modal,confirmUI,save,error,today,shift,week,id,render}){
  const books=()=>getState().books;
  const readings=()=>getState().readings;
  const findBook=key=>books().find(b=>b.id===key);
  const cover=b=>b.story?`<span class="cover illustrated">${art(b.story)}</span>`:illustration(books().length-1-books().indexOf(b));
  const reset=()=>{tab='shelf';term=''};
  const reader=makeReader({getState,icon,esc,field,actions,modal,save,id,error,arrange:openSchedule,reset});
  const findSession=key=>readings().find(r=>r.id===key);
  const forBook=key=>readings().filter(r=>r.bookId===key).sort(byTime);
  let tab='shelf',term='',deletion,selected,preview;
  function tasks(){
    const names=new Map(books().map(b=>[b.id,b.title]));
    return readings().map(r=>({...r,title:'共读《'+names.get(r.bookId)+'》',reading:true,type:'plan'}));
  }
  function task(r,withDay=true){
    const title=findBook(r.bookId)?.title??'绘本';
    const when=withDay?(r.date===today()?'今天':(r.date.slice(0,4)===today().slice(0,4)?shortDay(r.date):r.date)+' '+dayLabel(r.date)):'';
    return `<div class="task readingTask ${r.done?'done':''}">
      <button class="check" role="checkbox" aria-checked="${r.done}" aria-label="${r.done?'取消完成':'已讲'}《${esc(title)}》" data-readcheck="${r.id}">${icon('check')}</button>
      <button class="taskText" data-session="${r.id}"><span>${esc('共读《'+title+'》')}</span><time datetime="${r.date}T${r.time}">${when} ${r.time}</time></button>
      ${findBook(r.bookId)?.story?`<button class="soft openFromPlan" data-readbook="${r.bookId}" data-eventid="${r.id}">阅读</button>`:''}
    </div>`;
  }
  function todayCard(){
    if(!books().length)return '';
    const now=readings().filter(r=>r.date===today()).sort(byTime);
    const next=readings().filter(r=>r.date>today()&&!r.done).sort(byTime)[0];
    return `<section class="panel todayBooks">
      <div class="line"><h2 class="heading">${icon('books')}今日共读</h2>
      <button class="more" data-go="library">我的书架</button></div>
      ${now.length?now.map(r=>task(r,false)).join(''):next?`<button class="nextRead" data-session="${next.id}">下次 · ${shortDay(next.date)} ${next.time}《${esc(findBook(next.bookId)?.title)}》</button>`:'<button class="addPlan" data-library="schedule">安排共读</button>'}
    </section>`;
  }
  function shelf(){
    const matches=books().filter(b=>(b.title+' '+b.author).toLowerCase().includes(term.trim().toLowerCase()));
    if(!matches.length)return '<div class="empty">没有找到这本绘本</div>';
    return `<div class="shelf">${matches.map(b=>{
      const list=forBook(b.id),total=list.filter(r=>r.done).length,next=list.find(r=>!r.done);
      return `<div class="shelfItem"><button class="bookCard" ${b.story?'data-readbook':'data-book'}="${b.id}">${cover(b)}
      <strong>${esc(b.title)}</strong><span class="bookAuthor">${b.story?b.story.pages.length+' 页 · 在线阅读':esc(b.author||'作者未填写')}</span>
      <span class="bookCount">${total?'已讲 '+total+' 次':'未讲过'}${next?' · '+shortDay(next.date):''}</span></button>
      ${b.story?`<button class="bookInfo" data-book="${b.id}">详情与排期</button>`:''}</div>`;
    }).join('')}</div>`;
  }
  function agenda(){
    const history=tab==='history',sorted=readings().filter(r=>r.done===history).sort(byTime);
    if(history)sorted.reverse();
    if(!sorted.length)return `<div class="empty">${history?'讲过的绘本会出现在这里':'还没有待讲的绘本'}</div>`;
    return sorted.map(r=>`<div class="agendaItem">${task(r)}${r.note?'<p class="note">'+esc(r.note)+'</p>':''}</div>`).join('');
  }
  function page(){
    const first=week(today()),last=shift(first,6);
    const sessions=readings().filter(r=>r.date>=first&&r.date<=last);
    const count=sessions.filter(r=>r.done).length;
    const hasBooks=books().length>0;
    return `<div class="page library">
      <div class="line"><div><h1>绘本馆</h1><p class="sub">藏书 ${books().length} 本 · 已共读 ${readings().filter(x=>x.done).length} 次</p></div>
      <button class="primary" data-library="new">${icon('plus')}添加绘本</button></div>
      <section class="createBanner">
        <div><h2>今天讲个新故事</h2><p>选主题创作，或为自己的故事配图</p><button class="primary" data-story="create">${icon('book')}生成绘本</button></div>
        ${art({hero:0,friend:2,pages:[{scene:7,pose:0,companion:3,prop:0,copy:''}]})}
      </section>
      <section class="readingBanner">
        <div><b>本周共读</b><p>已讲 <strong>${count}</strong> / ${sessions.length} 次</p>
        <div class="meter"><span style="width:${sessions.length?count/sessions.length*100:0}%"></span></div></div>
        <button class="secondary" data-library="schedule">${icon('calendar')}安排共读</button>
      </section>
      <section class="panel">
       <div class="tabs libraryTabs">${Object.entries({shelf:'我的书架',upcoming:'待讲计划',history:'已讲记录'}).map(([k,v])=>`<button aria-pressed="${tab===k}" class="${tab===k?'on':''}" data-shelf="${k}">${v}</button>`).join('')}</div>
       ${!hasBooks?`<div class="empty newShelf"><div class="miniShelf">${[0,1,3].map(illustration).join('')}</div><b>书架还空着</b><p class="note">生成一本可以翻阅的故事，或录入家里的纸质书。</p><button class="soft" data-library="new">录入纸质书</button></div>`:
       tab==='shelf'?`<input id="bookSearch" type="search" autocomplete="off" aria-label="搜索绘本" placeholder="搜索书名或作者" value="${esc(term)}"><div id="shelf">${shelf()}</div>`:agenda()}
      </section></div>`;
  }
  function bind(){
    const search=document.querySelector('#bookSearch');
    if(search)search.oninput=e=>{term=e.target.value;document.querySelector('#shelf').innerHTML=shelf()};
  }
  const note=(label,value='')=>`<label class="field"><span>${label}（选填）</span><textarea name="note" maxlength="1000">${esc(value)}</textarea></label>`;
  function editBook(b={},thenPlan=false){
    modal(b.id?'编辑绘本':'添加绘本',`
      ${field('书名','title',b.title,'required maxlength="80" placeholder="输入绘本名称"')}
      ${field('作者（选填）','author',b.author,'maxlength="60"')}
      ${note('讲读提示',b.note)}
      ${actions(thenPlan?'保存并排期':'保存绘本')}`,f=>{
      if(!f.title.trim())return error('请填写书名。');
      const key=b.id||id();
      return save('books/'+key,{...f,rev:b.rev??null},'绘本已保存',()=>{
        tab='shelf';term='';
        if(thenPlan)openSchedule(key);
      });
    });
  }
  function detail(b){
    const list=forBook(b.id),done=list.filter(r=>r.done),pending=list.filter(r=>!r.done);
    modal('绘本详情',`<div class="bookDetail">${cover(b)}<div><h3>${esc(b.title)}</h3>
      <p class="note">${esc(b.author)}</p><span class="tag">已讲 ${done.length} 次</span></div></div>
      ${b.note?'<p class="bodyText">'+esc(b.note)+'</p>':''}
      ${b.story?`<button class="primary wide readNow" data-readbook="${b.id}">${icon('book')}在线阅读 · ${b.story.pages.length} 页</button>`:''}
      <button class="primary wide" data-arrange="${b.id}">${icon('calendar')}安排这本书</button>
      ${pending.length?'<h3>待讲计划</h3>'+pending.map(r=>task(r)).join(''):''}
      ${done.length?'<h3>已讲记录</h3>'+done.reverse().map(r=>task(r)).join(''):''}
      <div class="actions"><button class="red" data-dropbook="${b.id}">删除绘本</button>
      <button class="secondary" data-editbook="${b.id}">${icon('edit')}编辑绘本</button></div>`);
  }
  function editSession(r){
    const b=findBook(r.bookId);
    modal('共读详情',`<h3>《${esc(b.title)}》</h3>${b.story?`<button type="button" class="soft" data-readbook="${b.id}" data-eventid="${r.id}">在线阅读</button>`:''}${b.note?'<aside>'+esc(b.note)+'</aside>':''}
      <div class="row">${field('讲读日期','date',r.date,'type="date" required min="1900-01-01"')}${field('讲读时间','time',r.time,'type="time" required')}</div>
      ${note('共读心得',r.note)}
      <label class="finishRead"><input name="done" type="checkbox" ${r.done?'checked':''}>已讲完这次故事</label>
      ${actions('保存',`<button type="button" class="red" data-dropread="${r.id}">删除本次</button>`)}`,f=>
      save('readings/'+r.id,{...r,...f,done:!!f.done},'共读记录已更新'));
  }
  function openSchedule(key){
    if(!books().length)return editBook({},true);
    selected=[key||books()[0].id];
    const day=today();
    modal('安排共读',`<fieldset class="choices"><legend>按勾选顺序轮流讲读</legend>
      <div class="bookChoices">${books().map(b=>`<label><input type="checkbox" value="${b.id}" ${selected.includes(b.id)?'checked':''}><span>${esc(b.title)}</span><small></small></label>`).join('')}</div></fieldset>
      <div class="row">${field('开始日期','first',day,'type="date" required min="1900-01-01"')}${field('结束日期','last',shift(day,6),'type="date" required')}</div>
      <div class="field"><span>每周讲读日</span><div class="weekdays">${[1,2,3,4,5,6,0].map(n=>`<label><input type="checkbox" checked value="${n}"><span>${'日一二三四五六'[n]}</span></label>`).join('')}</div></div>
      <div class="presets">${['仅一天','每天','工作日','周末'].map((s,i)=>`<button type="button" data-preset="${i}">${s}</button>`).join('')}</div>
      ${field('每天讲读时间','time','20:00','type="time" required')}
      <aside id="preview" aria-live="polite"></aside>${actions('生成计划')}`,submitSchedule);
    const form=document.querySelector('form');
    let previous=day;
    form.oninput=e=>{
      if(e.target.name==='first' && e.target.value){
        const last=form.elements.last;
        const duration=Math.round((asDate(last.value)-asDate(previous))/86400000);
        previous=e.target.value;
        if(duration>=0&&duration<=30)last.value=shift(previous,duration);
      }
      updatePreview();
    };
    form.onchange=updatePreview;
    updatePreview();
  }
  function preset(k){
    const f=document.querySelector('form').elements;
    if(k===0)f.last.value=f.first.value;
    else if(f.last.value<=f.first.value)f.last.value=shift(f.first.value,6);
    document.querySelectorAll('.weekdays input').forEach(c=>{
      c.checked=k<2||(k===2?+c.value>0&&+c.value<6:+c.value===0||+c.value===6);
    });
    updatePreview();
  }
  function updatePreview(){
    const f=document.querySelector('form').elements;
    const [first,last,time]=[f.first.value,f.last.value,f.time.value];
    if(first){f.last.min=first;f.last.max=shift(first,30)}
    const choices=Array.from(document.querySelectorAll('.bookChoices input'));
    selected=selected.filter(key=>choices.some(c=>c.value===key&&c.checked));
    for(const input of choices){
      if(input.checked&&!selected.includes(input.value))selected.push(input.value);
      input.parentNode.querySelector('small').textContent=input.checked?selected.indexOf(input.value)+1:'';
    }
    const days=Array.from(document.querySelectorAll('.weekdays input:checked'),c=>+c.value);
    preview=rotation({first,last,time,books:selected,days});
    const msg=!selected.length?'请至少选择一本书':!time?'请选择讲读时间':
      !first||!last||last<first||last>shift(first,30)?'请选择不超过 31 天的起止日期':'所选日期里没有讲读日';
    document.querySelector('#preview').innerHTML=preview.length?
      `<b>预计共读 ${preview.length} 次</b><div class="previewList">${preview.map(r=>`<div>${shortDay(r.date)} ${dayLabel(r.date)} · 《${esc(findBook(r.bookId).title)}》</div>`).join('')}</div>`:msg;
  }
  function submitSchedule(){
    updatePreview();
    if(!preview.length)return error('请检查书目、日期范围和讲读日。');
    return save('readings',{sessions:preview.map(r=>({...r,id:id()}))},res=>
      '已安排 '+res.readings.length+' 次共读'+(res.skipped?'，跳过 '+res.skipped+' 次重复安排':''),()=>{
        tab='upcoming';term='';
      });
  }
  function click(a){
    if(a.readbook||a.story||a.turn)return reader.click(a);
    if(a.shelf){tab=a.shelf;render();return}
    if(a.library==='new')return editBook();
    if(a.library==='schedule'||a.arrange)return openSchedule(a.arrange);
    if(a.book)return detail(findBook(a.book));
    if(a.editbook)return editBook(findBook(a.editbook));
    if(a.preset!==undefined)return preset(+a.preset);
    if(a.session)return editSession(findSession(a.session));
    if(a.readcheck){
      const r=findSession(a.readcheck);
      return save('readings/'+r.id,{...r,done:!r.done},r.done?'已取消完成':'本次共读已完成');
    }
    if(a.dropbook||a.dropread){
      const book=!!a.dropbook,record=book?findBook(a.dropbook):findSession(a.dropread);
      deletion={path:(book?'books/':'readings/')+record.id,rev:record.rev};
      return confirmUI(book?'删除绘本':'删除本次共读',book?
        '将删除《'+esc(record.title)+'》及其全部 '+forBook(record.id).length+' 条讲读安排和历史，无法撤销。':
        '只删除这一次讲读，保留书架上的绘本和其他记录。','libraryDelete','确认删除');
    }
    if(a.act==='libraryDelete')return save(deletion.path,{rev:deletion.rev},'已删除',null,'DELETE');
  }
  return {page,bind,tasks,task,todayCard,click,reset,keydown:reader.keydown};
}
