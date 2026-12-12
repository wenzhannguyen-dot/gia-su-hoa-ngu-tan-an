'use strict';
(() => {
 const exam=location.pathname.split('/').pop().split('.')[0];
 if(!/^H4GS(0[7-9]|1[0-5])$/.test(exam))return;
 let shell,play,stop,status,clip=null,audio=null,playing=null,frame=0,serial=0;
 const add=(p,tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;p.append(e);return e};
 function stopClip(message=''){
  serial++;playing=null;if(frame)cancelAnimationFrame(frame);frame=0;if(audio)audio.pause();
  if(stop)stop.hidden=true;if(status)status.textContent=message;
 }
 function monitor(){
  if(!playing||!audio)return;
  if(audio.ended||(!audio.seeking&&audio.currentTime>=playing.end-.04)){stopClip('Đã hết đoạn.');return}
  if(frame)cancelAnimationFrame(frame);
  if(!audio.paused)frame=requestAnimationFrame(monitor);
 }
 function currentClip(n,a,b,active){
  if(active||n<1||n>32||typeof HSK4App!=='object')return null;
  const timeline=HSK4App.listeningTimeline, file=HSK4App.audioPlan?.source?.src;
  if(file!==exam+'.mp3'||!Array.isArray(timeline))return null;
  const group=timeline.filter(s=>s.type==='question'&&s.q>=a&&s.q<=b);
  if(!group.length||!group.some(s=>s.q===n))return null;
  const start=Math.min(...group.map(s=>s.start)),end=Math.max(...group.map(s=>s.end));
  return start>=0&&end>start?{file,start,end,a,b}:null;
 }
 function playClip(){
  if(!clip)return;
  stopClip();const requested=clip,key=serial;
  try{
   if(!audio){
    audio=new Audio();audio.preload='metadata';
    audio.addEventListener('timeupdate',monitor);
    audio.addEventListener('playing',monitor);
    audio.addEventListener('ended',()=>{if(playing)stopClip('Đã hết đoạn.')});
    audio.addEventListener('error',()=>{if(playing)stopClip('Không tải được MP3. Thử lại.')});
   }
   const url=new URL(requested.file,location.href).href;
   if(audio.src!==url)audio.src=url;
   playing=requested;audio.currentTime=requested.start;
   const started=audio.play();stop.hidden=false;status.textContent='Đang phát '+(requested.a===requested.b?'câu '+requested.a:'câu '+requested.a+'–'+requested.b)+'.';
   if(started?.then)started.then(()=>{if(serial===key)monitor()}).catch(()=>{if(serial===key)stopClip('Chạm nút Nghe để phát lại.')});
  }catch(_){if(serial===key)stopClip('Chạm nút Nghe để phát lại.')}
 }
 function mount(){
  const css=add(document.head,'style');
  css.textContent=`
  .h4-study-shell[hidden],.h4-study-shell [hidden]{display:none!important}
  .h4-study-shell{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));z-index:70;font:15px/1.5 Arial,"Microsoft YaHei",sans-serif;color:#182522}
  .h4-study-dock{display:flex;align-items:center;justify-content:flex-end;gap:6px}
  .h4-study-play,.h4-study-stop{background:#fff;color:#245a3a;border:1px solid #8ab495;cursor:pointer;font:inherit;min-height:40px;border-radius:8px;padding:4px 9px;box-shadow:0 2px 8px #0002}
  .h4-study-status{font-size:.82em;color:#38614a;max-width:210px;margin:0 0 5px;text-align:right}
  .h4-study-status:not(:empty){padding:2px 6px;border-radius:4px;background:#fff}
  `;
  shell=add(document.body,'div','h4-study-shell');
  status=add(shell,'div','h4-study-status');status.setAttribute('role','status');
  const dock=add(shell,'div','h4-study-dock');
  play=add(dock,'button','h4-study-play');play.type='button';play.onclick=playClip;
  stop=add(dock,'button','h4-study-stop','Dừng');stop.type='button';stop.hidden=true;stop.onclick=()=>stopClip();
  window.addEventListener('pagehide',()=>stopClip());
 }
 function render(n,submitted=false,a=n,b=n,manual=false,active=false){
  const next=currentClip(n,a,b,active);
  if(!next){hide();return}
  if(!shell)mount();shell.hidden=false;
  stopClip();clip=next;
  play.textContent=a===b?'▶ Nghe câu '+n:'▶ Nghe nhóm '+a+'–'+b;
  if(manual)playClip();
 }
 function hide(){stopClip();clip=null;if(shell)shell.hidden=true}
 window.HSK4Study={render,hide,stop:stopClip};
 // Open directly in untimed practice, while keeping the original submission flow.
 document.addEventListener('DOMContentLoaded',()=>{
  const params=new URLSearchParams(location.search);
  if(params.has('qa')||typeof HSK4App!=='object'||typeof HSK4Portal!=='object')return;
  const portal=document.querySelector('#examPortal');
  const clock=document.querySelector('#timerText');
  const submit=document.querySelector('#submitBtn');
  if(!portal||!clock||!submit)return;
  if(params.get('luyen')==='1')HSK4Portal.init();
  HSK4App.stopExam();
  portal.classList.add('is-hidden');
  clock.textContent='Ôn luyện · không giới hạn thời gian';
  submit.disabled=false;
  HSK4App.showQuestion(1,true);
 }, {once:true});
})();
