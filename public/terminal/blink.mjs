const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function eyeRatio(points){
 return (distance(points[1],points[5])+distance(points[2],points[4]))/(2*distance(points[0],points[3]));
}
export class Blinks {
 reset(){this.count=0;this.open=false;this.closedAt=null;this.baseline=0;}
 constructor(){this.reset();}
 observe(left,right,time){
  const low=Math.min(left,right),high=Math.max(left,right);
  if(!this.open){
   if(low>=0.22){this.baseline=low;this.open=true;}
   return this.count;
  }
  if(high<this.baseline*0.70 && this.closedAt===null)this.closedAt=time;
  if(this.closedAt!==null && low>this.baseline*0.85){
   const duration=time-this.closedAt;
   if(duration>=45 && duration<=1000)this.count++;
   this.closedAt=null;
  }
  return this.count;
 }
}
