export const modes={audio:'마이크 박수',motion:'카메라 동작',both:'소리 + 동작',touch:'터치'};
export const sheep=['열정양','천재양','황금양','멋쟁이양','근육양','졸리양','행운양','복덩이양'];
export const LIMIT=30000,GAP=110;
export function reset(p){Object.assign(p,{distance:0,speed:0,time:0,finish:null,count:0,combo:0,best:0,last:-1e6,seq:0});}
export function advance(p,time){
  if(p.finish!==null||time<=p.time)return;
  const decay=1.75,dt=(time-p.time)/1000;
  const traveled=p.speed*(-Math.expm1(-decay*dt))/decay;
  if(p.distance+traveled>=100){
    p.finish=p.time-1000*Math.log1p(-(100-p.distance)*decay/p.speed)/decay;
    p.distance=100;p.speed=0;
  }else{p.distance+=traveled;p.speed*=Math.exp(-decay*dt);}
  p.time=time;
}
export function clap(p,time){
  if(time<p.last+GAP||p.finish!==null)return false;
  advance(p,time);
  if(p.finish!==null)return false;
  p.combo=time-p.last<=650?p.combo+1:1;
  p.count++;p.last=time;p.best=Math.max(p.best,p.combo);
  p.speed=Math.min(17,p.speed+3.1*(p.combo>=20?1.65:p.combo>=10?1.4:p.combo>=5?1.18:1));
  return true;
}
export const ranked=players=>[...players].sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.distance-a.distance||b.count-a.count||a.id.localeCompare(b.id));
export function snapshot(room,now){
  const time=Math.max(0,Math.min(LIMIT,(room.finalAt??now)-(room.start??now)));
  const predict=t=>room.players.map(({key,...p})=>{advance(p,t);return p;});
  let players=predict(time);
  const finish=ranked(players)[0]?.finish;
  if(finish!=null)players=predict(finish);
  return {code:room.code,mode:room.mode,start:room.start,round:room.round,now,players,updated:room.updated??null,
    phase:room.start===null?'lobby':now<room.start?'countdown':(room.finalAt!=null||(!room.code&&(time>=LIMIT||finish!=null)))?'done':'race'};
}