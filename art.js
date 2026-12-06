const palette=['#ed4d40','#4a92cb','#e6a837','#293e58','#e87453','#a375d0','#3eaa70','#dd4c76'];
const oval=(c,x,y,a,b,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill();};
function puff(c,x,y,r,gold){
  const g=c.createRadialGradient(x-r*.3,y-r*.45,1,x,y,r);
  g.addColorStop(0,gold?'#fff3a8':'#fffdf7');g.addColorStop(1,gold?'#d18a22':'#b7abb4');
  oval(c,x,y,r,r*.94,g);
}
export function drawSheep(c,x,y,size,skin,t=0,speed=0,combo=0){
  c.save();c.translate(x,y);c.scale(size,size);
  oval(c,0,23,39,8,'#44395844');
  const moving=Math.min(1,speed/5), bounce=Math.abs(Math.sin(t))*5*moving;
  c.translate(0,-bounce);
  if(combo>=10){
    for(let i=0;i<5;i++){const d=(t*5+i*9)%45;oval(c,-38-d,8+i*3-d*.15,10-d*.12,3,['#ff6c39','#ffcf4d','#69dce4','#ad82f7','#ff7cae'][i]);}
  }
  for(let i=0;i<4;i++){
    c.save();c.translate(-25+i*13,10);c.rotate(Math.sin(t+i*2)*moving*.85);
    oval(c,0,8,4,12,'#5c3c45');oval(c,1,17,5,4,'#2e2939');c.restore();
  }
  const gold=skin===2||combo>=20;
  oval(c,-10,-4,33+(skin===4?7:0),25,gold?'#bd7a2b':'#bcb0ad');
  const puffs=[[-32,0,13],[-27,-14,16],[-12,-21,17],[5,-19,16],[13,-5,15],[-27,12,12],[-12,12,15],[3,10,15],[-12,-3,19]];
  puffs.forEach(([a,b,r],i)=>puff(c,a,b+Math.sin(t+i)*moving*1.5,r,gold));
  if(skin===5){oval(c,-14,6,24,13,palette[skin]);for(let i=0;i<4;i++)oval(c,-29+i*9,7,2,2,'#f8eaff');}
  oval(c,21,-12,21,20,'#68404a');oval(c,34,-16,13,6,'#a25c6b');oval(c,13,-21,8,5,'#8d5263');
  const face=c.createLinearGradient(16,-26,39,7);face.addColorStop(0,'#a16e70');face.addColorStop(1,'#62404d');
  oval(c,24,-8,18,16,face);oval(c,34,1,10,6,'#bb7a85');oval(c,37,0,3,2,'#563340');
  puff(c,18,-26,10,gold);puff(c,28,-26,9,gold);
  if(skin===0||skin===5){c.fillStyle=palette[skin];c.fillRect(11,-25,26,6);if(skin===5){c.beginPath();c.moveTo(12,-24);c.lineTo(20,-45);c.lineTo(37,-24);c.fill();puff(c,20,-45,4,false);}}
  if(skin===1||skin===3){c.strokeStyle='#283047';c.lineWidth=2;c.beginPath();c.moveTo(18,-10);c.lineTo(37,-10);c.stroke();for(const a of [20,33]){if(skin===3)oval(c,a,-10,7,4,'#20263d');else{c.beginPath();c.arc(a,-10,6,0,7);c.stroke();}}}
  if(skin!==3)for(const a of [21,34]){oval(c,a,-10,2.7,skin===5?1:4,'#271f32');oval(c,a+.5,-11.5,1,1,'white');}
  if(skin===6)for(let i=0;i<4;i++)oval(c,13+(i%2)*5,-29+Math.floor(i/2)*5,4,4,palette[6]);
  if(skin===7){oval(c,8,9,9,10,palette[7]);c.fillStyle='#ffda76';c.fillRect(2,1,12,4);}
  c.restore();
}
function field(c,w,h){
  const sky=c.createLinearGradient(0,0,0,h*.55);sky.addColorStop(0,'#49ace8');sky.addColorStop(1,'#d9f5ed');c.fillStyle=sky;c.fillRect(0,0,w,h);
  oval(c,w*.79,h*.13,32,32,'#fff2a6');
  for(let i=0;i<6;i++){const x=i*w*.21,y=h*(.10+(i%3)*.046);for(let j=0;j<4;j++)oval(c,x+j*25,y+Math.abs(j-1)*5,26,14,'#ffffffdd');}
  oval(c,w*.18,h*.48,w*.54,h*.24,'#8bc971');oval(c,w*.86,h*.53,w*.54,h*.27,'#6bb76c');oval(c,w*.47,h*.62,w*.73,h*.28,'#a2d477');
  c.fillStyle='#97ce6e';c.fillRect(0,h*.42,w,h*.58);
  c.fillStyle='#ffffcc';for(let i=0;i<62;i++)oval(c,(i*97)%w,h*.45+(i*37)%Math.floor(h*.55),2,1.5,i%3?'#dfef9b':'#fff7d6');
  c.fillStyle='#fff1c1';c.fillRect(w*.86,h*.23,17,h*.15);
  c.save();c.translate(w*.866,h*.24);c.rotate(.45);for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.fillStyle='#fff6dc';c.fillRect(1,-5,37,10);}c.restore();
  c.fillStyle='#9c6042';for(let i=0;i<w;i+=47)c.fillRect(i,h*.38,5,h*.08);
  c.fillRect(0,h*.40,w,4);c.fillRect(0,h*.43,w,4);
  for(let i=0;i<20;i++){const x=i*w/19,y=h*.06+Math.sin(i/19*Math.PI)*h*.085;c.fillStyle=i%2?'#ed513f':'#ffc334';c.beginPath();c.moveTo(x,y);c.lineTo(x+17,y+2);c.lineTo(x+7,y+21);c.fill();}
}
export function render(canvas,players,leader,t,hero=false){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  field(c,w,h);
  if(hero){
    oval(c,w*.52,h*.76,w*.41,h*.16,'#dfac7c');
    drawSheep(c,w*.27,h*.69,1.45,1,t,6);
    drawSheep(c,w*.74,h*.67,1.5,2,t+2,6,12);
    drawSheep(c,w*.49,h*.75,2.75,0,t+1,6);
    return;
  }
  const line=Math.min(80,h*.64/Math.max(players.length,1)),top=h*.32,start=w*.09,finish=w*.92;
  for(let i=0;i<players.length;i++){
    const p=players[i],y=top+i*line;
    c.fillStyle=i%2?'#d59f78':'#e1b28a';c.fillRect(w*.025,y,w*.95,line-2);
    for(let j=0;j<8;j++){c.fillStyle=j%2?'#253650':'#fff7e7';c.fillRect(finish,y+j*line/8,11,line/8);c.fillStyle=j%2?'#fff7e7':'#253650';c.fillRect(finish+11,y+j*line/8,11,line/8);}
    const x=start+(finish-start)*p.display/100, size=Math.min(.81,line/55);
    drawSheep(c,x,y+line*.59,size,p.skin,t+i,p.speed,p.combo);
    c.font='bold '+Math.min(22,line*.29)+'px system-ui';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#fff8e5';c.fillStyle='#253650';
    const label=(p.id===leader?'👑 ':'')+p.name+' '+p.display.toFixed(1)+'m';
    const lx=Math.max(101,Math.min(w-101,x));
    c.strokeText(label,lx,y+line*.23,202);c.fillText(label,lx,y+line*.23,202);
  }
}