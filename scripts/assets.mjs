import {mkdir,copyFile,cp,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
if(existsSync('.env.local')) process.loadEnvFile('.env.local');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if(!url?.startsWith('https://') || !key) throw Error('Configure URL HTTPS e chave pública do Supabase em .env.local.');
const configuredUrl = process.env.NEXT_PUBLIC_VERIFIER_URL?.trim();
let verifier = null;
if (configuredUrl && URL.canParse(configuredUrl)) {
 const endpoint = new URL(configuredUrl);
 const local = endpoint.protocol === 'http:' && endpoint.hostname === 'localhost';
 if ((endpoint.protocol === 'https:' || local) && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash) {
  verifier = endpoint.href.replace(/\/+$/, '');
 }
}
if (!verifier) console.warn('Terminal facial indisponível. Configure NEXT_PUBLIC_VERIFIER_URL e recompile.');
const out='public/terminal';
await mkdir(out+'/vendor',{recursive:true});
await copyFile('node_modules/@vladmandic/face-api/dist/face-api.js',out+'/vendor/face-api.js');
await cp('node_modules/@vladmandic/face-api/model',out+'/vendor/model',{recursive:true});
await writeFile(out+'/config.js','window.pontoConfig='+JSON.stringify({verifier})+';');
