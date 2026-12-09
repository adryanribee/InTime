import {createHash} from 'node:crypto';
import face from '../../../verifier/face.cjs';

export const runtime = 'nodejs';
export const maxDuration = 60;
const headers = {'Access-Control-Allow-Origin':'*', 'Cache-Control':'no-store'};
const json = (data, status=200) => Response.json(data,{status,headers});
export function OPTIONS() {
  return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});
}

async function rpc(name, args, key) {
  const response = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method:'POST',cache:'no-store',signal:AbortSignal.timeout(10000),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(args)
  });
  const data = await response.json();
  if (!response.ok) {
    if (data.code === 'P0001') throw json({detail:data.message},409);
    throw Error('Falha ao consultar o banco');
  }
  return data;
}

export async function POST(request) {
  if (Number(request.headers.get('content-length')) > 850000) return json({detail:'Captura muito grande.'},413);
  const body = await request.json().catch(()=>null);
  if (!body || typeof body.secret !== 'string' || !/^[a-f0-9]{32}$/.test(body.secret) ||
      typeof body.attempt !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.attempt) ||
      typeof body.photo !== 'string' || !body.photo.length || body.photo.length > 800000 ||
      !Array.isArray(body.embedding) || body.embedding.length !== 128 ||
      !body.embedding.every(x=>Number.isFinite(x) && Math.abs(x)<=2)) return json({detail:'Leitura inválida.'},422);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return json({detail:'Configure a chave de servidor do Supabase no painel de hospedagem.'},503);
  const base = {secret:body.secret,attempt:body.attempt};
  try {
    const candidate = await rpc('punch_candidate',{...base,embedding:body.embedding},key);
    if (candidate.receipt) return json(candidate.receipt);
    if (!candidate.employee || !await face.verified(body.photo,candidate.reference)) return json({verified:false});
    const photo_hash = createHash('sha256').update(candidate.reference).digest('hex');
    return json(await rpc('confirm_punch',{...base,employee:candidate.employee,photo_hash},key));
  } catch (error) {
    return error instanceof Response ? error : json({detail:'Verificação indisponível. Tente novamente.'},503);
  }
}
