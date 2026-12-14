import {existsSync} from "node:fs";
import {readFile,writeFile,cp,mkdir} from 'node:fs/promises';
const files={'story-view.js':'text/javascript; charset=utf-8','friends.webp':'image/webp','landscapes.webp':'image/webp','library.js':'text/javascript; charset=utf-8','index.html':'text/html; charset=utf-8','cloud.js':'text/javascript; charset=utf-8','app.js':'text/javascript; charset=utf-8','style.css':'text/css; charset=utf-8','spring.png':'image/png','bud.svg':'image/svg+xml'};
const assets={};
for(const [name,type] of Object.entries(files)){
 const data=await readFile('client/'+name);
 assets['/'+name]=[type,data.toString(type.startsWith('image/')&&type!=='image/svg+xml'?'base64':'utf8')];
}
const source=(await readFile('server/index.js','utf8'))+'\n'+(await readFile('server/stories.js','utf8'));
await mkdir('dist/server',{recursive:true});
await cp('drizzle','dist/drizzle',{recursive:true});
if (existsSync('.openai/hosting.json')) await cp('.openai/hosting.json','dist/.openai/hosting.json');
await writeFile('dist/server/index.js',source+'\nconst assets='+JSON.stringify(assets)+';\n');
