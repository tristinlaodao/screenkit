'use strict';const $=id=>document.getElementById(id);let mode='scroll',en=false,output,url;const tr=(a,b)=>en?b:a;function refresh(){document.documentElement.lang=en?'en':'zh';$('lang').textContent=en?'中文':'English';$('tag').textContent=tr('长截图 · GIF · 本地处理','Long screenshots · GIF · Local processing');const names=[tr('录屏转长图','Recording to long image'),tr('截图拼接','Stitch screenshots'),tr('视频转 GIF','Video → GIF')];document.querySelectorAll('nav button').forEach((b,i)=>{b.textContent=names[i];b.classList.toggle('active',b.dataset.mode===mode)});$('hint').textContent=mode==='scroll'?tr('支持向上或向下滚动，请保持同一方向。裁掉固定标题栏和底栏以提高匹配率。','Scroll in either direction, without reversing. Crop fixed headers and footers.'):mode==='stitch'?tr('按从上到下顺序选择截图，保留重叠内容。','Select screenshots in top-to-bottom order with overlap.'):tr('选择视频，设置起点和时长。','Choose a video and set start and duration.');$('file').accept=mode==='stitch'?'image/*':'video/*';$('file').multiple=mode==='stitch';$('crop').hidden=mode==='gif';$('autoRow').hidden=mode!=='scroll';$('cropHint').hidden=mode!=='scroll';$('directionRow').hidden=mode!=='scroll';$('directionLabel').textContent=tr('滚动方向','Scroll direction');$('direction').options[0].text=tr('自动识别','Automatic');$('direction').options[1].text=tr('向下阅读（内容向上移动）','Read down (content moves up)');$('direction').options[2].text=tr('向上翻历史（内容向下移动）','Read older messages (content moves down)');$('gifopts').hidden=mode!=='gif';for(const [id,a,b] of [['importLabel','从相册导入','Import from photos'],['autoLabel','自动检测固定栏','Automatically detect fixed bars'],['cropHint','自动检测固定栏；输入非零裁剪值可覆盖自动结果。关闭自动检测后，0 表示不裁剪。','Detect fixed bars automatically; a nonzero crop overrides detection. Turn off automatic detection to use zero crop.'],['toplabel','顶部裁剪（像素）','Top crop (px)'],['bottomlabel','底部裁剪（像素）','Bottom crop (px)'],['widthlabel','宽度','Width'],['speedlabel','速度','Speed'],['startlabel','开始秒数','Start seconds'],['durationlabel','时长（秒，最多15）','Duration (seconds, max 15)'],['run','生成','Generate'],['save','保存 / 分享','Save / Share']])$(id).textContent=tr(a,b)}$('lang').onclick=()=>{en=!en;refresh()};document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;$('file').value='';refresh()});refresh();function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}function draw(src,w,h,top=0,bottom=0){let c=canvas(w,h-top-bottom);if(c.height<20)throw Error(tr('裁剪区域无效。','Invalid crop.'));let sw=src.videoWidth||src.naturalWidth||src.width,sh=src.videoHeight||src.naturalHeight||src.height;c.getContext('2d').drawImage(src,0,top*sh/h,sw,(h-top-bottom)*sh/h,0,0,w,c.height);return c}// Robust edge-based registration, used for video and still images.
function signature(c){return ScreenKitMatcher.signatureRGBA(c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height).data,c.width,c.height)}
async function stitch(frames){
 let tail=null,anchor=null,pending=null,parts=[],total=0,w=0,tailStart=0,miss=0,accepted=0,processed=0,diagnostics=[],lastGood=0;
 const isPhoto=mode==='stitch';
 const err=()=>Error(tr('无法可靠对齐画面（第 '+processed+' 帧）。请检查裁剪、跳页或重叠区域。','Could not reliably align frame '+processed+'. Check crop, page jumps or overlap.'));
 function commit(q){
  let {c,s,m,frame}=q,d=m.shift,cut=Math.max(tailStart,Math.round((tail.height+d)/2));
  let n=cut-tailStart;if(n>0){let p=canvas(w,n);p.getContext('2d').drawImage(tail,0,tailStart,w,n,0,0,w,n);parts.push(p);total+=n}
  tailStart=cut-d;tail=c;anchor=s;pending=null;accepted++;diagnostics.push({shift:d,error:m.error,frame});
  if(total+tail.height-tailStart>16000||w*(total+tail.height-tailStart)>16000000)throw Error(tr('长图太大，请分段录制。','Image too large; split recording.'));
 }
 for await(let c of frames){
  processed++;let s=signature(c);
  if(!anchor){w=c.width;tail=c;anchor=s;continue}
  if(c.width!==w||c.height!==tail.height)throw Error(tr('截图尺寸必须一致。','Frames must have equal dimensions.'));
  let m=ScreenKitMatcher.register(anchor,s,!isPhoto);
  if(!m.valid&&pending){commit(pending);m=ScreenKitMatcher.register(anchor,s,!isPhoto);}
  if(!m.valid){miss++;if(isPhoto||miss>8)throw err();continue}
  miss=0;lastGood=processed;
  if(m.shift<4){if(isPhoto&&Math.abs(m.shift)>3)throw err();continue}
  let q={c,s,m,frame:processed};if(!pending||m.shift>=pending.m.shift)pending=q;
  if(isPhoto||m.shift>=c.height*.16)commit(q);
  await new Promise(r=>setTimeout(r,0));
 }
 if(miss>3)throw err();if(pending)commit(pending);
 if(!accepted)throw Error(tr('未检测到可靠的滚动或重叠区域。','No reliable scroll or overlap detected.'));
 let height=total+tail.height-tailStart,c=canvas(w,height),ctx=c.getContext('2d'),y=0;
 for(let p of parts){ctx.drawImage(p,0,y);y+=p.height;p.width=1;p.height=1;}
 ctx.drawImage(tail,0,tailStart,w,tail.height-tailStart,0,y,w,tail.height-tailStart);
 window.screenKitDiagnostics={processed,accepted,height,width:w,diagnostics,lastGood,direction:mode==='scroll'?window.screenKitDirection:null};
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Export failed')),'image/png'))
}
async function video(f){let v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=URL.createObjectURL(f);await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=()=>j(Error(tr('无法解码视频。','Cannot decode video.')))});return v}async function seek(v,t){if(Math.abs(v.currentTime-t)<.001&&v.readyState>=2)return;await new Promise((r,j)=>{let timer=setTimeout(()=>j(Error(tr('视频读取超时。','Video seek timeout.'))),10000);v.onseeked=()=>{clearTimeout(timer);r()};v.currentTime=t})}async function prepareRecording(v){
 const w=Math.min(900,v.videoWidth),h=Math.round(v.videoHeight*w/v.videoWidth),scale=w/v.videoWidth;
 const ts=Array.from({length:9},(_,i)=>Math.min(v.duration-.034,i*v.duration/9)).map(t=>Math.max(0,t));
 const samples=[];
 $('status').textContent=tr('正在检测固定栏…','Detecting fixed bars…');
 for(const t of ts){await seek(v,t);let c=draw(v,w,h);samples.push(signature(c));c.width=c.height=1;}
 const detected=ScreenKitMatcher.detectCrop(samples),auto=$('autocrop').checked;
 const top=Math.round(Math.max(0,+$('top').value||0)*scale)||(auto?detected.top:0);
 const bottom=Math.round(Math.max(0,+$('bottom').value||0)*scale)||(auto?detected.bottom:0);
 if(top+bottom>h-20)throw Error(tr('裁剪区域过大。','Crop is too large.'));
 const grab=async t=>{await seek(v,Math.max(0,Math.min(t,v.duration-.034)));return draw(v,w,h,top,bottom)};
 let direction=$('direction').value,votes=[0,0];
 if(direction==='auto'){
  $('status').textContent=tr('正在识别滚动方向…','Detecting scroll direction…');
  let prev=null,n=Math.ceil(v.duration*12);
  for(let i=0;i<n;i++){
   let c=await grab(i/12),s=signature(c);c.width=c.height=1;
   if(prev){let m=ScreenKitMatcher.register(prev,s,true);if(m.valid&&Math.abs(m.shift)>=4)votes[m.shift>0?0:1]+=Math.abs(m.shift);}
   prev=s;
   if(Math.max(...votes)>h*.25&&Math.max(...votes)>3*Math.min(...votes))break;
  }
  if(Math.max(...votes)<4||Math.max(...votes)<1.35*Math.min(...votes))throw Error(tr('未能判断滚动方向。请选择手动方向后重试。','Direction unclear. Choose a manual direction and retry.'));
  direction=votes[1]>votes[0]?'reverse':'forward';
 }
 window.screenKitDirection={direction,votes,top,bottom,sourceTop:Math.round(top/scale),sourceBottom:Math.round(bottom/scale)};
 return {grab,direction}
}
async function* recording(v,prepared,rate=15){
 let {grab,direction}=prepared,n=Math.ceil(v.duration*rate);
 for(let i=0;i<n;i++){let k=direction==='reverse'?n-1-i:i;
  $('status').textContent=tr('正在拼接：','Aligning: ')+Math.round(i/n*100)+'%';
  yield await grab(k/rate);
 }
}
async function* photos(fs){for(let f of fs){let im=new Image(),u=URL.createObjectURL(f);try{im.src=u;await im.decode();let w=Math.min(900,im.width),h=Math.round(im.height*w/im.width),s=w/im.width;yield draw(im,w,h,Math.round(+$('top').value*s),Math.round(+$('bottom').value*s))}finally{URL.revokeObjectURL(u)}}}
// GIF89a with fixed RGB332 palette and valid literal LZW blocks, cleared before code width changes.
function gifEncoder(w,h,delay){let a=[];const byte=x=>a.push(x&255),word=x=>{byte(x);byte(x>>8)},str=s=>{for(let c of s)byte(c.charCodeAt(0))};str('GIF89a');word(w);word(h);byte(247);byte(0);byte(0);for(let i=0;i<256;i++){byte(Math.round((i>>5)*255/7));byte(Math.round(((i>>2)&7)*255/7));byte((i&3)*85)}a.push(33,255,11);str('NETSCAPE2.0');a.push(3,1,0,0,0);let chunks=[new Uint8Array(a)];return {frame(data){a=[];a.push(33,249,4,4);word(delay);a.push(0,0,44);word(0);word(0);word(w);word(h);a.push(0,8);let buf=[],bits=0,acc=0;function code(n){acc|=n<<bits;bits+=9;while(bits>=8){buf.push(acc&255);acc>>>=8;bits-=8}}code(256);let count=0;for(let i=0;i<data.length;i+=4){if(count===250){code(256);count=0}code((data[i]&224)|((data[i+1]&224)>>3)|(data[i+2]>>6));count++}code(257);if(bits)buf.push(acc&255);for(let i=0;i<buf.length;i+=255){let block=buf.slice(i,i+255);byte(block.length);a.push(...block)}byte(0);chunks.push(new Uint8Array(a))},finish(){chunks.push(new Uint8Array([59]));return new Blob(chunks,{type:'image/gif'})}}}async function makeGif(v){let w=Math.min(+$('width').value,v.videoWidth),h=Math.round(v.videoHeight*w/v.videoWidth),fps=+$('fps').value,start=Math.max(0,+$('start').value),end=Math.min(v.duration,start+Math.min(15,Math.max(1,+$('duration').value)));if(start>=end)throw Error(tr('起点超出视频时长。','Start outside video.'));if(w*h*fps*(end-start)>45000000)throw Error(tr('请缩小宽度、帧率或时长。','Reduce width, FPS or duration.'));let enc=gifEncoder(w,h,Math.max(2,Math.round(100/fps/+$('speed').value))),c=canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});for(let t=start;t<end;t+=1/fps){await seek(v,t);ctx.drawImage(v,0,0,w,h);enc.frame(ctx.getImageData(0,0,w,h).data);$('status').textContent=Math.round((t-start)/(end-start)*100)+'%';await new Promise(r=>setTimeout(r,0))}return enc.finish()}
$('run').onclick=async()=>{let fs=[...$('file').files];if(!fs.length){$('status').textContent=tr('请先选择文件','Select files first');return}let v; window.screenKitDiagnostics=null; $('run').disabled=true;document.querySelectorAll('nav button').forEach(b=>b.disabled=true);$('result').hidden=true;$('status').textContent=tr('处理中…','Processing…');try{if(mode==='stitch')output=await stitch(photos(fs));else{v=await video(fs[0]);if(mode==='scroll'&&v.duration>60)throw Error(tr('录屏最长支持60秒。','Recording must be 60 seconds or shorter.'));if(mode==='gif')output=await makeGif(v);else{const prepared=await prepareRecording(v);try{output=await stitch(recording(v,prepared,15))}catch(e){if(!/无法可靠|未检测到|Could not reliably|No reliable/.test(e.message))throw e;$('status').textContent=tr('正在以更高帧率重试…','Retrying at higher frame rate…');output=await stitch(recording(v,prepared,30))}}}if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(output);$('preview').src=url;$('result').hidden=false;$('status').textContent=mode==='gif'?tr('完成','Done'):tr('完成：','Done: ')+window.screenKitDiagnostics.width+' × '+window.screenKitDiagnostics.height+tr(' 像素，已对齐 ',' px, aligned ')+window.screenKitDiagnostics.accepted+tr(' 个关键帧',' keyframes')+(mode==='scroll'?tr('；裁剪顶部/底部：','; crop top/bottom: ')+window.screenKitDirection.sourceTop+' / '+window.screenKitDirection.sourceBottom+' px':'');}catch(e){$('status').textContent=e.message}finally{if(v){URL.revokeObjectURL(v.src);v.removeAttribute('src');v.load()}$('run').disabled=false;document.querySelectorAll('nav button').forEach(b=>b.disabled=false)}};$('save').onclick=async()=>{if(!output)return;let name='ScreenKit.'+(output.type==='image/gif'?'gif':'png'),f=new File([output],name,{type:output.type});try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name==='AbortError')return}let a=document.createElement('a');a.href=url;a.download=name;a.click()};if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
