import test from 'node:test';
import assert from 'node:assert/strict';
import {Blinks,eyeRatio} from '../public/terminal/blink.mjs';
test('São necessárias três piscadas completas',()=>{
 const b=new Blinks();
 for(let i=0;i<3;i++){
  b.observe(.3,.3,i*500);
  assert.equal(b.observe(.13,.14,i*500+50),i);
  assert.equal(b.observe(.3,.31,i*500+220),i+1);
 }
});
test('Olhos inicialmente fechados, piscadela unilateral e fechamento prolongado',()=>{
 const b=new Blinks();
 for(const [v,w,t] of [[.12,.12,0],[.3,.3,100],[.12,.3,200],[.3,.3,320],[.14,.14,400],[.29,.3,1600]])
 assert.equal(b.observe(v,w,t),0);
});
test('Perda de rosto reinicia contagem',()=>{
 const b=new Blinks();b.observe(.3,.3,0);b.observe(.14,.14,100);b.observe(.3,.3,300);assert.equal(b.count,1);b.reset();assert.equal(b.count,0);
});
test('Razão geométrica da abertura ocular',()=>{
 const points=[[0,0],[1,-1],[3,-1],[4,0],[3,1],[1,1]].map(([x,y])=>({x,y}));
 assert.equal(eyeRatio(points),.5);
});
test('Três piscadas com olhos assimétricos e amostragem de câmera a 5 fps',()=>{
 const b=new Blinks();
 for(let i=0;i<3;i++){
  const t=i*1000;
  b.observe(.18,.27,t);
  assert.equal(b.observe(.135,.20,t+200),i);
  assert.equal(b.observe(.135,.20,t+400),i);
  assert.equal(b.observe(.175,.26,t+600),i+1);
 }
});
test('Olhos abertos com pequenas oscilações e piscada unilateral não contam',()=>{
 const b=new Blinks();
 for(const [l,r,t] of [[.18,.27,0],[.17,.26,200],[.12,.26,400],[.18,.27,600]]){
  assert.equal(b.observe(l,r,t),0);
 }
});
