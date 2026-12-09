import {loadModels,landmarks,describe} from './face.mjs';
import {referencePhoto} from './photo.mjs';
import {Blinks,eyeRatio} from './blink.mjs';
const el=id=>document.getElementById(id),video=document.querySelector('video');
const status=msg=>el('status').textContent=msg;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let generation=0,stream;
function stop(){generation++;stream?.getTracks().forEach(t=>t.stop());stream=null;}
async function submit(body){
 const origin=window.Capacitor?.isNativePlatform?.() ? localStorage.getItem('panelOrigin') : location.origin;
 const response=await fetch(new URL('/api/punch',origin),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:'Falha ao verificar o ponto.');
 if(data.verified!==true)throw new Error('O rosto não corresponde à foto do cadastro.');
 return data;
}
async function start(){
 stop();
 const run=generation,secret=localStorage.getItem('terminal');
 el('pair').hidden=!!secret;el('scanner').hidden=!secret;el('unlink').hidden=!secret;el('retry').hidden=true;
 if(window.Capacitor?.isNativePlatform?.() && secret && !localStorage.getItem('panelOrigin')){
  el('pair').hidden=false;el('scanner').hidden=true;
  status('Atualização do terminal. Informe o endereço HTTPS do painel para usar a chave já vinculada.');
  el('address').hidden=false;return;
 }
 if(!secret)return;
 try{
  status('Abrindo câmera frontal…');
  const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:480},height:{ideal:640}}});
  if(run!==generation){media.getTracks().forEach(t=>t.stop());return;}
  stream=media;video.srcObject=stream;await video.play();await loadModels();
  const blink=new Blinks();
  const frame=document.createElement('canvas');
  const context=frame.getContext('2d');
  let first=null,startedAt=0,checkedAt=0,previousTime=-1;
  while(run===generation){
   if(video.readyState<2 || video.currentTime===previousTime){await delay(10);continue;}
   previousTime=video.currentTime;
   if(frame.width!==video.videoWidth || frame.height!==video.videoHeight){
    frame.width=video.videoWidth;frame.height=video.videoHeight;
   }
   context.drawImage(video,0,0);
   const now=performance.now();
   const faces=await landmarks(frame).run();
   if(run!==generation)return;
   let descriptor=null;
   if(faces.length!==1 || (first && now-startedAt>20000)){
    blink.reset();first=null;
    status(faces.length>1?'Apenas uma pessoa por vez.':'Enquadre seu rosto e olhe para a câmera.');
   }else{
    const face=faces[0],before=blink.count;
    blink.observe(eyeRatio(face.landmarks.getLeftEye()),eyeRatio(face.landmarks.getRightEye()),now);
    if(!first || blink.count!==before || now-checkedAt>=1200){
     descriptor=await describe(frame,face);
     if(run!==generation)return;
     if(first && faceapi.euclideanDistance(first,descriptor)>0.47){
      blink.reset();first=null;
     }else if(!first){
      first=descriptor;startedAt=now;
     }
     checkedAt=now;
    }
    status(blink.closedAt===null?'Feche os dois olhos por meio segundo e abra novamente.':'Agora abra os dois olhos.');
   }
   el('count').textContent=blink.count+' de 3 piscadas';
   if(blink.count===3){
    status('Conferindo com a foto do cadastro…');
    const body={secret,photo:referencePhoto(frame,frame.width,frame.height),embedding:Array.from(descriptor),attempt:crypto.randomUUID()};
    let receipt;
    try{receipt=await submit(body);}catch(e){if(e instanceof TypeError || e.name==='TimeoutError')receipt=await submit(body);else throw e;}
    if(run!==generation)return;
    status(receipt.name+' · Ponto registrado às '+new Date(receipt.recorded_at).toLocaleTimeString('pt-BR'));
    await delay(4500);blink.reset();first=null;
   }
   await delay(0);
  }
 }catch(e){
  if(run!==generation)return;stop();
  status(e.name==='NotAllowedError'?'Permita o acesso à câmera para continuar.':e.message);
  el('retry').hidden=false;
 }
}
el('retry').onclick=start;
el('connect').onclick=()=>{
 const value=el('secret').value.trim();
 const native=window.Capacitor?.isNativePlatform?.();
 const [address,token]=value.includes('#') ? value.split('#') : ['',value];
 const secret=token || localStorage.getItem('terminal');
 if(!/^[0-9a-f]{32}$/.test(secret||'')){status('Confira a chave gerada pelo painel.');return;}
 if(native){
  const supplied=address || el('address').value.trim() || localStorage.getItem('panelOrigin');
  const url=supplied && URL.canParse(supplied) ? new URL(supplied) : null;
  if(url?.protocol!=='https:' || url.username || url.password){el('address').hidden=false;status('Informe o endereço HTTPS do painel.');return;}
  localStorage.setItem('panelOrigin',url.origin);
 }
 localStorage.setItem('terminal',secret);el('secret').value='';start();
};
el('unlink').onclick=()=>{if(confirm('Desvincular este aparelho?')){localStorage.removeItem('terminal');localStorage.removeItem('panelOrigin');status('');start();}};
document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
start();
