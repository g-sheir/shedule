const names=['小兔','小熊','小狐狸'];
const poses=['出发','好奇','欢呼','休息'];
const scenes=['家门口','森林','小桥','彩虹花田','雨天','海边','客厅','蘑菇园','夕阳','萤火虫森林','月夜','卧室'];
const props=['无','风筝','纸船','气球','苹果','星光','雨伞','嫩芽'];
const themes={sleep:'安心入睡',courage:'鼓起勇气',friends:'认识朋友',share:'学会分享',feelings:'面对生气',nature:'观察自然'};
const covers={sleep:10,courage:2,friends:5,share:3,feelings:4,nature:7};
function actor(hero,pose,classes=''){
  return `<span aria-hidden="true" class="actor ${classes}" style="background-position:${pose*100/3}% ${hero*50}%"></span>`;
}
function object(kind,color){
  const drawings=[
    '',
    `<path d="M53 62Q72 80 32 93" fill="none" stroke="#fff8d9" stroke-width="2"/><path d="M49 2 20 22 53 65 78 23Z" fill="${color}"/><path d="M49 2 53 65 78 23Z" fill="#ffffff45"/><path d="M49 2L53 65M20 22L78 23" fill="none" stroke="#fff5cb" stroke-width="2"/><path d="M45 74 64 80 42 86Z" fill="#ea7144"/>`,
    '<path d="M6 45 94 45 71 77H30Z" fill="#e98c49"/><path d="M22 45 54 15 77 45Z" fill="#fff6d1"/><path d="M6 45 71 77 30 77Z" fill="#ffcf72"/>',
    '<path d="M51 58Q65 80 36 98" stroke="#fff" stroke-width="2" fill="none"/><ellipse cx="50" cy="34" rx="24" ry="29" fill="#ed6844"/><ellipse cx="41" cy="20" rx="6" ry="9" fill="#ffc698"/>',
    '<path d="M50 37Q21 19 17 51T47 88Q79 96 84 59T50 37" fill="#e74d31"/><path d="M50 37Q52 17 41 12" fill="none" stroke="#673e23" stroke-width="5"/><path d="M50 30Q53 4 85 12Q75 34 50 30" fill="#669747"/><ellipse cx="32" cy="47" rx="5" ry="9" fill="#ffad81"/>',
    '<path d="M50 4 61 35 95 38 69 59 77 92 50 73 23 92 31 59 5 38 39 35Z" fill="#ffdf66" stroke="#fff0a7" stroke-width="3"/>',
    '<path d="M48 12V86Q58 100 65 82" fill="none" stroke="#90522e" stroke-width="4"/><path d="M4 57C6 5 93 4 96 57Q71 45 50 57Q25 45 4 57" fill="#f5a436"/><path d="M50 18Q30 20 28 52L50 57 72 52Q66 21 50 18" fill="#ffdb72"/>',
    '<path d="M49 95V45" stroke="#4d7638" stroke-width="6"/><path d="M49 62Q5 62 6 22Q49 18 49 62M49 46Q48 7 94 8Q95 46 49 46" fill="#91cc50" stroke="#4d7638" stroke-width="2"/>'
  ];
  return kind?`<svg aria-hidden="true" class="storyProp prop${kind}" viewBox="0 0 100 100">${drawings[kind]}</svg>`:'';
}
export function art(story,index=0){
  const p=story.pages[index],duo=p.companion>0;
  const flip=!duo && (index%2===1||p.scene===10) && p.prop!==6;
  const size=duo?40:[48,53,44,49][index%4];
  const left=duo?7:flip?43:index%3===2?24:9;
  const col=p.scene%3,row=Math.floor(p.scene/3);
  const palette=story.pages.map(page=>page.copy).join('');
  const color=palette.includes('柠檬黄')?'#ffce43':palette.includes('天空蓝')?'#6bafdf':palette.includes('橘子色')?'#ff9634':'#ff5247';
  const label=names[story.hero]+' · '+scenes[p.scene]+' · '+poses[p.pose]+(duo?'，和'+names[story.friend]+'在一起':'')+(p.prop?'，'+props[p.prop]:'');
  return `<span class="storyArt ${flip?'mirrored':''} ${duo?'duo':''}" role="img" aria-label="${label}">
    <span class="landscape" style="background-position:${col*50}% ${row*100/3}%"></span>
    <span class="figure" style="left:${left}%;width:${size}%">${actor(story.hero,p.pose)}</span>
    ${duo?`<span class="figure pal">${actor(story.friend,p.companion-1)}</span>`:''}
    ${object(p.prop,color)}</span>`;
}

