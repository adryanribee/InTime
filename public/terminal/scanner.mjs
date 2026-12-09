import {loadModels,detect} from './face.mjs';
import {referencePhoto} from './photo.mjs';
import {Blinks,eyeRatio} from './blink.mjs';
const el=id=>document.getElementById(id),video=document.querySelector('video');
const status=msg=>el('status').textContent=msg;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let generation=0,stream;
function stop(){generation++;stream?.getTracks().forEach(t=>t.stop());stream=null;}
async function submit(body){
 const {verifier}=window.pontoConfig;
 const response=await fetch(verifier+'/punch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:'Falha ao verificar o ponto.');
 if(data.verified!==true)throw new Error('O rosto não corresponde à foto do cadastro.');
 return data;
}
async function start(){
 stop();
 const run=generation,secret=localStorage.getItem('terminal');
 el('pair').hidden=!!secret;el('scanner').hidden=!secret;el('unlink').hidden=!secret;el('retry').hidden=true;
 if(!window.pontoConfig?.verifier){
  el('pair').hidden=true;el('scanner').hidden=true;
  status('Terminal facial indisponível. Peça ao gestor para configurar o serviço de verificação.');
  return;
 }
 if(!secret)return;
 try{
  status('Abrindo câmera frontal…');
  const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:480},height:{ideal:640}}});
  if(run!==generation){media.getTracks().forEach(t=>t.stop());return;}
  stream=media;video.srcObject=stream;await video.play();await loadModels();
  const blink=new Blinks();let first=null,last=0;
  while(run===generation){
   const frame=document.createElement('canvas');
   frame.width=video.videoWidth;frame.height=video.videoHeight;
   frame.getContext('2d').drawImage(video,0,0);
   const faces=await detect(frame);
   if(run!==generation)return;
   const f=faces[0],now=performance.now();
   if(faces.length!==1 || (first && (faceapi.euclideanDistance(first,f.descriptor)>0.47 || now-last>20000))){
    blink.reset();first=null;status(faces.length>1?'Apenas uma pessoa por vez.':'Enquadre seu rosto e olhe para a câmera.');
   }else{
    if(!first){first=f.descriptor;last=now;}
    status('Olhe para a câmera e pisque três vezes, devagar.');
    blink.observe(eyeRatio(f.landmarks.getLeftEye()),eyeRatio(f.landmarks.getRightEye()),now);
   }
   el('count').textContent=blink.count+' de 3 piscadas';
   if(blink.count===3){
    status('Identificando colaborador…');
    const body={secret,photo:referencePhoto(frame,frame.width,frame.height),embedding:Array.from(f.descriptor),attempt:crypto.randomUUID()};
    let receipt;
    try{receipt=await submit(body);}catch(e){if(e instanceof TypeError || e.name==='TimeoutError')receipt=await submit(body);else throw e;}
    if(run!==generation)return;
    status(receipt.name+' · Ponto registrado às '+new Date(receipt.recorded_at).toLocaleTimeString('pt-BR'));
    await delay(4500);blink.reset();first=null;
   }
   await delay(20);
  }
 }catch(e){
  if(run!==generation)return;stop();
  status(e.name==='NotAllowedError'?'Permita o acesso à câmera para continuar.':e.message);
  el('retry').hidden=false;
 }
}
el('retry').onclick=start;
el('connect').onclick=()=>{const s=el('secret').value.trim();if(!/^[0-9a-f]{32}$/.test(s)){status('Confira a chave de 32 caracteres.');return;}localStorage.setItem('terminal',s);el('secret').value='';start();};
el('unlink').onclick=()=>{if(confirm('Desvincular este aparelho?')){localStorage.removeItem('terminal');status('');start();}};
document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
start();
