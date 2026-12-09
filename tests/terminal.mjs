import test from 'node:test';
import assert from 'node:assert/strict';

test('O terminal envia uma captura ao reabrir os olhos pela terceira vez', async () => {
 const elements=new Map();
 function element(id){
  if(!elements.has(id)) elements.set(id,{textContent:''});
  return elements.get(id);
 }
 const video={currentTime:0,readyState:4,videoWidth:480,videoHeight:640,play:async()=>{}};
 let frame=0,hide;
 const samples=[1,.74,1,1,.74,1,1,.74,1];
 const eye=ratio=>[[0,0],[1,-ratio],[3,-ratio],[4,0],[3,ratio],[1,ratio]].map(([x,y])=>({x,y}));
 const net={loadFromUri:async()=>{}};
 globalThis.faceapi={
  nets:{tinyFaceDetector:net,faceLandmark68Net:net,faceRecognitionNet:net},
  TinyFaceDetectorOptions:class {},
  detectAllFaces:()=>({withFaceLandmarks:()=>({run:async()=>{
   const openness=samples[frame++];
   video.currentTime+=.2;
   return [{landmarks:{getLeftEye:()=>eye(.36*openness),getRightEye:()=>eye(.54*openness)}}];
  }})}),
  ComputeAllFaceDescriptorsTask:class {async run(){return [{descriptor:new Float32Array(128)}];}},
  euclideanDistance:()=>0
 };
 globalThis.document={getElementById:element,querySelector:()=>video,
  createElement:()=>({getContext:()=>({drawImage(){}}),toDataURL:()=>'data:image/jpeg;base64,photo'}),
  addEventListener:(_,callback)=>{hide=callback;}};
 globalThis.window={};
 globalThis.location=new URL('https://example.test');
 globalThis.localStorage={getItem:()=> 'a'.repeat(32)};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{
  getUserMedia:async()=>({getTracks:()=>[]})
 }}});
 globalThis.performance={now:()=>frame*200};
 const submitted=Promise.withResolvers();
 globalThis.fetch=async(url,options)=>{
  submitted.resolve({frame,url:String(url),body:JSON.parse(options.body)});
  document.hidden=true;hide();
  return Response.json({verified:true});
 };
 await import('../public/terminal/scanner.mjs');
 const timeout=setTimeout(()=>submitted.reject(Error('Terminal não enviou o ponto')),1500);
 try{
  const sent=await submitted.promise;
  assert.equal(sent.frame,9);
  assert.equal(sent.url,'https://example.test/api/punch');
  assert.equal(sent.body.photo,'photo');
  assert.equal(sent.body.embedding.length,128);
  assert.equal(element('count').textContent,'3 de 3 piscadas');
 }finally{clearTimeout(timeout);}
});
