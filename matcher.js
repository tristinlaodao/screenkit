/* ScreenKit 1.6: local, polarity-independent vertical registration. */
(function(root){
'use strict';
const SW=48;
function signatureRGBA(src,w,h){
 const data=new Float32Array(SW*h),gray=new Float32Array(SW*h);
 // Ignore common floating controls at the right, plus rounded screen edges.
 const left=Math.floor(w*.035),right=Math.ceil(w*.82);
 for(let y=0;y<h;y++)for(let x=0;x<SW;x++){
  const l=left+Math.floor(x*(right-left)/SW),r=left+Math.floor((x+1)*(right-left)/SW);
  let sum=0,edge=0;for(let k=l;k<Math.max(l+1,r);k++){
   let i=(y*w+k)*4,lum=(src[i]*77+src[i+1]*150+src[i+2]*29)/256;sum+=lum;
   if(k>0){let j=i-4;edge+=Math.abs(lum-(src[j]*77+src[j+1]*150+src[j+2]*29)/256);}
  }
  const n=Math.max(1,r-l),i=y*SW+x;gray[i]=sum/n;data[i]=edge/n;
 }
 for(let y=1;y<h-1;y++)for(let x=0;x<SW;x++){let i=y*SW+x;data[i]=Math.min(100,data[i]+Math.abs(gray[i+SW]-gray[i-SW])*.55);}
 return {width:SW,height:h,data,gray};
}
function register(a,b,bidirectional=false){
 const h=a.height,w=a.width,A=a.data,B=b.data,AG=a.gray,BG=b.gray,max=Math.floor(h*.70);
 function cost(d,ys,xs){
  let e=0,p=0,g=0,n=0;const start=Math.max(3,3-d),end=Math.min(h-3,h-3-d);
  for(let y=start;y<end;y+=ys){let i=(y+d)*w,j=y*w;for(let x=0;x<w;x+=xs){
   let u=A[i+x],v=B[j+x];e+=Math.abs(u-v);p+=u+v;g+=Math.min(80,Math.abs(AG[i+x]-BG[j+x]));n++;
  }}
  const energy=p/Math.max(1,n),edge=e/Math.max(1,p),gray=g/Math.max(1,n);
  return {shift:d,error:edge*.8+gray/80*.2,energy,gray};
 }
 const coarse=[];let min=bidirectional?-max:0;
 for(let d=min;d<=max;d+=3)coarse.push(cost(d,6,4));coarse.push(cost(0,6,4));coarse.sort((a,b)=>a.error-b.error);
 const ds=new Set([0]);for(const m of coarse.slice(0,10))for(let d=Math.max(min,m.shift-3);d<=Math.min(max,m.shift+3);d++)ds.add(d);
 let fine=[...ds].map(d=>cost(d,2,2)).sort((a,b)=>a.error-b.error);
 let best=fine[0],alt=fine.find(m=>Math.abs(m.shift-best.shift)>5);
 let zero=fine.find(m=>m.shift===0);
 // Effectively identical frames mean stationary, not a failed scrolling match.
 if(zero.gray<1.3&&zero.error<.22)return {...zero,ambiguity:1,valid:true};
 const ambiguity=alt?alt.error-best.error:1;
 return {...best,ambiguity,valid:best.energy>.65&&best.error<.34&&ambiguity>.018&&best.gray<13};
}
// Learn stable strips only at the edges, from several widely spaced frames.
// Use the strongest observed per-row difference; static bars can have minor clock changes.
function detectCrop(samples){
 const h=samples[0].height,w=samples[0].width,diff=new Float32Array(h),peak=new Float32Array(h);
 let pairs=0;
 for(let k=1;k<samples.length;k++){
  let a=samples[0].gray,b=samples[k].gray,rows=new Float32Array(h),mean=0;
  for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++)sum+=Math.abs(a[y*w+x]-b[y*w+x]);rows[y]=sum/w;mean+=rows[y];}
  if(mean/h<3)continue;pairs++;for(let y=0;y<h;y++){if(rows[y]>=peak[y]){diff[y]=peak[y];peak[y]=rows[y];}else diff[y]=Math.max(diff[y],rows[y]);}
 }
 if(pairs===1)diff.set(peak);
 if(!pairs)return {top:0,bottom:0};
 function edge(reverse){
  const limit=Math.floor(h*.30),row=i=>diff[reverse?h-1-i:i];
  // Find first sustained moving area, not a single changing status icon.
  for(let i=0;i<limit;i++){
   let n=0,sum=0;for(let j=i;j<i+12;j++){if(row(j)>8)n++;sum+=row(j);}
   if(n>=8&&sum/12>9){let cut=i;while(cut<i+12&&!(row(cut)>8&&row(cut+1)>8&&row(cut+2)>8))cut++;return cut>=12?cut:0;}
  }
  return 0;
 }
 return {top:edge(false),bottom:edge(true)};
}
root.ScreenKitMatcher={signatureRGBA,register,detectCrop};
if(typeof module!=='undefined')module.exports=root.ScreenKitMatcher;
})(typeof globalThis!=='undefined'?globalThis:this);
