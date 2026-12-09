import {cpfDigits} from './cpf.mjs';
import {Blinks,eyeRatio} from '../blink.mjs';
import {landmarks,describe,loadModels} from '../face.mjs';
import {referencePhoto} from '../photo.mjs';
const $=id=>document.getElementById(id), video=document.querySelector('video');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let run=0,stream,person,mode,models,credentials;
function stop(){run++;stream?.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;}
function screen(id){document.querySelectorAll('.screen').forEach(s=>s.hidden=s.id!==id);}
function login(){stop();person=null;credentials=null;$('err').textContent='';screen('login');}
const date=value=>new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
function clock(){document.querySelectorAll('time').forEach(t=>t.textContent=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));}
clock();setInterval(clock,15000);
function prepareModels(){
 if(!models)models=(async()=>{
  if(!window.faceapi)await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='../vendor/face-api.js';s.onload=ok;s.onerror=fail;document.head.append(s);});
  await loadModels();
 })().catch(()=>{models=null;throw Error('Falha ao carregar o leitor facial.');});
 return models;
}
async function api(body){
 const r=await fetch(new URL('/api/mobile',window.mobileOrigin),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(55000)});
 const result=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(Error(result.detail||'Serviço indisponível. Tente novamente.'),{status:r.status});
 return result;
}
function result(state,title,detail=''){
 mode=state;screen('result');$('title').textContent=title;$('detail').textContent=detail;
 $('badge').textContent=state==='retry'?'!':'✓';$('badge').classList.toggle('bad',state==='retry');
 $('who').textContent=person?.name||'';
 $('primary').textContent=state==='confirm'?'Confirmar ponto':state==='done'?'Ver minhas marcações':'Tentar novamente';
 $('secondary').textContent=state==='confirm'?'Cancelar':state==='done'?'Sair':'Voltar ao login';
 $('primary').disabled=false;$('secondary').disabled=false;
}
async function capture(){
 stop();person=null;const id=run;screen('camera');$('counter').textContent='0 de 3 piscadas';$('guide').textContent='Abrindo câmera frontal…';
 try{
  const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:480},height:{ideal:640}}});
  if(id!==run){media.getTracks().forEach(t=>t.stop());return;}
  stream=media;video.srcObject=media;await video.play();$('guide').textContent='Preparando leitor facial…';await prepareModels();
  const blink=new Blinks(),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  let last=-1,first=null,start=0,checked=0;
  while(id===run){
   if(video.readyState<2 || last===video.currentTime){await wait(16);continue;}
   last=video.currentTime;
   if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){canvas.width=video.videoWidth;canvas.height=video.videoHeight;}
   ctx.drawImage(video,0,0);const now=performance.now(),faces=await landmarks(canvas).run();
   if(id!==run)return;
   if(faces.length!==1 || (first && now-start>20000)){
    first=null;blink.reset();$('guide').textContent=faces.length>1?'Apenas uma pessoa por vez.':'Enquadre seu rosto na câmera.';
   }else{
    const f=faces[0],before=blink.count;
    blink.observe(eyeRatio(f.landmarks.getLeftEye()),eyeRatio(f.landmarks.getRightEye()),now);
    if(!first||before!==blink.count||now-checked>=1200){
     const d=await describe(canvas,f);if(id!==run)return;
     if(first&&faceapi.euclideanDistance(first,d)>.47){first=null;blink.reset();}
     if(!first){first=d;start=now;}checked=now;
    }
    $('guide').textContent=blink.closedAt===null?'Feche os dois olhos por meio segundo e abra.':'Abra os olhos.';
   }
   $('counter').textContent=blink.count+' de 3 piscadas';
   if(blink.count===3){
    const photo=referencePhoto(canvas,canvas.width,canvas.height);
    stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;screen('checking');
    const match=await api({action:'verify',...credentials,photo});
    if(id!==run)return;
    if(!match.verified||!match.ticket)throw Error('Usuário não cadastrado');
    person=match;result('confirm','Rosto reconhecido','Confira seu nome e confirme a marcação.');return;
   }
  }
 }catch(e){if(id!==run)return;stop();
  result('retry',e.status===403?'Usuário não cadastrado':'Leitura interrompida',e.status===403?'Confira a organização e o CPF informados.':e.name==='NotAllowedError'?'Permita o acesso à câmera nas configurações do aparelho.':e.message);
 }
}
$('signin').onsubmit=e=>{e.preventDefault();const cpf=cpfDigits($('cpf').value),org=$('org').value.trim();
 if(!cpf||!org){$('err').textContent='Confira o nome da organização e os 11 dígitos do CPF.';return;}
 credentials={cpf,org};capture();
};
$('primary').onclick=async()=>{
 if(mode==='retry')return capture();
 if(mode==='done'){
  $('list').replaceChildren(...person.history.map(p=>{const item=document.createElement('li');item.textContent=date(p.recorded_at);return item;}));screen('records');return;
 }
 if(mode!=='confirm'||!person)return;
 const id=run;$('primary').disabled=true;$('secondary').disabled=true;
 try{const receipt=await api({action:'confirm',ticket:person.ticket});if(id!==run)return;
  person.history=[receipt,...person.history.filter(p=>p.recorded_at!==receipt.recorded_at)].slice(0,20);
  result('done','Ponto registrado',date(receipt.recorded_at));
 }catch(e){if(id!==run)return;
  if([403,409,410].includes(e.status)){person=null;result('retry','Marcação não confirmada',e.message);}
  else result('confirm','Confirmação pendente','Confira a conexão e toque em confirmar novamente.');
 }
};
$('secondary').onclick=login;
$('historyback').onclick=()=>result('done','Ponto registrado',date(person.history[0].recorded_at));
document.querySelectorAll('.back').forEach(button=>button.onclick=login);
document.addEventListener('visibilitychange',()=>{if(document.hidden && (!$('camera').hidden||!$('checking').hidden))login();});
window.addEventListener('pagehide',stop);
wait(850).then(login);
