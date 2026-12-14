// Optional browser regression suite. Runs against a fresh, isolated local test database.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isolatedPage} from './browser.mjs'
import {join} from 'node:path'
const screens=[[320,568],[375,667],[390,844],[430,932],[568,320],[844,390],[768,1024],[800,1000],[820,1180],[915,412],[960,1024],[1024,768],[1366,900]];

test('responsive layouts and shared reading journey', {timeout:120000}, async t=>{
 const {page,origin}=await isolatedPage(t,{viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(5000);
 const loc=s=>page.locator(s);
 const tap=s=>loc(s).first().tap();
 const closed=()=>loc('.sheet').waitFor({state:'hidden'});
 const save=async()=>{await tap('.sheet .actions .primary');await closed()};
 const check=async (label)=>{
   const issues=await page.evaluate(()=>{
     const issues=[];
     if(document.documentElement.scrollWidth>innerWidth+1)issues.push('document overflow');
     for(const el of document.querySelectorAll('.sheet,.sheet .inner, .panel,nav,.shelf,.readingBanner,.hero>div,.bar,.task,.actions')){
       if(el.clientWidth && el.scrollWidth>el.clientWidth+2)issues.push(el.tagName+el.className+' '+el.scrollWidth+' / '+el.clientWidth);
     }
     const nav=document.querySelector('nav').getBoundingClientRect();
     if(nav.right>innerWidth+1||nav.left<0)issues.push('nav clipped');
     return issues;
   });
   assert.deepEqual(issues,[],label+' at '+page.viewportSize().width+' '+JSON.stringify(issues));
 };
 const shot=async name=>{
   if(process.env.DIARY_SCREENSHOTS)await page.screenshot({path:join(process.env.DIARY_SCREENSHOTS,name+'.png')});
 };
 const sweep=async(name)=>{
   for(const [width,height] of screens){
     await page.setViewportSize({width,height});
     await check(name);
     if(width===390||width===320||width===1366)await shot(name+width);
   }
   await page.setViewportSize({width:390,height:844});
 };
 await page.goto(origin);
 await loc('.welcome').waitFor();
 await sweep('home');
 await tap('.hero .primary');
 assert.equal(await loc('#camera').getAttribute('capture'),'environment');
 await sweep('entry');
 assert.equal(await loc('input[type=date]').count(),0);
 for(const [width,height] of [[320,568],[568,320],[1366,900],[390,844]]){
   await page.setViewportSize({width,height});
   await page.getByRole('button',{name:/记录日期/}).tap();
   await page.getByRole('grid').waitFor();
   await shot('calendar'+width);
   const box=await page.getByRole('grid').boundingBox();
   assert.ok(box.x>=0&&box.x+box.width<=width);
   assert.ok(box.y>=0&&box.y+box.height<=height,'whole calendar fits at '+width);
   if(width===390){
     await page.getByRole('button',{name:'上个月'}).tap();
     await page.getByRole('button',{name:'下个月'}).tap();
     assert.equal(await page.getByRole('button',{name:'下个月'}).getAttribute('aria-disabled'),'true');
   }
   await page.getByRole('button',{name:'今天',exact:true}).tap();
   await page.getByRole('grid').waitFor({state:'hidden'});
   await loc('.sheet').waitFor();
 }
 await tap('.sheet [data-act=close]');
 await tap('nav [data-go=library]');
 await sweep('emptyShelf');
 await tap('[data-library=schedule]');
 await loc('[name=title]').fill('小熊的月亮');
 await tap('.sheet .actions .primary');
 await loc('#preview').waitFor();
 await tap('.sheet [data-act=close]');
 await closed();
 for(const title of ['一本非常非常长的书名'.repeat(5)]){
   await tap('[data-library=new]');
   await loc('[name=title]').fill(title);
   await loc('[name=author]').fill('妈妈');
   await save();
   await loc('.bookCard').first().waitFor();
 }
 await sweep('shelf');
 await tap('[data-library=schedule]');
 await loc('.bookChoices input').nth(1).check();
 await tap('[data-preset="0"]');
 await loc('#preview').getByText('预计共读 1 次').waitFor();
 await tap('[data-preset="3"]');
 await loc('#preview').getByText('预计共读 2 次').waitFor();
 await tap('[data-preset="1"]');
 await loc('#preview').getByText('预计共读 7 次').waitFor();
 await sweep('schedule');
 await page.getByRole('button',{name:/结束日期/}).tap();
 await page.getByRole('grid').waitFor();
 await shot('endDate');
 await page.getByRole('button',{name:'今天',exact:true}).tap();
 await loc('#preview').getByText('预计共读 1 次').waitFor();
 await tap('[data-preset="1"]');
 await save();
 await loc('.agendaItem').first().waitFor();
 assert.equal(await loc('.agendaItem').count(),7);
 await sweep('upcoming');
 await tap('nav [data-go=home]');
 await loc('.todayBooks .task').waitFor();
 await sweep('today');
 await tap('.todayBooks [data-readcheck]');
 await loc('.todayBooks .done').waitFor();
 await tap('nav [data-go=plan]');
 await loc('.readingTask.done').waitFor();
 await sweep('plan');
 await tap('.readingTask .taskText');
 await loc('.sheet textarea').fill('想再讲一遍。');
 await page.setViewportSize({width:375,height:310});
 await check('reduced height');
 await save();
 await page.setViewportSize({width:390,height:844});
 await tap('nav [data-go=library]');
 await tap('[data-shelf=history]');
 await page.getByText('想再讲一遍。').waitFor();
 await tap('[data-session]');
 await loc('[name=time]').fill('18:15');
 await save();
 await loc('.agendaItem time').getByText(/18:15/).waitFor();
 await page.reload();
 await tap('nav [data-go=library]');
 await tap('[data-shelf=history]');
 await page.getByText('想再讲一遍。').waitFor();
 await tap('[data-story=create]');
 await sweep('creator');
 await loc('[name=name]').fill('小米');
 await loc('[name=theme]').selectOption('courage');
 await tap('.sheet .actions .primary');
 await loc('.spread .storyWords').waitFor();
 assert.match(await loc('.storyWords p').innerText(),/小米/);
 await sweep('story');
 await tap('[data-turn="1"]');
 assert.equal(await loc('#folio').inputValue(),'1');
 await shot('bridge');
 await page.keyboard.press('ArrowRight');
 assert.equal(await loc('#folio').inputValue(),'2');
 await shot('pair');
 await tap('[data-story=edit]');
 await loc('[name=copy]').fill('两位好朋友在海边一起看浪花。');
 await loc('[name=scene]').selectOption('5');
 await tap('.sheet .actions .primary');
 await loc('.storyWords p').getByText('两位好朋友在海边一起看浪花。').waitFor();
 await loc('#folio').selectOption('5');
 await loc('.reader aside').waitFor();
 await shot('lastPage');
 await tap('[data-story=arrange]');
 await tap('[data-preset="0"]');
 await save();
 await tap('nav [data-go=home]');
 await tap('.todayBooks [data-readbook]');
 await loc('#folio').selectOption('5');
 await tap('.reader [data-readcheck]');
 await closed();
 await page.reload();
 await tap('nav [data-go=library]');
 await tap('.shelf [data-readbook]');
 await loc('#folio').selectOption('2');
 assert.match(await loc('.storyWords p').innerText(),/两位好朋友/);
 await tap('.sheet [data-act=close]');
 await tap('[data-story=create]');
 await tap('[data-mode=custom]');
 await loc('[name=title]').fill('今天的故事');
 await loc('[name=source]').fill('彩虹升起来了。\n我们一起去看星星。');
 await loc('[name=hero][value="2"]').check();
 await tap('.sheet .actions .primary');
 await loc('.storyWords p').getByText('彩虹升起来了。').waitFor();
 assert.equal(await loc('#folio option').count(),2);
 await tap('[data-turn="1"]');
 await shot('custom');
 await tap('.sheet [data-act=close]');
 await sweep('bookShelf');
 assert.deepEqual(errors,[]);
});
