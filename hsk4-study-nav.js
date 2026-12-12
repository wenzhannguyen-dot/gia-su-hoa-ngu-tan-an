'use strict';
(() => {
 const D=window.HSK4StudyData;
 if(!/^H4GS0[1-6]$/.test(D?.exam||'')||Object.keys(D.questions||{}).length!==70)return;
 const labels={transcript:'Lời thoại Nghe',prompt:'Câu hỏi / yêu cầu',option:'Lựa chọn',passage:'Bài đọc',word:'Từ bắt buộc',instruction:'Hướng dẫn',reference:'Câu mẫu'};
 let shell,eye,panel,title,content,pyButton,viButton,picker,pickerWrap,play,stop,status;
 let current=0,range='',review=false,showPy=false,showVi=false,clip=null,audio=null,playing=null,frame=0,serial=0;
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
  if(file!==D.exam+'.mp3'||!Array.isArray(timeline))return null;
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
 function visibility(){
  for(const [k,on,b,y,n] of [['py',showPy,pyButton,'Ẩn Pinyin','Hiện Pinyin'],['vi',showVi,viButton,'Ẩn tiếng Việt','Hiện tiếng Việt']]){
   content.querySelectorAll('.h4-study-'+k).forEach(e=>e.hidden=!on);b.textContent=on?y:n;b.setAttribute('aria-pressed',String(on));
  }
 }
 function setOpen(on){panel.hidden=!on;eye.setAttribute('aria-expanded',String(on));eye.setAttribute('aria-label',(on?'Ẩn':'Mở')+' hỗ trợ Pinyin và tiếng Việt')}
 function mount(){
  const css=add(document.head,'style');
  css.textContent='\
  .h4-study-shell[hidden],.h4-study-shell [hidden]{display:none!important}\
  .h4-study-shell{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));z-index:70;font:15px/1.5 Arial,"Microsoft YaHei",sans-serif;color:#182522}\
  .h4-study-eye,.h4-study-play,.h4-study-stop,.h4-study-controls button,.h4-study-controls select{background:white;color:#245a3a;border:1px solid #8ab495;cursor:pointer;font:inherit}\
  .h4-study-eye{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;box-shadow:0 2px 10px #0003}\
  .h4-study-eye[aria-expanded=true]{color:#a9531e}.h4-study-eye svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.9}\
  .h4-study-dock{display:flex;justify-content:flex-end;align-items:center;gap:6px}.h4-study-play,.h4-study-stop{min-height:40px;border-radius:8px;padding:4px 9px;box-shadow:0 2px 8px #0002}\
  .h4-study-panel{box-sizing:border-box;position:absolute;right:0;bottom:56px;width:min(495px,calc(100vw - 28px - env(safe-area-inset-right)));max-height:min(62vh,510px);max-height:min(62dvh,510px);overflow:auto;overscroll-behavior:contain;border:1px solid #8ab495;border-radius:10px;background:#fff;box-shadow:0 4px 18px #0002;padding:12px}\
  .h4-study-head{font-weight:700;margin:0 0 6px;color:#245a3a}.h4-study-controls{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:0 0 8px}.h4-study-controls button,.h4-study-controls select{border-radius:6px;padding:6px 9px}.h4-study-controls button[aria-pressed=true]{background:#dcefe0}\
  .h4-study-kind{color:#38614a;font-size:.89em;margin:10px 0 3px;font-weight:700}.h4-study-line{border-bottom:1px solid #e8eee8;padding:5px 0 7px;overflow-wrap:anywhere}.h4-study-zh,.h4-study-py,.h4-study-vi{white-space:pre-line}.h4-study-zh{font-weight:600}.h4-study-py{color:#9a470f}.h4-study-vi{color:#375263}.h4-study-status{font-size:.82em;color:#38614a}';
  shell=add(document.body,'div','h4-study-shell');
  const dock=add(shell,'div','h4-study-dock');
  play=add(dock,'button','h4-study-play');play.type='button';play.onclick=playClip;
  stop=add(dock,'button','h4-study-stop','Dừng');stop.type='button';stop.hidden=true;stop.onclick=()=>stopClip();
  eye=add(dock,'button','h4-study-eye');eye.type='button';eye.title='Pinyin và nghĩa tiếng Việt';eye.setAttribute('aria-controls','h4gs03-study-panel');
  eye.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"></path><circle cx="12" cy="12" r="2.7"></circle></svg>';
  panel=add(shell,'section','h4-study-panel');panel.id='h4gs03-study-panel';panel.setAttribute('aria-labelledby','h4-study-title');
  title=add(panel,'h2','h4-study-head');title.id='h4-study-title';
  const controls=add(panel,'div','h4-study-controls');
  pyButton=add(controls,'button','','Hiện Pinyin');pyButton.type='button';pyButton.onclick=()=>{showPy=!showPy;visibility()};
  viButton=add(controls,'button','','Hiện tiếng Việt');viButton.type='button';viButton.onclick=()=>{showVi=!showVi;visibility()};
  pickerWrap=add(controls,'label','','Câu: ');picker=add(pickerWrap,'select');picker.setAttribute('aria-label','Chọn câu trong nhóm');
  picker.onchange=()=>{const [a,b]=range.split(':').map(Number);render(Number(picker.value),review,a,b,false,!clip,true)};
  status=add(panel,'div','h4-study-status');status.setAttribute('role','status');
  content=add(panel,'div','h4-study-text');
  eye.onclick=()=>setOpen(panel.hidden);
  shell.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){setOpen(false);eye.focus();e.stopPropagation()}});
  window.addEventListener('pagehide',()=>stopClip());
  setOpen(false);
 }
 function render(n,submitted=false,a=n,b=n,manual=false,active=false,panelOnly=false){
  const row=D.questions[String(n)];if(!row?.lines?.length){hide();return}
  if(!shell)mount();shell.hidden=false;
  if(!panelOnly){
   stopClip();clip=currentClip(n,a,b,active);play.hidden=!clip;
   if(clip){play.textContent=a===b?'▶ Nghe câu '+n:'▶ Nghe nhóm '+a+'–'+b;if(manual)playClip()}
  }
  const key=a+':'+b;
  if(range!==key){picker.replaceChildren();pickerWrap.hidden=a>=b;for(let k=a;k<=b;k++){const o=add(picker,'option','',String(k));o.value=String(k)}range=key}
  picker.value=String(n);if(current===n&&review===Boolean(submitted))return;current=n;review=Boolean(submitted);
  title.textContent='Câu '+n+' · '+(n<=32?'Nghe':n<=64?'Đọc':'Viết');content.replaceChildren();let prev='';
  for(const x of row.lines){
   if(x.kind==='reference'&&!review)continue;
   if(x.kind!==prev){add(content,'div','h4-study-kind',labels[x.kind]||'Văn bản');prev=x.kind}
   const line=add(content,'div','h4-study-line'),prefix=x.label?x.label+(x.label.length===1?'. ':': '):'';
   add(line,'div','h4-study-zh',prefix+x.zh).lang='zh-Hans';add(line,'div','h4-study-py',x.py).lang='zh-Latn-pinyin';add(line,'div','h4-study-vi',x.vi).lang='vi';
  }
  panel.scrollTop=0;visibility();
 }
 function hide(){stopClip();clip=null;if(shell){setOpen(false);shell.hidden=true}}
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

