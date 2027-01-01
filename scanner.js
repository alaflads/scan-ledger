'use strict';
const $=id=>document.getElementById(id);
const video=$('video'),photo=$('photo'),overlay=$('overlay'),manifest=$('manifest'),scans=$('scans');
const labels={missing:'Не найден',unexpected:'Лишний',rescan:'Повтор скана',manifest_duplicate:'Дубль в документе',edge_space:'Пробел у края',same_frame:'Одинаковые коды в кадре'};
let liveFrame,detailEvery,lastHit,activeCodes,updateTimer,flashTimer,report,offset,epoch=0,stream,clip,worker,watchdog,mode='',example=false;
const seenTwice=new Set();
const lines=s=>s.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).filter(Boolean);
const visible=s=>s.replaceAll('\x1d','␝');
const say=s=>$('state').textContent=s;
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
 video.onseeked=video.onerror=null;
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
 stop();example=false;manifest.value=scans.value='';seenTwice.clear();update();photo.hidden=true;$('sample').hidden=false;
 $('badge').textContent='Пример · 12 кодов';say('Сессия очищена. Можно начать новую партию.');
}
const populated=()=>!!(scans.value||manifest.value);
$('clear').onclick=()=>{if(!populated()||confirm('Удалить все коды текущей партии?'))reset()};
function start(kind){
 if(example&&kind!=='demo')reset();
 stop(!mode);mode=kind;liveFrame=0;detailEvery=3;lastHit=performance.now();example=kind==='demo';
 $('sample').hidden=photo.hidden=true;
 $('badge').textContent={live:'Камера',clip:'Видео',demo:'Учебная партия',image:'Фото'}[kind];
 activeCodes=new Set(lines(scans.value));
 if(kind==='live'||kind==='clip'){
  $('hud').hidden=false;$('total').textContent=activeCodes.size;$('delta').textContent='';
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
async function scan(source,id){
 if(id!==epoch)return;
 const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
 const live=mode==='live',began=performance.now();
 // Periodically keep finer modules while leaving most frames at low latency.
 const detail=live&&Math.max(w,h)>960&&++liveFrame%detailEvery===0;
 const scale=Math.min(1,(live?(detail?1440:960):mode==='clip'?1440:3000)/Math.max(w,h));
 const W=Math.round(w*scale),H=Math.round(h*scale);
 if(!W||!H)throw Error('empty');
 if(buffer.width!==W||buffer.height!==H){buffer.width=W;buffer.height=H}
 ctx.drawImage(source,0,0,W,H);
 if(!live&&mode!=='clip'){
  photo.width=W;photo.height=H;photo.getContext('2d').drawImage(buffer,0,0);photo.hidden=false;
 }
 const hits=await decode(ctx.getImageData(0,0,W,H),live);if(id!==epoch)return;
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
  pen.lineWidth=Math.max(3,W/210);pen.strokeStyle=duplicate?'#fb8b15':'#00b779';pen.fillStyle=duplicate?'#fa991630':'#00b77924';
  pen.beginPath();for(const point of [p.topLeft,p.topRight,p.bottomRight,p.bottomLeft])pen.lineTo(point.x,point.y);
  pen.closePath();pen.fill();pen.stroke();
 }
 if(fresh.length)scans.value+=(scans.value&&!scans.value.endsWith('\n')?'\n':'')+fresh.join('\n');
 if(fresh.length||changed){
  if(mode==='live'||mode==='clip'){
   $('total').textContent=known.size;$('delta').textContent=fresh.length?'+'+fresh.length:'Повтор';
   $('stage').classList.add('found');clearTimeout(flashTimer);
   flashTimer=setTimeout(()=>{$('stage').classList.remove('found');$('delta').textContent=''},400);
   if(!updateTimer)updateTimer=setTimeout(()=>{updateTimer=null;update()},450);
  }else update();
 }
 if(live&&!invalid){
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
   await new Promise(r=>setTimeout(r,Math.max(0,55-(performance.now()-began))));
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
