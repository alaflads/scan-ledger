'use strict';
const $=id=>document.getElementById(id);
const video=$('video'),photo=$('photo'),overlay=$('overlay'),manifest=$('manifest'),scans=$('scans');
const labels={missing:'Не найден',unexpected:'Лишний',rescan:'Повтор скана',manifest_duplicate:'Дубль в документе',edge_space:'Пробел у края',same_frame:'Одинаковые коды в кадре'};
let liveFrame,detailEvery,lastHit,activeCodes,updateTimer,flashTimer,report,offset,epoch=0,stream,clip,worker,watchdog,mode='',example=false;
const seenTwice=new Set();
const lines=s=>s.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).filter(Boolean);
const visible=s=>s.replaceAll('\x1d','␝');
const say=s=>$('state').textContent=s;
let targets=new Set(),audioContext,lastSignal=-Infinity;
const goal=$('goal');
function showGoal(codes){
 const manual=goal.validity.valid?Number(goal.value):0;
 const limit=manual||targets.size;
 let n=codes.size;
 if(!manual&&limit){n=0;for(const code of targets)if(codes.has(code))n++}
 $('total').textContent=limit?n+' / '+limit:n;
 $('unit').textContent=!limit?'уникальных':manual?'шт.':'по списку';
 $('hud').classList.toggle('done',!!limit&&n===limit);
 $('progress').textContent=!goal.validity.valid?'Введите целое число от 1 до 999999.':
  !limit?'':(manual?'По количеству ':'По списку ')+n+' / '+limit+' · '+
  (n<limit?'Осталось '+(limit-n):n>limit?'Сверх цели '+(n-limit):'Цель достигнута')+
  (!manual&&codes.size>n?' · Вне списка '+(codes.size-n):'');
}
goal.oninput=()=>showGoal((mode&&activeCodes)||new Set(lines(scans.value)));
$('buzzLabel').hidden=typeof navigator.vibrate!=='function';
function arm(){
 if(!$('sound').checked)return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;
  audioContext??=new Audio();
  audioContext.resume().catch(()=>{});
 }catch{}
}
$('sound').onchange=arm;
function signal(){
 if(performance.now()-lastSignal<140)return;
 lastSignal=performance.now();
 try{if($('buzz').checked)navigator.vibrate?.(35)}catch{}
 if(!$('sound').checked||audioContext?.state!=='running')return;
 try{
  const ac=audioContext,t=ac.currentTime,osc=ac.createOscillator(),gain=ac.createGain();
  osc.frequency.value=880;
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.09,t+.006);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.09);
  osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.1);
 }catch{}
}

