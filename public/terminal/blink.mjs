const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function eyeRatio(points){
 return (distance(points[1],points[5])+distance(points[2],points[4]))/(2*distance(points[0],points[3]));
}
export class Blinks {
 constructor(){this.reset();}
 reset(){
  this.count=0;
  this.leftOpen=0;
  this.rightOpen=0;
  this.closedAt=null;
 }
 observe(left,right,time){
  if(!Number.isFinite(left) || !Number.isFinite(right) || left<=0 || right<=0){
   this.closedAt=null;
   return this.count;
  }
  this.leftOpen=Math.max(this.leftOpen,left);
  this.rightOpen=Math.max(this.rightOpen,right);
  const l=left/this.leftOpen, r=right/this.rightOpen;
  if(this.closedAt===null){
   if(Math.max(l,r)<=0.78)this.closedAt=time;
  }else if(Math.min(l,r)>=0.88){
   const duration=time-this.closedAt;
   if(duration>=45 && duration<=1000)this.count++;
   this.closedAt=null;
  }
  return this.count;
 }
}