function choices(name,values,chosen){
  return `<select name="${name}">${values.map((label,i)=>`<option value="${i}" ${i===chosen?'selected':''}>${label}</option>`).join('')}</select>`;
}

export function makeReader({getState,icon,esc,field,actions,modal,save,id,error,arrange,reset}){
  const $=s=>document.querySelector(s);
  const get=key=>getState().books.find(b=>b.id===key);
  let current,index,session;
  function create(){
    const {name,birth,rev}=getState().child;
    const years=birth?(Date.now()-Date.parse(birth))/31557600000:5;
    modal('生成绘本',`
      <div class="studio">
        <div class="tabs modes">
         <button type="button" class="on" data-mode="compose">按主题创作</button>
         <button type="button" data-mode="custom">用自己的故事</button>
        </div>
        <input type="hidden" name="mode" value="compose">
        <div id="creationPreview"></div>
        <div class="heroChoice">${names.map((n,i)=>`<label><input name="hero" type="radio" value="${i}" ${i===0?'checked':''}><span>${actor(i,0)}${n}</span></label>`).join('')}</div>
        <div id="composition">
          <div class="row"><label class="field"><span>故事主题</span>
            <select name="theme">${Object.entries(themes).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
            <label class="field"><span>适读年龄</span><select name="age">
            <option value="little" ${years<4?'selected':''}>2–3 岁</option><option value="middle" ${years>=4&&years<7?'selected':''}>4–6 岁</option><option value="older" ${years>=7?'selected':''}>7 岁以上</option></select></label></div>
          ${field('主角名字（选填）','name',rev?name:'','maxlength="12" placeholder="如团团、小满"')}
        </div>
        <div id="manuscript" hidden>
          ${field('绘本书名','title','','maxlength="80" placeholder="给故事起个名字"')}
          <label class="field"><span>故事正文</span><textarea name="source" rows="5" maxlength="2400" placeholder="每段另起一页，长段落会自动拆分。最多 24 页。"></textarea></label>
        </div>
        <label class="field"><span id="messageLabel">最后想对孩子说的话（选填）</span><input name="message" maxlength="80" placeholder="例如，晚安，我的小宝贝"></label>
      </div>
      ${actions('生成并阅读')}`,data=>{
      const {mode,name,age,theme,source,title,message}=data;
      if(mode==='custom'&&(!title.trim()||!source.trim()))return error('请填写书名和故事正文。');
      const hero=Number(data.hero),key=id();
      const generate=mode==='custom'?{mode,hero,source,title,message}:{mode,hero,name,age,theme,message};
      return save('books/'+key,{generate},'绘本已生成',()=>{reset();open(key)});
    });
    const form=$('dialog form'),f=form.elements;
    function preview(){
      const hero=Number(f.hero.value),custom=f.mode.value==='custom';
      $('#creationPreview').innerHTML=art({hero,pages:[{scene:custom?1:covers[f.theme.value],pose:0,companion:0,prop:0}]});
    }
    form.onchange=preview;
    form.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
      f.mode.value=b.dataset.mode;
      const custom=f.mode.value==='custom';
      $('#composition').hidden=custom;$('#manuscript').hidden=!custom;
      f.source.required=f.title.required=custom;
      $('#messageLabel').textContent=custom?'读完想问孩子的问题（选填）':'最后想对孩子说的话（选填）';
      f.message.placeholder=custom?'你最喜欢故事里的谁？':'例如，晚安，我的小宝贝';
      form.querySelectorAll('[data-mode]').forEach(btn=>btn.classList.toggle('on',btn===b));
      preview();
    });
    preview();
  }
  function open(key,sessionId=null,at=0){
    current=key;index=at;session=sessionId;
    const b=get(key);
    modal(esc(b.title),`<div class="reader"><div class="spread"></div>
      <div class="turns"><button type="button" data-turn="-1" class="secondary">上一页</button>
      <label><span class="sr">跳到第几页</span><select aria-label="跳转页码" id="folio">${b.story.pages.map((_,i)=>`<option value="${i}">${i+1} / ${b.story.pages.length}</option>`).join('')}</select></label>
      <button type="button" data-turn="1" class="primary">下一页</button></div></div>`);
    const area=$('.spread');
    let touch;
    area.addEventListener('touchstart',e=>{
      touch=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;
    },{passive:true});
    area.addEventListener('touchend',e=>{
      if(!touch||e.touches.length||window.visualViewport?.scale>1)return;
      const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];
      if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)turn(dx<0?1:-1);
      touch=null;
    },{passive:true});
    $('#folio').onchange=e=>{index=Number(e.target.value);paint()};
    paint();
  }
  function turn(delta){
    const n=get(current).story.pages.length;
    if(index+delta<0||index+delta>=n)return;
    index+=delta;paint();
  }
  function paint(){
    const b=get(current),s=b.story,n=s.pages.length,p=s.pages[index],last=index===n-1;
    const task=getState().readings.find(r=>r.id===session);
    $('.spread').innerHTML=`${art(s,index)}<div class="storyWords">
      <div class="storyIndex"><span>第 ${index+1} 页</span><button data-story="edit">${icon('edit')}编辑本页</button></div>
      <p aria-live="polite">${esc(p.copy)}</p>
      ${last&&s.question?`<aside><b>和孩子聊一聊</b>${esc(s.question)}</aside>`:''}
      ${last?(task&&!task.done?`<button class="soft" data-readcheck="${task.id}">${icon('check')}标记本次已讲</button>`:
      `<button class="soft" data-story="arrange">${icon('calendar')}安排共读</button>`):''}</div>`;
    $('#folio').value=String(index);
    const prev=$('[data-turn="-1"]'),next=$('[data-turn="1"]');
    prev.setAttribute('aria-disabled',String(index===0));
    next.textContent=last?'再读一遍':'下一页';
    $('dialog').scrollTop=0;
  }
  function edit(){
    const book=get(current),s=book.story,p=s.pages[index];
    modal('编辑第 '+(index+1)+' 页',`<div id="pagePreview">${art(s,index)}</div>
      <label class="field"><span>本页文字</span><textarea name="copy" required maxlength="300">${esc(p.copy)}</textarea></label>
      <div class="row"><label class="field"><span>场景</span>${choices('scene',scenes,p.scene)}</label>
      <label class="field"><span>主角动作</span>${choices('pose',poses,p.pose)}</label></div>
      <div class="row"><label class="field"><span>伙伴</span>${choices('companion',['无',...poses.map(v=>names[s.friend]+' · '+v)],p.companion)}</label>
      <label class="field"><span>道具</span>${choices('prop',props,p.prop)}</label></div>
      <div class="actions"><button type="button" class="secondary" data-story="back">返回阅读</button><button class="primary">保存本页</button></div>`,f=>{
        if(!f.copy.trim())return error('本页文字不能为空。');
        const story=updated(f);
        return save('books/'+current,{...book,story},'本页已保存',()=>open(current,session,index));
      });
    function updated(f){
      const page={copy:f.copy.trim(),scene:Number(f.scene),pose:Number(f.pose),companion:Number(f.companion),prop:Number(f.prop)};
      return {...s,pages:s.pages.map((v,i)=>i===index?page:v)};
    }
    $('dialog form').onchange=e=>$('#pagePreview').innerHTML=art(updated(Object.fromEntries(new FormData(e.currentTarget))),index);
  }
  function click(a){
    if(a.readbook)return open(a.readbook,a.eventid);
    if(a.turn){
      if(+a.turn===1&&index===get(current).story.pages.length-1){index=0;paint()}
      else turn(+a.turn);
    }
    if(a.story==='create')create();
    if(a.story==='edit')edit();
    if(a.story==='back')open(current,session,index);
    if(a.story==='arrange')arrange(current);
  }
  function keydown(e){
    if(!$('.reader')||e.target.matches('select,textarea,input')||e.ctrlKey||e.altKey||e.metaKey)return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
    }
  }
  return {click,keydown,open};
}
