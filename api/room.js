import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {randomBytes,createHash} from 'node:crypto';
import {reset,snapshot,clap,modes,LIMIT} from '../race.js';
const cache=new Map(),local=()=>process.env.SHEEP_LOCAL==='1';
const path=id=>'sheep-race/'+id+'.json';
const MAX_PLAYERS=60;
const inputId=(room,player)=>room.code+'/'+room.round+'/'+player.id;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
async function read(code){
  if(local())return cache.get(code);
  const blob=await get(path(code),{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
  if(blob?.statusCode===200)return {room:await new Response(blob.stream).json(),etag:blob.blob.etag};
}
async function write(code,room,etag){
  if(local()){
    if(cache.get(code)?.etag!==etag)return false;
    cache.set(code,{room:structuredClone(room),etag:randomBytes(8).toString('hex')});return true;
  }
  try{
    await put(path(code),JSON.stringify(room),{access:'private',addRandomSuffix:false,contentType:'application/json',...(etag?{allowOverwrite:true,ifMatch:etag}:{allowOverwrite:false})});
    return true;
  }catch(e){if(e instanceof BlobPreconditionFailedError||(!etag&&/already exists/i.test(e.message)))return false;throw e;}
}
async function record(room,player,body){
  if(!player)fail(403,'방에 먼저 참가해 주세요.');
  const received=Date.now(), elapsed=received-room.start;
  if(room.start===null||body.round!==room.round||room.finalAt!=null||elapsed<0||elapsed>=LIMIT)return snapshot(room,received);
  if(!Array.isArray(body.hits)||body.hits.length>12)fail(400,'박수 입력을 확인해 주세요.');
  const id=inputId(room,player);
  for(let attempt=0;attempt<5;attempt++){
    const entry=await read(id);
    const current=entry?.room?{...entry.room}:{...player};
    const preceding=current.seq;
    for(const hit of body.hits){
      if(!Number.isSafeInteger(hit?.seq)||hit.seq<=current.seq||!Number.isFinite(hit.time))continue;
      current.seq=hit.seq;
      const stamp=Math.min(hit.time,elapsed);
      if(stamp>=Math.max(current.time,elapsed-3800,0))clap(current,stamp);
    }
    const {key,...data}=current;
    if(current.seq===preceding||await write(id,data,entry?.etag)){
      return {...snapshot(room,Date.now()),accepted:{id:player.id,seq:current.seq,count:current.count}};
    }
    await wait(20+Math.random()*80);
  }
  fail(503,'박수 입력을 다시 전송하고 있어요.');
}
async function collect(room){
  const inputs=await Promise.all(room.players.map(p=>read(inputId(room,p))));
  room.players=room.players.map((p,i)=>inputs[i]?.room?{...p,...inputs[i].room}:p);
  room.updated=Date.now();
  const publicState=snapshot({...room,code:''},room.updated);
  if(publicState.phase==='done'){
    const finish=Math.min(LIMIT,...publicState.players.map(p=>p.finish??LIMIT));
    room.finalAt=room.start+finish;
  }
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{
    if(req.query.health==='1')return res.json({configured:local()||!!process.env.BLOB_READ_WRITE_TOKEN});
    if(!['GET','POST'].includes(req.method))fail(405,'지원하지 않는 요청이에요.');
    const body=req.body??{}, {op}=body;
    let key;
    if(req.method==='POST'){
      if(typeof body.key!=='string'||!/^[a-f0-9-]{36}$/i.test(body.key))fail(400,'세션 키가 올바르지 않아요.');
      key=createHash('sha256').update(body.key).digest('hex');
      if(op==='create'){
        if(!Object.hasOwn(modes,body.mode))fail(400,'입력 방식을 선택해 주세요.');
        for(let i=0;i<4;i++){
          const code=randomBytes(3).toString('hex').toUpperCase();
          const room={code,host:key,mode:body.mode,created:Date.now(),round:0,start:null,players:[]};
          if(await write(code,room))return res.json(snapshot(room,Date.now()));
        }
        fail(503,'방을 다시 만들어 주세요.');
      }
    }
    const code=req.method==='GET'?req.query.code:body.code;
    if(!/^[A-F0-9]{6}$/.test(code??''))fail(400,'6자리 방 코드를 확인해 주세요.');
    for(let attempt=0;attempt<26;attempt++){
      const entry=await read(code);
      if(!entry||Date.now()-entry.room.created>28800000)fail(404,'방을 찾을 수 없거나 이용 시간이 끝났어요.');
      const room=structuredClone(entry.room),now=Date.now(), player=room.players.find(p=>p.key===key);
      const response=()=>res.json({...snapshot(room,Date.now()),me:room.players.find(p=>p.key===key)?.id});
      if(req.method==='GET')return response();
      if(op==='clap')return res.json(await record(room,player,body));
      if(op==='tick'){
        const fallback=player?.id===room.players[0]?.id&&now-(room.updated??room.start)>3800;
        if(room.host!==key&&!fallback)return response();
        if(room.start===null||now<room.start||room.finalAt!=null)return response();
        if(now-(room.updated??0)<550)return response();
        await collect(room);
        if(await write(code,room,entry.etag))return response();
        continue;
      }
      if(op==='join'){
        if(player)return response();
        if(room.start!==null||room.players.length>=MAX_PLAYERS)fail(409,'지금은 참가할 수 없어요.');
        const name=typeof body.name==='string'?body.name.trim():'';
        if(!name||[...name].length>14||room.players.some(p=>p.name===name))fail(400,'사용 가능한 닉네임을 입력해 주세요.');
        const p={key,id:randomBytes(8).toString('hex'),name,skin:Number.isInteger(body.skin)&&body.skin>=0&&body.skin<8?body.skin:0,ready:false};
        reset(p);room.players.push(p);
      }else if(op==='ready'){
        if(!player||room.start!==null)fail(409,'대기실에서 준비할 수 있어요.');
        player.ready=!!body.ready;
      }else if(op==='start'||op==='reset'){
        if(room.host!==key)fail(403,'진행자만 사용할 수 있어요.');
        if(op==='start'&&(room.start!==null||room.players.length<2||room.players.some(p=>!p.ready)))fail(409,'두 명 이상 참가하고 모두 준비해야 출발해요.');
        room.start=op==='start'?now+3000:null;room.round++;
        room.updated=now;room.finalAt=null;
        room.players.forEach(p=>{reset(p);if(op==='reset')p.ready=false;});
      }else fail(400,'지원하지 않는 요청이에요.');
      if(await write(code,room,entry.etag))return response();
      await wait(30+Math.random()*230+attempt*13);
    }
    fail(503,'동시 입력이 많아요. 잠시 후 다시 시도해 주세요.');
  }catch(e){if(!e.status)console.error(e.name,e.message);return res.status(e.status??500).json({error:e.status?e.message:'방 서버에 연결하지 못했어요.'});}
}