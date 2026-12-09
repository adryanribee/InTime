import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import face from '../../../verifier/face.cjs';
import {cpfDigits} from '../../../public/terminal/mobile/cpf.mjs';
export const runtime='nodejs';
export const maxDuration=60;
const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
const json=(data,status=200)=>Response.json(data,{status,headers});
export function GET(){
 return process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL
  ? json({service:'PointID mobile',ready:true})
  : json({service:'PointID mobile',ready:false},503);
}
export function OPTIONS(){return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});}
const deny=()=>json({detail:'Usuário não cadastrado'},403);
const sign=(payload,key)=>createHmac('sha256',key).update('intime.mobile.v1.'+payload).digest();
async function db(path,key,args){
 const response=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+'/rest/v1/'+path,{
  method:args?'POST':'GET',cache:'no-store',signal:AbortSignal.timeout(12000),
  headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},...(args?{body:JSON.stringify(args)}:{})
 });
 const data=await response.json();
 if(!response.ok){
  if(data.code==='P0001')throw json({detail:data.message},409);
  throw Error('Banco indisponível');
 }
 return data;
}
export async function POST(request){
 if(Number(request.headers.get('content-length'))>820000)return json({detail:'Captura muito grande.'},413);
 const b=await request.json().catch(()=>null);
 if(!b)return json({detail:'Solicitação inválida.'},400);
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return json({detail:'Serviço de reconhecimento indisponível.'},503);
 try{
  if(b.action==='verify'){
   const cpf=cpfDigits(b.cpf);
   if(!cpf || typeof b.org!=='string'||!b.org.trim()||b.org.length>100)return deny();
   if(typeof b.photo!=='string'||!b.photo.length||b.photo.length>800000)return json({detail:'Captura inválida.'},422);
   const e=await db('rpc/mobile_reference',key,{org_name:b.org.trim(),cpf_number:cpf});
   if(e?.limited)return json({detail:'Muitas tentativas. Aguarde dez minutos.'},429);
   if(!e || !await face.verified(b.photo,e.reference))return deny();
   const data={employee:e.id,org:e.org,cpf_number:cpf,proof:createHash('sha256').update(e.reference).digest('hex'),attempt:randomUUID(),exp:Date.now()+120000};
   const payload=Buffer.from(JSON.stringify(data)).toString('base64url');
   const history=await db('punches?select=recorded_at&employee_id=eq.'+e.id+'&org_id=eq.'+e.org+'&order=recorded_at.desc&limit=20',key);
   return json({verified:true,name:e.name,history,ticket:payload+'.'+sign(payload,key).toString('base64url')});
  }
  if(b.action!=='confirm'||typeof b.ticket!=='string'||b.ticket.length>1800)return deny();
  const [payload,signature,...extra]=b.ticket.split('.');
  const supplied=Buffer.from(signature||'','base64url');
  if(extra.length||supplied.length!==32||!timingSafeEqual(supplied,sign(payload,key)))return deny();
  const {exp,...args}=JSON.parse(Buffer.from(payload,'base64url'));
  if(exp<Date.now())return json({detail:'Confirmação expirada. Faça a leitura novamente.'},410);
  return json({recorded_at:await db('rpc/mobile_confirm',key,args)});
 }catch(error){return error instanceof Response?error:json({detail:'Serviço indisponível. Tente novamente.'},503);}
}
