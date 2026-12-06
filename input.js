export async function microphone(hit,status,sensitivity){
  let stream,ctx,frame,closed=false;
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw Error('마이크를 사용하려면 HTTPS로 접속해 주세요.');
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    ctx=new AudioContext();await ctx.resume();
    const source=ctx.createMediaStreamSource(stream), analyzer=ctx.createAnalyser();
    analyzer.fftSize=1024;
    const filter=ctx.createBiquadFilter();filter.type='highpass';filter.frequency.value=650;filter.Q.value=.55;
    source.connect(filter).connect(analyzer);
    const data=new Float32Array(analyzer.fftSize),samples=[];
    const start=performance.now();let floor=.0015,previous=0,pending=null,last=-1000;
    status('2초 동안 조용히 기다려 주세요.');
    function loop(now){
      if(closed)return;
      analyzer.getFloatTimeDomainData(data);
      let energy=0,peak=0,high=0;
      for(let i=1;i<data.length;i++){energy+=data[i]**2;peak=Math.max(peak,Math.abs(data[i]));high+=(data[i]-data[i-1])**2;}
      const rms=Math.sqrt(energy/data.length),edge=high/(energy||1);
      if(now-start<2000)samples.push(rms);
      else{
        if(samples.length){samples.sort((a,b)=>a-b);floor=Math.max(.0007,samples[Math.floor(samples.length*.8)]);samples.length=0;status('박수를 쳐서 인식을 확인하세요.');}
        const limit=Math.max(.0035,floor*2.5)*2**((70-sensitivity())/32);
        if(!pending&&now-last>=110&&rms>limit&&rms>previous*1.3&&peak>rms*1.8&&edge>.1)pending={now};
        if(pending&&rms<Math.max(limit*.95,previous*.55)){if(now-pending.now<=115){last=now;hit();}pending=null;}
        if(pending&&now-pending.now>115)pending=null;
        if(!pending&&rms<limit)floor=floor*.998+rms*.002;
      }
      previous=rms;frame=requestAnimationFrame(loop);
    }
    frame=requestAnimationFrame(loop);
    return ()=>{closed=true;cancelAnimationFrame(frame);stream.getTracks().forEach(t=>t.stop());ctx.close();};
  }catch(e){stream?.getTracks().forEach(t=>t.stop());ctx?.close();throw e;}
}
export async function camera(video,hit,status){
  if(!navigator.mediaDevices?.getUserMedia)throw Error('카메라를 사용하려면 HTTPS로 접속해 주세요.');
  let stream,model,frame;
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{width:480,height:360,facingMode:'user'},audio:false});
    video.srcObject=stream;video.hidden=false;await video.play();
    status('손동작 모델을 불러오는 중이에요.');
    const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
    const {FilesetResolver,HandLandmarker}=await import(base+'/vision_bundle.mjs');
    model=await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(base+'/wasm'),{
      baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},runningMode:'VIDEO',numHands:2});
    let together=0,last=-1000,previous=0;
    function loop(now){
      if(now-previous>=45&&video.readyState>=2){
        previous=now;
        try{
          const hands=model.detectForVideo(video,now).landmarks;
          if(hands.length!==2)together=0;
          else{
            const distance=(a,b)=>Math.hypot((a.x-b.x)*video.videoWidth/video.videoHeight,a.y-b.y);
            const [a,b]=hands, scale=(distance(a[0],a[9])+distance(b[0],b[9]))/2;
            const gap=distance(a[9],b[9])/Math.max(scale,.012);
            if(gap<1.1&&!together)together=now;
            if(gap>1.65&&together){if(now-together<550&&now-last>=140){last=now;hit();}together=0;}
          }
        }catch{status('손동작을 분석하지 못했어요. 입력을 다시 켜 주세요.');return;}
      }
      frame=requestAnimationFrame(loop);
    }
    status('카메라 앞에서 양손을 모았다가 벌려 보세요.');frame=requestAnimationFrame(loop);
    return ()=>{cancelAnimationFrame(frame);model.close();stream.getTracks().forEach(t=>t.stop());video.srcObject=null;video.hidden=true;};
  }catch(e){model?.close();stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;video.hidden=true;throw e;}
}