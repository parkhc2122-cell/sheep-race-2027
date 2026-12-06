import {modes,sheep,reset,clap,snapshot,ranked,LIMIT,GAP,advance} from './race.js';
import {microphone,camera} from './input.js';
import {render,drawSheep} from './art.js';
const $=id=>document.getElementById(id), show=(id,on)=>{$(id).hidden=!on;};
const notice=msg=>{$('notice').textContent=msg;};
const signal=msg=>{$('signal').textContent=msg;};
const option=(el,label,value)=>el.add(new Option(label,value));
Object.entries(modes).forEach(([key,label])=>option($('mode'),label,key));
sheep.forEach((name,i)=>option($('skin'),name,i));
let code=new URLSearchParams(location.search).get('room')?.toUpperCase()??'';
let host=false,me='',joined=false,state=null,solo=null,offset=0,queue=[],seq=0,round=-1,lastHit=-Infinity,network=false;
let pendingHits=[], sent=0, lastTick=0, fullscreenFallback=false;
let activeMode='',stops=[],sound=false,music=false,audio,finishedAt=0,resultRound=-1,lastTime='',lastRoster='',inputStamp=0;
const displays=new Map();
const storage='sheep-race:';
const auth=()=>sessionStorage.getItem(storage+'key')??(sessionStorage.setItem(storage+'key',crypto.randomUUID()),sessionStorage.getItem(storage+'key'));
const clock=()=>Date.now()+offset;
function tone(hz=480,duration=.085,vol=.08,type='sine'){
  if(!audio||audio.state!=='running')return;
  const wave=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  wave.type=type;wave.frequency.value=hz;gain.gain.setValueAtTime(vol,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  wave.connect(gain).connect(audio.destination);wave.start(now);wave.stop(now+duration);
}
function toggle(id,flag){
  const name=id==='sound'?'효과음':'음악';
  $(id).textContent=name+(flag?' 켬':' 끔');$(id).setAttribute('aria-pressed',flag);
  if(flag){audio??=new AudioContext();audio.resume();}
}
$('sound').onclick=()=>toggle('sound',sound=!sound);
$('music').onclick=()=>toggle('music',music=!music);
let note=0;
setInterval(()=>{if(music)tone([262,330,392,523,392,330,294,349][note++%8],.25,.027,'triangle');},320);
function fullscreenLabel(){
  const on=!!document.fullscreenElement||fullscreenFallback;
  document.body.classList.toggle('fullscreen',on);
  $('full').textContent=on?'전체 화면 종료':'전체 화면';
  $('full').setAttribute('aria-pressed',on);
}
$('full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(fullscreenFallback)fullscreenFallback=false;
  else try{await document.documentElement.requestFullscreen();}catch{fullscreenFallback=true;}
  fullscreenLabel();
};
document.addEventListener('fullscreenchange',fullscreenLabel);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&fullscreenFallback){fullscreenFallback=false;fullscreenLabel();}});
async function api(op,body={}){
  const start=Date.now(), read=op==='read';
  const res=await fetch('./api/room'+(read?'?code='+encodeURIComponent(body.code??code):''),read?{cache:'no-store'}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,key:auth(),op,...body})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(data.error??'게임방 서버에 연결하지 못했어요.');
  const end=Date.now();
  if(read&&end-start<1000)offset=data.now-(start+end)/2;
  return data;
}
function enter(data,isHost=false){
  code=data.code;host=isHost;sessionStorage.setItem(storage+'host:'+code,String(host));
  me=sessionStorage.getItem(storage+'player:'+code)??'';joined=Boolean(me);
  history.replaceState(null,'','?room='+encodeURIComponent(code));setState(data);
  const link=new URL(location.href);link.hash='';
  const qr=window.qrcode(0,'M');qr.addData(link.href);qr.make();
  const image=new Image(170,170);image.alt='게임방 '+code+' 참가 QR코드';image.src=qr.createDataURL(5,20);
  $('qr').replaceChildren(image);
  $('copy').onclick=()=>navigator.clipboard.writeText(link.href).then(()=>notice('참가 링크를 복사했어요.')).catch(()=>notice(link.href));
}
function setState(data){
  if(state?.code===data.code&&(data.round<state.round||(data.round===state.round&&data.now<state.now)))return;
  if(data.round!==round){queue=[];pendingHits=[];seq=0;sent=0;lastTick=0;round=data.round;displays.clear();finishedAt=0;resultRound=-1;}
  if(data.me){me=data.me;joined=true;sessionStorage.setItem(storage+'player:'+data.code,me);}
  state=data;
}
const safe=fn=>async event=>{event?.preventDefault();const button=event?.currentTarget?.matches('button')?event.currentTarget:null;
  if(button)button.disabled=true;
  try{notice('');await fn();}catch(e){notice(e.message);}finally{if(button)button.disabled=false;}};
