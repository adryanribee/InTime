import assert from 'node:assert/strict';
import test from 'node:test';
import {cpfDigits} from '../public/terminal/mobile/cpf.mjs';
import {POST} from '../app/api/mobile/route.js';
import face from '../verifier/face.cjs';
test('O login usa organização e CPF e exige o rosto antes de autorizar a confirmação',async t=>{
 const cpf='52998224725';
 assert.equal(cpfDigits('529.982.247-25'),cpf);
 assert.equal(cpfDigits('00000000000'),'');
 process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';process.env.NEXT_PUBLIC_SUPABASE_URL='https://test.invalid';
 let matches=false, confirmations=0;
 t.mock.method(face,'verified',async()=>matches);
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  if(url.endsWith('/mobile_reference')){
   const a=JSON.parse(opts.body);assert.equal(a.cpf_number,cpf);assert.equal(a.org_name,'Loja');
   return Response.json({id:'employee-test',org:'org-test',name:'Teste',reference:'reference-test'});
  }
  if(url.endsWith('/mobile_confirm')){confirmations++;return Response.json('2026-01-01T12:00:00Z');}
  return Response.json([]);
 });
 const call=body=>POST(new Request('https://test.invalid',{method:'POST',body:JSON.stringify(body)}));
 const body={action:'verify',org:'Loja',cpf,photo:'imagem'};
 assert.equal((await (await call(body)).json()).detail,'Usuário não cadastrado');
 matches=true;
 const result=await (await call(body)).json();assert.equal(result.verified,true);assert.equal(confirmations,0);
 assert.equal((await call({action:'confirm',ticket:'incorreto'})).status,403);
 assert.equal((await call({action:'confirm',ticket:result.ticket})).status,200);
 assert.equal(confirmations,1);
});