function more(){
 for(const it of report.issues.slice(offset,offset+100)){
  const a=document.createElement('article'),code=document.createElement('code');
  a.textContent=it.flags.map(f=>labels[f]).join(' · ');
  code.textContent=visible(JSON.stringify(it.code).replace(/\\u001d/g,'␝'))+'  ·  Док. '+(it.expectedLines.join(', ')||'—')+' / Скан '+(it.scanLines.join(', ')||'—');
  a.append(code);$('rows').append(a);
 }
 offset+=100;$('more').hidden=offset>=report.issues.length;
}
function update(){
 targets=new Set(lines(manifest.value));
 showGoal(new Set(lines(scans.value)));
 report=reconcile(manifest.value,scans.value);
 const issues=new Map(report.issues.map(i=>[i.code,i])), entries=scans.value.split('\n');
 for(const code of seenTwice){
  const n=entries.indexOf(code);if(n<0)continue;
  if(!issues.has(code)){
   const i={code,expectedLines:[manifest.value.split('\n').indexOf(code)+1],scanLines:[n+1],flags:[]};
   report.issues.push(i);report.matched--;
  }
  (issues.get(code)||report.issues.at(-1)).flags.push('same_frame');report.ok=false;
 }
 const {expectedUnique:a,observedUnique:b}=report;
 if(!a)report.issues=report.issues.filter(i=>(i.flags=i.flags.filter(f=>f!=='unexpected')).length);
 $('expected').textContent=a;$('actual').textContent=b;$('issues').textContent=a||report.issues.length?report.issues.length:'—';
 $('result').textContent=!a?'Для сверки добавьте документ':report.ok?'Все коды совпали':'Без замечаний — '+report.matched+' из '+a;
 $('rows').replaceChildren();offset=0;more();
 for(const id of ['excel','csv','json'])$(id).disabled=!(a||b);
}
$('more').onclick=more;manifest.oninput=scans.oninput=update;
function stop(keep=false){
 motion.clear();video.onseeked=video.onerror=null;
 epoch++;clearTimeout(watchdog);
 clearTimeout(flashTimer);clearTimeout(updateTimer);updateTimer=null;
 if(activeCodes){update();activeCodes=null}
 document.body.classList.remove('running');$('stage').classList.remove('on','found');
 $('camera').classList.remove('active');$('hud').hidden=true;if(!keep){worker?.terminate();worker=null;}
 stream?.getTracks().forEach(t=>t.stop());stream=null;
 video.pause();video.srcObject=null;video.removeAttribute('src');video.load();
 if(clip)URL.revokeObjectURL(clip);clip=null;mode='';
 $('camera').textContent='Начать сканирование';scans.readOnly=false;
 video.hidden=true;overlay.hidden=true;
}
function reset(){
 stop();$('goal').value='';example=false;manifest.value=scans.value='';seenTwice.clear();update();photo.hidden=true;$('sample').hidden=false;
 $('badge').textContent='Пример · 12 кодов';say('Сессия очищена. Можно начать новую партию.');
}
const populated=()=>!!(scans.value||manifest.value||$('goal').value);
$('clear').onclick=()=>{if(!populated()||confirm('Удалить все коды текущей партии?'))reset()};
function start(kind){
 if(example&&kind!=='demo'){const target=goal.value;reset();goal.value=target}
 stop(!mode);mode=kind;liveFrame=0;detailEvery=3;lastHit=performance.now();example=kind==='demo';
 $('sample').hidden=photo.hidden=true;
 $('badge').textContent={live:'Камера',clip:'Видео',demo:'Учебная партия',image:'Фото'}[kind];
 activeCodes=new Set(lines(scans.value));
 if(kind==='live'||kind==='clip'){
  $('hud').hidden=false;showGoal(activeCodes);$('delta').textContent='';
  $('stage').classList.add('on');$('camera').classList.add('active');
  if(kind==='live')document.body.classList.add('running');
 }
 $('camera').textContent='Стоп';scans.readOnly=true;
 say('Подготовка сканера…');return epoch;
}
function initReader(){
 if(!worker){
  const u=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
  worker=new Worker(u);URL.revokeObjectURL(u);
 }
}
function decode(frame,live){
 initReader();
 return new Promise((resolve,reject)=>{
  watchdog=setTimeout(()=>reject(Error('timeout')),25000);
  worker.onerror=reject;
  worker.onmessage=({data})=>{clearTimeout(watchdog);data.error?reject(Error(data.error)):resolve(data.hits)};
  worker.postMessage({frame,live},[frame.data.buffer]);
 });
}
const buffer=document.createElement('canvas'),ctx=buffer.getContext('2d',{willReadFrequently:true});
function outline(pen,p,duplicate,W,unread=false){
  pen.lineWidth=Math.max(3,W/210);pen.strokeStyle=duplicate?'#fb8b15':'#00b779';pen.fillStyle=duplicate?'#fa991630':'#00b77924';
  if(unread){pen.strokeStyle='#ffce00';pen.fillStyle='#ffce0024';pen.setLineDash([pen.lineWidth*2,pen.lineWidth])}
  pen.beginPath();for(const point of [p.topLeft,p.topRight,p.bottomRight,p.bottomLeft])pen.lineTo(point.x,point.y);
  pen.closePath();pen.fill();pen.stroke();
}
// Display only. The ledger accepts data exclusively from the decoder.
const motion=(()=>{
 const thumb=document.createElement('canvas'),g=thumb.getContext('2d',{willReadFrequently:true});
 let boxes=[],pending=[],previous,raf,lastTime=-1;
 function sample(src){
  const width=src.videoWidth||src.width,height=src.videoHeight||src.height;
  const k=192/Math.max(width,height),w=Math.round(width*k),h=Math.round(height*k);
  if(thumb.width!==w||thumb.height!==h){thumb.width=w;thumb.height=h}
  g.drawImage(src,0,0,w,h);
  return {w,h,data:g.getImageData(0,0,w,h).data};
 }
 // Match a small, textured patch. Drop the box on blur, occlusion or ambiguity.
 function move(box,a,b){
  const {w,h}=a;
  if(w!==b.w||h!==b.h)return false;
  const x=Math.round(box.x),y=Math.round(box.y),r=box.r;
  if(x<r||y<r||x+r>=w||y+r>=h)return false;
  const at=(y*w+x)*4+1,step=Math.max(1,Math.floor(r/3));
  let best=Infinity,dx=0,dy=0,n=0,avg=0,energy=0;
  for(let i=-r;i<=r;i+=step)for(let j=-r;j<=r;j+=step){
   const v=a.data[at+4*(i*w+j)];avg+=v;energy+=v*v;n++;
  }
  const contrast=Math.sqrt(energy/n-(avg/n)**2);
  if(contrast<12)return false;
  function test(u,v){
   if(x+u<r||x+u+r>=w||y+v<r||y+v+r>=h)return;
   const d=4*(u+v*w);let err=0;
   for(let i=-r;i<=r;i+=step){
    const row=at+i*w*4;
    for(let j=-r;j<=r;j+=step){
     const idx=row+4*j;err+=Math.abs(a.data[idx]-b.data[idx+d]);
    }
    if(err>=best)return;
   }
   best=err;dx=u;dy=v;
  }
  test(0,0);
  if(best>n*9){
   const limit=Math.min(16,2*r);
   for(let v=-limit;v<=limit;v++)for(let u=-limit;u<=limit;u++)test(u,v);
  }
  if(best/n>Math.min(43,contrast*.82))return false;
  box.x+=dx;box.y+=dy;box.dx+=dx;box.dy+=dy;return true;
 }
 function render(){
  const pen=overlay.getContext('2d'),W=overlay.width,H=overlay.height;
  pen.clearRect(0,0,W,H);
  for(const box of boxes){
   pen.save();pen.translate(box.dx*W/previous.w,box.dy*H/previous.h);
   pen.scale(W/box.width,H/box.height);
   outline(pen,box.p,box.duplicate,box.width,box.unread);pen.restore();
  }
 }
 function tick(){
  raf=requestAnimationFrame(tick);
  const now=performance.now();
  if(boxes.some(b=>now>b.until)){boxes=boxes.filter(b=>now<=b.until);render()}
  if(video.readyState<2||!video.videoWidth||lastTime===video.currentTime)return;
  lastTime=video.currentTime;
  if(!boxes.length&&!pending.length)return;
  const frame=sample(video);
  if(pending.length&&pending.length<8)pending.push(frame);
  if(boxes.length){
   boxes=boxes.filter(box=>move(box,previous,frame));
   previous=frame;render();
  }
 }
 function begin(src){
  pending=[sample(src)];
  if(!raf)raf=requestAnimationFrame(tick);
 }
 function finish(items,began){
  if(!pending.length)return;
  const now=performance.now();
  boxes=boxes.filter(b=>b.until>now);
  if(items.length&&now-began<420&&pending.length<8){
   let ref=pending[0];
   let current=items.map(({p,duplicate,unread,text})=>{
    const sx=ref.w/overlay.width,sy=ref.h/overlay.height;
    const x=(p.topLeft.x+p.bottomRight.x)*sx/2,y=(p.topLeft.y+p.bottomRight.y)*sy/2;
    const size=Math.hypot(p.topRight.x-p.topLeft.x,p.topRight.y-p.topLeft.y)*sx;
    const r=Math.max(3,Math.min(10,Math.round(size*.42)));
    return {p,duplicate,unread,text,width:overlay.width,height:overlay.height,x,y,r,size,dx:0,dy:0,until:now+(unread?220:650)};
   });
   for(const frame of pending.slice(1)){
    current=current.filter(box=>move(box,ref,frame));ref=frame;
   }
   if(previous&&(previous.w!==ref.w||previous.h!==ref.h))boxes=[];
   previous=ref;
   // Prefer recent successful reads. Never infer a new serial from motion.
   const merged=[];
   for(const box of [...current.filter(b=>!b.unread),...boxes.filter(b=>!b.unread),...current.filter(b=>b.unread)]){
    if(merged.some(b=>(b.text&&b.text===box.text&&!box.duplicate)||
     Math.hypot(b.x-box.x,b.y-box.y)<.48*Math.min(b.size,box.size)))continue;
    merged.push(box);
   }
   boxes=merged.slice(0,128);
  }
  pending=[];render();
 }
 function clear(){cancelAnimationFrame(raf);raf=null;pending=[];boxes=[];previous=null;lastTime=-1}
 return {begin,finish,clear};
})();
async function scan(source,id){
 if(id!==epoch)return;
 const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
 const live=mode==='live',began=performance.now();
 // Periodically keep finer modules while leaving most frames at low latency.
 const detail=live&&++liveFrame%detailEvery===0;
 const scale=Math.min(1,(live?(detail?1440:liveFrame%2?720:960):mode==='clip'?1440:3000)/Math.max(w,h));
 const W=Math.round(w*scale),H=Math.round(h*scale);
 if(!W||!H)throw Error('empty');
 if(buffer.width!==W||buffer.height!==H){buffer.width=W;buffer.height=H}
 ctx.drawImage(source,0,0,W,H);
 if(!live&&mode!=='clip'){
  photo.width=W;photo.height=H;photo.getContext('2d').drawImage(buffer,0,0);photo.hidden=false;
 }
 const tracking=live&&source===video,items=[];
 if(tracking)motion.begin(source);
 const detected=await decode(ctx.getImageData(0,0,W,H),live);if(id!==epoch)return;
 const hits=detected.filter(d=>!d.unread);
 if(detail){detailEvery=performance.now()-began>180?6:3;liveFrame=0}
 if(overlay.width!==W||overlay.height!==H){overlay.width=W;overlay.height=H}
 overlay.hidden=false;overlay.getContext('2d').clearRect(0,0,W,H);
 const pen=overlay.getContext('2d'),known=activeCodes,fresh=[],count=new Map();
 let invalid=0,changed=false;
 for(const {text} of hits)count.set(text,(count.get(text)||0)+1);
 for(const {text,position:p} of hits){
  if(!text||/[\r\n\0]/.test(text)){invalid++;continue}
  const duplicate=count.get(text)>1;
  if(duplicate&&!seenTwice.has(text)){seenTwice.add(text);changed=true}
  if(!known.has(text)){known.add(text);fresh.push(text)}
  if(tracking)items.push({p,duplicate,text});
  else outline(pen,p,duplicate,W);
 }
 if(tracking){
  for(const d of detected)if(d.unread&&d.position?.topLeft&&d.position?.bottomRight&&d.position?.topRight&&d.position?.bottomLeft)items.push({p:d.position,unread:true});
  motion.finish(items,began);
 }
 if(fresh.length)scans.value+=(scans.value&&!scans.value.endsWith('\n')?'\n':'')+fresh.join('\n');
 if(fresh.length||changed){
  if(mode==='live'||mode==='clip'){
   showGoal(known);if(live&&fresh.length)signal();$('delta').textContent=fresh.length?'+'+fresh.length:'Повтор';
   $('stage').classList.add('found');clearTimeout(flashTimer);
   flashTimer=setTimeout(()=>{$('stage').classList.remove('found');$('delta').textContent=''},400);
   if(!updateTimer)updateTimer=setTimeout(()=>{updateTimer=null;update()},450);
  }else update();
 }
 if(live&&!invalid){
  if(detected.length>hits.length){say('Жёлтый пунктир — задержите камеру на коде.');return}
  if(hits.length)lastHit=performance.now();
  if(!hits.length&&performance.now()-lastHit<900)return;
  say(hits.length?'В последнем удачном кадре '+hits.length+' · Всего уникальных '+known.size+'':
   known.size?'Считано '+known.size+' · Продолжайте сканирование или нажмите «Стоп».':'Наведите камеру на коды. Если они мелкие, подойдите ближе.');
  return;
 }
 say((hits.length?'В кадре '+hits.length+' · Новых '+fresh.length+' · Всего уникальных '+known.size:'Коды не найдены. Поднесите камеру ближе или выберите более чёткий снимок.')+(invalid?' Пропущено с недопустимыми символами: '+invalid:''));
}
function fail(id,e){
 if(id!==epoch)return;console.warn(e);stop();$('badge').textContent='Остановлено';
 say(e.name==='NotAllowedError'?'Разрешите камеру в настройках браузера или загрузите фото.':e.message==='https'?'Камера требует HTTPS или localhost. Можно загрузить снимок.':'Не удалось обработать источник. Попробуйте фото в JPEG или PNG.');
}
async function still(src,isDemo){
 const id=start(isDemo?'demo':'image');
 try{
  const img=new Image();img.src=src;await img.decode();if(id!==epoch)return;
  await scan(img,id);
  if(id===epoch){mode='';scans.readOnly=false;$('camera').textContent='Начать сканирование'}
 }catch(e){fail(id,e)}finally{if(!isDemo)URL.revokeObjectURL(src)}
}
$('demo').onclick=()=>{
 if(populated()&&!confirm('Заменить текущую партию учебными данными?'))return;
 reset();manifest.value=sampleCodes.replace('SL-DEMO-0012-X43','SL-DEMO-0099-XX');update();
 still($('sample').src,true);
};
function halt(){
 stop();$('badge').textContent='Пауза';say('Сканирование завершено. Всего уникальных кодов — '+report.observedUnique+'. Сохраните отчёт до закрытия страницы.');
}
async function moving(file){
 const id=start(file?'clip':'live');
 try{
  if(!file)arm();
  if(file){clip=URL.createObjectURL(file);video.src=clip}
  else{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('https');
   const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
   if(id!==epoch){s.getTracks().forEach(t=>t.stop());return}
   stream=s;video.srcObject=s;
  }
  video.hidden=false;await video.play();
  if(file){
   video.pause();
   if(!Number.isFinite(video.duration))throw Error('duration');
   const total=Math.max(1,Math.ceil(video.duration*3));
   for(let i=0;i<total&&id===epoch;i++){
    const t=Math.min(video.duration*0.99,(i+0.2)/3);
    if(video.currentTime!==t)await new Promise((resolve,reject)=>{
     video.onseeked=resolve;video.onerror=reject;video.currentTime=t;
    });
    if(id!==epoch)return;
    $('badge').textContent='Кадр '+(i+1)+' / '+total;
    await scan(video,id);
   }
   if(id===epoch){halt();$('badge').textContent='Видео обработано'}
   return;
  }
  while(id===epoch){
   const began=performance.now();
   if(video.readyState>=2)await scan(video,id);
   if(id!==epoch)return;
   if(video.ended){halt();return}
   await new Promise(r=>setTimeout(r,Math.max(0,32-(performance.now()-began))));
  }
 }catch(e){fail(id,e)}
}
$('camera').onclick=()=>mode?halt():moving();
$('load').onclick=()=>$('files').click();
$('files').onchange=e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 if(file.type.startsWith('video/'))moving(file);else still(URL.createObjectURL(file),false);
};
$('import').onclick=()=>$('txt').click();
$('txt').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 if(manifest.value&&!confirm('Заменить список документа?'))return;
 const s=await f.text();if(example)reset();manifest.value=s;update();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='live')halt()});