$('begin').onclick=()=>{$('setup').scrollIntoView({behavior:'smooth'});$('mode').focus({preventScroll:true});};
$('create').onclick=safe(async()=>enter(await api('create',{mode:$('mode').value}),true));
$('joinform').onsubmit=safe(async()=>enter(await api('read',{code:$('code').value.trim().toUpperCase()})));
$('profile').onsubmit=safe(async()=>setState(await api('join',{name:$('nickname').value,skin:Number($('skin').value)})));
$('ready').onclick=safe(async()=>{
  const player=state.players.find(p=>p.id===me);
  if(!player.ready&&state.mode!=='touch'&&activeMode!==state.mode)throw Error('입력 켜기 / 테스트로 먼저 장치를 연결해 주세요.');
  setState(await api('ready',{ready:!player.ready}));
});
$('start').onclick=safe(async()=>setState(await api('start')));
$('reset').onclick=safe(async()=>setState(await api('reset')));
function practice(){
  const p={id:'solo',name:'나',skin:Number($('skin').value),ready:true};reset(p);
  me=p.id;offset=0;host=false;code='';
  solo={code:'',players:[p],mode:$('mode').value,start:Date.now()+3000,round:round+1};
  setState(snapshot(solo,Date.now()));
}
$('practice').onclick=()=>{
  practice();
  if(state.mode!=='touch'){solo.start=null;setState(snapshot(solo,Date.now()));}
};
$('again').onclick=safe(async()=>{
  if(solo){solo.start=Date.now()+3000;solo.round++;reset(solo.players[0]);setState(snapshot(solo,Date.now()));}
  else if(host)setState(await api('reset'));
  else notice('진행자가 대기실을 열면 다시 준비할 수 있어요.');
});
function input(){
  const now=performance.now();inputStamp=now;
  if(now-lastHit<GAP)return;
  lastHit=now;signal('박수 인식 ✓');
  if(state?.phase!=='race')return;
  const time=clock()-state.start;
  if(time<0||time>=LIMIT)return;
  if(sound)tone(540+((seq%5)*65),.09,.055,'triangle');
  if(solo)clap(solo.players[0],time);
  else if(joined){
    const hit={seq:++seq,time};queue.push(hit);pendingHits.push(hit);
    if(queue.length>32)queue.shift();
    sync();
  }
}
$('tap').onpointerdown=e=>{e.preventDefault();if(state?.mode==='touch')input();};
$('tap').onclick=e=>{if(e.detail===0&&state?.mode==='touch')input();};
$('sensor').onclick=safe(async()=>{
  const mode=state.mode;
  stops.forEach(stop=>stop());stops=[];activeMode='';
  if(mode==='touch'){signal('터치 입력을 사용할 수 있어요.');return;}
  let soundAt=-Infinity,motionAt=-Infinity;
  const detected=type=>{
    const t=performance.now();
    if(type==='audio')soundAt=t;else motionAt=t;
    if(mode!=='both'||Math.abs(soundAt-motionAt)<=460){soundAt=motionAt=-Infinity;input();}
  };
  try{
    if(mode!=='motion')stops.push(await microphone(()=>detected('audio'),signal,()=>+$('gain').value));
    if(mode==='audio')await new Promise(resolve=>setTimeout(resolve,2000));
    if(mode!=='audio')stops.push(await camera($('camera'),()=>detected('motion'),signal));
    activeMode=mode;
  }catch(e){
    stops.forEach(stop=>stop());stops=[];
    throw Error(e.name==='NotAllowedError'?'마이크 또는 카메라 권한을 허용한 뒤 다시 시도해 주세요. 연습은 첫 화면에서 터치 방식으로도 할 수 있어요.':e.message);
  }
});
async function sync(){
  if(!code||!state||solo||network)return;
  network=true;
  const batch=queue.splice(0,12), sentRound=round;
  try{
    const fallback=me&&state.players[0]?.id===me&&clock()-(state.updated??state.start)>4000;
    const tick=state.phase==='race'&&(host||fallback)&&Date.now()-lastTick>650;
    if(tick&&!batch.length)lastTick=Date.now();
    const data=batch.length?await api('clap',{hits:batch,round:sentRound}):tick?await api('tick'):await api('read');
    if(data.accepted&&data.round===round)sent=Math.max(sent,data.accepted.seq);
    setState(data);if($('notice').textContent.startsWith('연결 복구 중'))notice('');
  }catch(e){
    if(batch.length&&round===sentRound)queue.unshift(...batch.filter(hit=>hit.seq>sent&&clock()-state.start-hit.time<3500));
    notice('연결 복구 중 · '+e.message);
  }finally{network=false;}
}
setInterval(sync,520);
function fillResult(players){
  $('podium').replaceChildren();$('standings').replaceChildren();
  players.slice(0,3).forEach((p,i)=>{
    const card=document.createElement('div');card.className='medal';card.textContent=['🥇','🥈','🥉'][i]+' '+p.name;
    const canvas=document.createElement('canvas');canvas.width=150;canvas.height=100;card.append(canvas);
    $('podium').append(card);
  });
  players.forEach((p,i)=>{
    const row=document.createElement('div');row.className='standrow';
    const name=document.createElement('strong'),stats=document.createElement('span');
    name.textContent=(i+1)+'위 '+p.name+' · '+sheep[p.skin];
    stats.textContent=p.distance.toFixed(1)+'m · 박수 '+p.count+'회 · 최대 '+p.best+'콤보 · '+(p.finish==null?'미완주':(p.finish/1000).toFixed(2)+'초 완주');
    row.append(name,stats);$('standings').append(row);
  });
}
function frame(t){
  requestAnimationFrame(frame);
  if(solo)setState(snapshot(solo,Date.now()));
  if(!state){render($('hero'),[],null,t/70,true);return;}
  const {phase,players,start,mode}=state, rank=ranked(players), leader=rank[0];
  const officialPlayer=players.find(p=>p.id===me);
  let player=officialPlayer;
  if(!solo&&officialPlayer&&phase==='race'){
    pendingHits=pendingHits.filter(hit=>hit.seq>officialPlayer.seq&&clock()-start-hit.time<4000);
    if(pendingHits.length){
      player={...officialPlayer};
      for(const hit of pendingHits)clap(player,Math.max(player.time+(hit.seq-officialPlayer.seq)*GAP,hit.time));
    }
  }
  const remain=Math.max(0,LIMIT-(clock()-start));
  if(phase==='done'&&!finishedAt){
    finishedAt=t;
    if(sound)[392,523,659,784].forEach((hz,i)=>setTimeout(()=>tone(hz,.35,.10,'triangle'),i*110));
  }
  const done=phase==='done'&&t-finishedAt>900;
  show('home',false);show('lobby',phase==='lobby');show('race',phase!=='lobby'&&!done);show('result',done);
  show('input',!done&&(joined||solo)&&(mode!=='touch'||(joined&&phase==='lobby')));
  show('sensor',mode!=='touch');
  show('gainlabel',mode!=='motion'&&mode!=='touch');
  show('reset',host&&phase!=='lobby'&&!done);
  $('race').classList.toggle('hit',t-inputStamp<170&&inputStamp>0);
  if(phase==='lobby'){
    $('roominfo').textContent=(solo?'혼자 연습하기':'방 '+code)+' · '+modes[mode];
    show('invite',host);show('profile',!host&&!joined&&!solo);show('ready',joined&&!!player);
    $('ready').disabled=!player?.ready&&mode!=='touch'&&activeMode!==mode;
    if($('input').parentElement!==$('lobby'))$('lobby').append($('input'));
    $('playercount').textContent=players.length+'/60';show('start',host||!!solo);
    if(solo){$('start').onclick=()=>{if(activeMode!==mode){notice('입력 켜기 / 테스트로 장치를 먼저 연결해 주세요.');return;}solo.start=Date.now()+3000;};}
    $('ready').textContent=player?.ready?'준비 취소':'준비 완료';
    const roster=JSON.stringify(players.map(p=>[p.name,p.skin,p.ready]));
    if(roster!==lastRoster){lastRoster=roster;$('people').replaceChildren();players.forEach(p=>{const li=document.createElement('li');li.textContent=p.name+' · '+sheep[p.skin]+' · '+(p.ready?'준비 완료':'대기 중');$('people').append(li);});}
    return;
  }
  if(!done&&$('input').parentElement!==$('race'))$('race').append($('input'));
  show('ready',phase==='lobby'&&joined&&!!player);
  if(done){
    if(resultRound!==round){resultRound=round;fillResult(rank);}
    $('podium').querySelectorAll('canvas').forEach((canvas,i)=>{
      const c=canvas.getContext('2d');c.clearRect(0,0,150,100);drawSheep(c,74,58,1.05,rank[i].skin,t/75,6,i===0?20:0);
      for(let j=0;j<23;j++){c.fillStyle=['#df4c45','#8a65d2','#e5ab29','#33a87a'][j%4];c.fillRect(j*43%150,(j*19+t*.04)%100,4,5);}
    });
    return;
  }
  const count=phase==='countdown'?Math.max(1,Math.ceil((start-clock())/1000)):'';
  $('countdown').textContent=count|| (phase==='done'?'결승!':clock()-start<450?'출발!':'');
  if(sound&&count&&count!==lastTime)tone(330, .16,.10);
  lastTime=count;
  const finish=leader?.finish;
  $('timer').textContent=(phase==='countdown'?30:phase==='done'?Math.max(0,(LIMIT-(finish??LIMIT))/1000):remain/1000).toFixed(1)+'초';
  $('leader').textContent=leader?'👑 '+leader.name+' 선두':'';
  const combo=player&&clock()-start-player.last<=650?player.combo:0;
  $('stats').textContent=player?'박수 '+player.count+'회 · '+combo+'콤보'+(combo>=20?' · 황금양 모드':combo>=10?' · 슈퍼 부스터':combo>=5?' · 스피드 업':''):
    rank.slice(0,3).map((p,i)=>(i+1)+'위 '+p.name+' '+p.distance.toFixed(1)+'m').join(' · ');
  $('boost').value=combo;
  $('race').classList.toggle('large-field',players.length>8);
  const standings=players.length>8?rank.map((p,i)=>(i+1)+'위 '+p.name+' '+p.distance.toFixed(1)+'m'):[];
  const boardKey=standings.join('|');
  if($('liveboard').dataset.key!==boardKey){
    $('liveboard').dataset.key=boardKey;
    $('liveboard').replaceChildren(...standings.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
  }
  show('tap',phase==='race'&&mode==='touch'&&(joined||!!solo));
  $('tap').style.filter=t-inputStamp<160?'brightness(1.25)':'';
  $('cheer').textContent=rank.length>1&&rank.at(-1)?.id===me?'괜찮아, 뒤에서부터 바람을 가르는 중이야!':'';
  const featured=players.length<=8?players:rank.slice(0,player&&!rank.slice(0,8).some(p=>p.id===me)?7:8);
  if(players.length>8&&player&&!featured.some(p=>p.id===me))featured.push(player);
  const animated=featured.map(entry=>{
    const p=entry.id===me&&player?player:entry;
    const predicted={...p};
    if(phase==='race')advance(predicted,Math.max(p.time,Math.min(LIMIT,clock()-start,p.time+850)));
    const current=displays.get(p.id)??p.distance;
    const display=current+(predicted.distance-current)*(phase==='done'?.08:.19);
    displays.set(p.id,display);
    return {...p,speed:predicted.speed,display,combo:clock()-start-p.last<650?p.combo:0};
  });
  if(sound&&phase==='race'&&players.some(p=>p.speed>2)&&Math.floor(t/135)!==Math.floor((t-17)/135)&&Math.floor(t/135)!==frame.step){frame.step=Math.floor(t/135);tone(115,.033,.023,'triangle');}
  render($('track'),animated,leader?.id,t/(phase==='done'?170:60));
}
requestAnimationFrame(frame);
if(code){
  $('code').value=code;
  api('read').then(data=>enter(data,sessionStorage.getItem(storage+'host:'+code)==='true')).catch(e=>{notice(e.message);code='';});
}
