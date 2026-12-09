'use client';
import {useState,useEffect,useRef} from 'react';
import {cpfDigits} from '../public/terminal/mobile/cpf.mjs';
import {createClient} from '@supabase/supabase-js';
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
function normalizedCPF(value){const cpf=cpfDigits(value);if(!cpf)throw Error('Informe um CPF válido.');return cpf;}
function checked(result){if(result.error)throw result.error;return result.data}
async function photoDescriptor(file){
 if(!window.faceapi)await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='/terminal/vendor/face-api.js';s.onload=ok;s.onerror=()=>fail(Error('Falha ao carregar o leitor facial'));document.head.append(s);});
 const {loadModels,detect}=await import(/* webpackIgnore: true */ '/terminal/face.mjs');
 await loadModels();
 const image=new Image(),url=URL.createObjectURL(file);
 try{image.src=url;await image.decode();const faces=await detect(image);if(faces.length!==1)throw Error('Escolha uma foto frontal com exatamente um rosto visível.');const {referencePhoto}=await import(/* webpackIgnore: true */ '/terminal/photo.mjs');
 return {descriptor:Array.from(faces[0].descriptor),reference_photo:referencePhoto(image,image.naturalWidth,image.naturalHeight)};}
 finally{URL.revokeObjectURL(url);}
}
export default function Home(){
 const [session,setSession]=useState(null),[ready,setReady]=useState(false),[orgs,setOrgs]=useState([]),[org,setOrg]=useState(''),[people,setPeople]=useState([]),[punches,setPunches]=useState([]),[terminals,setTerminals]=useState([]),[tab,setTab]=useState('Marcações'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[key,setKey]=useState('');
 const selection=useRef(0),active=useRef('');
 useEffect(()=>{const {data}=db.auth.onAuthStateChange((_,s)=>{setSession(s);setReady(true)});return ()=>data.subscription.unsubscribe()},[]);
 async function refreshOrgs(){const rows=checked(await db.from('organizations').select('id,name').order('name'));setOrgs(rows);setOrg(x=>rows.some(r=>r.id===x)?x:rows[0]?.id||'');}
 useEffect(()=>{if(session)refreshOrgs().catch(e=>setMsg(e.message));else{setOrgs([]);setOrg('');setKey('');}},[session?.user.id]);
 async function reload(id){
  const stamp=++selection.current;
  const [employees,latest,devices]=await Promise.all([db.from('employees').select('id,name,registration,cpf').eq('org_id',id).order('name'),db.from('punches').select('id,recorded_at,employees(name,registration),terminals(name)').eq('org_id',id).order('recorded_at',{ascending:false}).limit(100),db.from('terminals').select('id,name').eq('org_id',id).order('name')]);
  if(stamp!==selection.current || active.current!==id)return;
  setPeople(checked(employees));setPunches(checked(latest));setTerminals(checked(devices));
 }
 useEffect(()=>{active.current=org;setPeople([]);setPunches([]);setTerminals([]);setKey('');if(org)reload(org).catch(e=>setMsg(e.message));},[org]);
 function action(fn){return async e=>{e.preventDefault();if(busy)return;setBusy(true);setMsg('');const form=e.currentTarget;try{await fn(new FormData(form),form)}catch(err){setMsg(err.message)}finally{setBusy(false)}}}
 return <main><header><b>◉ &nbsp; InTime</b>{session&&<button onClick={()=>db.auth.signOut()}>Sair</button>}</header><article><a href="/terminal/mobile/index.html">Entrar no app mobile</a>
 {!ready?<p>Carregando…</p>:!session?<><h1>Gestão de ponto</h1><form onSubmit={action(async f=>{checked(await db.auth.signInWithPassword({email:f.get('email'),password:f.get('password')}))})}><label>E-mail<input type="email" name="email" required/></label><label>Senha<input type="password" name="password" required/></label><button disabled={busy}>Entrar</button></form></>:<>
 <h1>Gestão de ponto</h1><label>Organização<select disabled={busy} value={org} onChange={e=>setOrg(e.target.value)}>{!orgs.length&&<option value="">Cadastre a primeira organização</option>}{orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
 <details open={!orgs.length||undefined}><summary>Nova organização</summary><form onSubmit={action(async(f,form)=>{const data=checked(await db.from('organizations').insert({name:f.get('name').trim()}).select('id').single());await refreshOrgs();setOrg(data.id);form.reset()})}><label>Nome da organização<input name="name" required maxLength="100"/></label><button disabled={busy}>Criar organização</button></form></details>
 {org&&<><nav>{['Marcações','Colaboradores','Terminais'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
 {tab==='Marcações'&&<section><h2>Últimas marcações</h2><button onClick={()=>reload(org).catch(e=>setMsg(e.message))}>Atualizar</button>{punches.length?<ul>{punches.map(p=><li key={p.id}><b>{p.employees.name}</b><span>{new Date(p.recorded_at).toLocaleString('pt-BR')} · {p.terminals.name}</span></li>)}</ul>:<p>Nenhuma marcação nesta organização.</p>}</section>}
 {tab==='Colaboradores'&&<section><h2>Cadastrar colaborador</h2><form onSubmit={action(async(f,form)=>{setMsg('Analisando foto…');const biometrics=await photoDescriptor(f.get('photo'));checked(await db.from('employees').insert({org_id:org,name:f.get('name').trim(),registration:f.get('registration').trim(),cpf:normalizedCPF(f.get('cpf')),...biometrics}));form.reset();await reload(org);setMsg('Colaborador cadastrado.');})}><label>Nome completo<input name="name" required maxLength="120"/></label><label>Matrícula<input name="registration" required maxLength="50"/></label><label>CPF<input name="cpf" inputMode="numeric" maxLength="14" required/></label><label>Foto frontal de referência<input type="file" name="photo" accept="image/*" required/></label><button disabled={busy}>Cadastrar</button></form><ul>{people.map(p=><li key={p.id}><b>{p.name}</b><span>{p.registration}</span><details><summary>Editar CPF e foto</summary><form onSubmit={action(async(f,form)=>{const photo=f.get('photo');const patch={cpf:normalizedCPF(f.get('cpf'))};if(photo?.size)Object.assign(patch,await photoDescriptor(photo));checked(await db.from('employees').update(patch).eq('id',p.id).eq('org_id',org).select('id').single());form.reset();await reload(org);setMsg('Cadastro atualizado.');})}><label>CPF<input name="cpf" inputMode="numeric" defaultValue={p.cpf||''} maxLength="14" required/></label><input aria-label="Nova foto frontal" type="file" name="photo" accept="image/*"/><button disabled={busy}>Salvar cadastro</button></form></details></li>)}</ul></section>}
 {tab==='Terminais'&&<section><h2>Vincular terminal</h2><form onSubmit={action(async(f,form)=>{setKey(checked(await db.rpc('issue_terminal',{org,label:f.get('name')})));form.reset();await reload(org)})}><label>Nome do aparelho<input name="name" placeholder="Recepção" required maxLength="100"/></label><button disabled={busy}>Gerar chave</button></form>{key&&<p>Copie esta chave para o aplicativo Android <code>{window.location.origin}#{key}</code></p>}<ul>{terminals.map(t=><li key={t.id}>{t.name}<button onClick={async()=>{if(!confirm("Revogar a chave deste terminal?"))return;const r=await db.from("terminals").update({token_hash:null}).eq("id",t.id);setMsg(r.error?.message||"Chave revogada.");}}>Revogar chave</button></li>)}</ul><a href="/terminal/index.html">Abrir terminal no navegador ↗</a></section>}</>}</>}
 <p role="status">{msg}</p></article></main>
}
