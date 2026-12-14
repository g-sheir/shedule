// Optional browser regression suite. Runs against a fresh, isolated local test database.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {developmentServer} from '../server/local.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const screens=[[320,568],[375,667],[390,844],[430,932],[568,320],[844,390],[768,1024],[800,1000],[820,1180],[915,412],[960,1024],[1024,768],[1366,900]];

test('responsive layouts and shared reading journey', {timeout:120000}, async t=>{
 const dir=await mkdtemp(join(tmpdir(),'bud-mobile-'));
 const app=developmentServer(dir);
 t.after(async()=>{await new Promise(resolve=>app.close(resolve));await rm(dir,{recursive:true,force:true})});
 app.listen(0,'127.0.0.1');
 await once(app,'listening');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(5000);
 const loc=s=>page.locator(s);
 const tap=s=>loc(s).first().tap();
 const closed=()=>loc('dialog').waitFor({state:'hidden'});
 const save=async()=>{await tap('dialog .actions .primary');await closed()};
 const check=async (label)=>{
   const issues=await page.evaluate(()=>{
     const issues=[];
     if(document.documentElement.scrollWidth>innerWidth+1)issues.push('document overflow');
     for(const el of document.querySelectorAll('dialog[open],dialog[open] .inner, .panel,nav,.shelf,.readingBanner,.hero>div,.bar,.task,.actions')){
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
 await page.goto('http://127.0.0.1:'+app.address().port);
 await loc('.welcome').waitFor();
 await sweep('home');
 await tap('.hero .primary');
 assert.equal(await loc('#camera').getAttribute('capture'),'environment');
 await sweep('entry');
 await tap('dialog [data-act=close]');
 await tap('nav [data-go=library]');
 await sweep('emptyShelf');
 await tap('[data-library=schedule]');
 await loc('[name=title]').fill('小熊的月亮');
 await tap('dialog .actions .primary');
 await loc('#preview').waitFor();
 await tap('dialog [data-act=close]');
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
 await loc('dialog textarea').fill('想再讲一遍。');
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
 assert.deepEqual(errors,[]);
});