window.addEventListener('pagehide',stop);
function save(ext,body,type){
 const a=document.createElement('a');a.download='scan-ledger.'+ext;
 a.href=URL.createObjectURL(new Blob([body],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function table(){
 update();
 const a=lines(manifest.value),b=lines(scans.value),map=new Map(report.issues.map(i=>[i.code,i]));
 const expected=new Set(a),observed=new Set(b);
 return [['Код (␝ = GS)','Документ','Скан','Статус'],...Array.from(new Set([...a,...b]),s=>{
  const i=map.get(s);return [visible(s),i?i.expectedLines.length:+expected.has(s),i?i.scanLines.length:+observed.has(s),i?i.flags.map(f=>labels[f]).join(', '):a.length?'Совпадает':'Без сверки'];
 })];
}
$('json').onclick=()=>{update();save('json',JSON.stringify({...report,manifest:manifest.value,scans:scans.value},null,2),'application/json')};
$('csv').onclick=()=>save('csv','\uFEFF'+table().map(row=>row.map(x=>'"'+(/^[\s]*[=+@-]/.test(x)?"'":'')+String(x).replaceAll('"','""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8');
$('excel').onclick=()=>{
 const book=XLSX.utils.book_new(),sheet=XLSX.utils.aoa_to_sheet(table());
 sheet['!cols']=[{wch:58},{wch:16},{wch:12},{wch:38}];sheet['!autofilter']={ref:sheet['!ref']};
 XLSX.utils.book_append_sheet(book,sheet,'Сверка');
 save('xlsx',XLSX.write(book,{type:'array',bookType:'xlsx'}),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
};
update();

try{initReader()}catch{say('Распознавание заблокировано браузером. Доступна ручная сверка.')}
