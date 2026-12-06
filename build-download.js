import {readFile,writeFile,mkdir} from 'node:fs/promises';

const source=path=>readFile(new URL(path,import.meta.url),'utf8');
const host='https://sheep-race-2027.vercel.app/';
const [index,css,...modules]=await Promise.all(
  ['index.html','style.css','race.js','input.js','art.js','app.js'].map(source)
);
const code=modules.map(text=>text.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'')).join('\n');
const app=code
  .replace("$('create').onclick=safe(async()=>enter(await api('create',{mode:$('mode').value}),true));",
    "$('create').onclick=()=>{location.href="+JSON.stringify(host)+";};")
  .replace("$('joinform').onsubmit=safe(async()=>enter(await api('read',{code:$('code').value.trim().toUpperCase()})));",
    "$('joinform').onsubmit=event=>{event.preventDefault();location.href="+JSON.stringify(host+'?room=')+"+encodeURIComponent($('code').value.trim().toUpperCase());};");
const html=index
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>')
  .replace('href="./" class="brand"','href="" class="brand"')
  .replace(/<a class="download"[^>]*>[^<]*<\/a>/,'')
  .replace('게임방 만들기</button>','온라인에서 게임방 만들기</button>')
  .replace('<script src="./vendor/qrcode.js"></script><script type="module" src="./app.js"></script>',
    ()=>'<script type="module">'+app+"\n$('mode').value='touch';\n</script>");
await mkdir(new URL('./download/',import.meta.url),{recursive:true});
await writeFile(new URL('./download/sheep-race-2027.html',import.meta.url),html);