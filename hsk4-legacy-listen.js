'use strict';
(() => {
 const exam=location.pathname.split('/').pop().split('.')[0];
 if(!/^H4GS(0[7-9]|1[0-5])$/.test(exam))return;
 let D=null,last=null;
 fetch('./'+exam.toLowerCase()+'-study-data.json',{credentials:'same-origin'})
  .then(r=>r.ok?r.json():null).then(data=>{
   if(data?.exam!==exam||Object.keys(data?.questions||{}).length!==70)return;
   D=data;
   if(last)render(last.n,last.submitted,last.a,last.b,false,last.active,true);
  }).catch(()=>{});
 const labels={transcript:'Lời thoại Nghe',prompt:'Câu hỏi / yêu cầu',option:'Lựa chọn',passage:'Bài đọc',word:'Từ bắt buộc',instruction:'Hướng dẫn',reference:'Câu mẫu'};
 let shell,eye,panel,title,content,pyButton,viButton,play,stop,status,anchor,observer;
 let current=0,review=false,showPy=false,showVi=false,clip=null,audio=null,playing=null,frame=0,serial=0;
 const add=(p,tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;p.append(e);return e};
 function stopClip(message=''){
  serial++;playing=null;if(frame)cancelAnimationFrame(frame);frame=0;if(audio)audio.pause();
  if(stop)stop.hidden=true;if(status)status.textContent=message;
 }
 function monitor(){
  if(!playing||!audio)return;
  if(audio.ended||(!audio.seeking&&audio.currentTime>=playing.end)){stopClip('Đã hết đoạn.');return}
  if(frame)cancelAnimationFrame(frame);
  if(!audio.paused)frame=requestAnimationFrame(monitor);
 }
 // Playback-only boundaries; original MP3 and exam timing are unchanged.
 const cleanBoundaries={"H4GS07":{"2":43.45,"4":72.423,"11":229.955,"13":279.4,"14":304.37,"16":394.827,"18":475.003},"H4GS08":{"5":97.982,"9":202.303,"12":276.009,"15":388.295,"17":451.383},"H4GS09":{"5":89.314,"6":110.321,"8":164.475,"15":363.871,"18":447.299},"H4GS10":{"1":27.68,"4":112.08,"6":161.387,"7":190.222,"11":328.419,"12":364.804,"18":614.124},"H4GS11":{"1":27.678,"2":44.942,"4":84.259,"5":103.466,"6":118.405,"7":138.3,"8":178.995,"9":213.423,"11":266.851,"12":295.005,"13":320.1,"14":348.482,"16":436.231,"17":462.015,"18":489.891},"H4GS12":{"5":101.802,"9":200.999,"14":351.73,"18":516.615},"H4GS13":{"5":85.826,"6":99.717,"8":156.005,"11":235.087},"H4GS14":{"1":27.678,"2":40.586,"3":52.807,"5":88.53,"7":118.256,"18":453.355},"H4GS15":{"2":43.534,"3":59.563,"4":71.505,"5":88.822,"7":121.188,"8":161.828,"11":245.647,"12":270.081,"15":386.855,"18":470.723}};
 function currentClip(n,a,b,active){
  if(active||n<1||n>32||typeof HSK4App!=='object')return null;
  const timeline=HSK4App.listeningTimeline, file=HSK4App.audioPlan?.source?.src;
  if(file!==exam+'.mp3'||!Array.isArray(timeline))return null;
  const group=timeline.filter(s=>s.type==='question'&&s.q>=a&&s.q<=b);
  if(!group.length||!group.some(s=>s.q===n))return null;
  const mappedStart=Math.min(...group.map(s=>s.start)),mappedEnd=Math.max(...group.map(s=>s.end));
  const fixes=cleanBoundaries[exam];
  const next=timeline.filter(s=>s.type==='question'&&s.q===b+1);
  const nextStart=next.length?Math.min(...next.map(s=>s.start)):null;
  const start=fixes?.[a]??mappedStart;
  const end=(nextStart!==null&&Math.abs(nextStart-mappedEnd)<.09&&Number.isFinite(fixes?.[b+1]))?fixes[b+1]:mappedEnd;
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
 function anchorDock(){
  if(!shell||shell.hidden)return;
  const box=document.querySelector('#contentBody .question-answer-container');
  if(!box)return;
  if(box!==anchor){if(anchor)observer?.unobserve(anchor);anchor=box;observer?.observe(box)}
  const r=box.getBoundingClientRect(),right=Math.min(r.right,window.innerWidth);
  const footer=document.querySelector('.sidebar-right');
  const bar=footer&&getComputedStyle(footer).position==='fixed'?footer.getBoundingClientRect():null;
  const bottom=Math.min(r.bottom,window.innerHeight,bar&&bar.top>0&&bar.width>window.innerWidth*.6?bar.top:window.innerHeight);
  const left=Math.max(r.left,0),top=Math.max(r.top,0);
  const outside=bottom-top<57||right-left<122;
  shell.toggleAttribute('data-outside-frame',outside);
  if(outside)return;
  shell.style.right=Math.max(8,window.innerWidth-right+12)+'px';
  shell.style.bottom=Math.max(8,window.innerHeight-bottom+12)+'px';
  shell.style.setProperty('--h4-frame-width',Math.max(96,right-left-24)+'px');
  shell.style.setProperty('--h4-panel-height',Math.max(56,bottom-top-78)+'px');
 }
 function watchDock(){
  observer=typeof ResizeObserver==='function'?new ResizeObserver(anchorDock):null;
  window.addEventListener('resize',anchorDock,{passive:true});
  window.addEventListener('scroll',anchorDock,{passive:true,capture:true});
 }
 function alignArrows(a,b,active){
  if(active||document.documentElement.dataset.hskPractice!=='1')return;
  for(const [cls,num] of [['.btn-prev',a-1],['.btn-next',b+1]]){
   const button=document.querySelector('#contentBody '+cls+'[data-example-id]');
   if(!button||num<1||num>70)continue;
   button.removeAttribute('data-example-id');
   button.dataset.nav=String(num);
  }
 }
 function mount(){
  const css=add(document.head,'style');
  css.textContent='\
  .h4-study-shell[hidden],.h4-study-shell [hidden]{display:none!important}\
  .h4-study-shell[data-outside-frame]{visibility:hidden}\
  .h4-study-shell{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));z-index:70;pointer-events:none;font:15px/1.5 Arial,"Microsoft YaHei",sans-serif;color:#182522}\
  .h4-study-eye,.h4-study-play,.h4-study-stop,.h4-study-controls button,.h4-study-controls select{background:white;color:#245a3a;border:1px solid #8ab495;cursor:pointer;font:inherit}\
  .h4-study-shell button,.h4-study-panel{pointer-events:auto}.h4-study-eye{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;box-shadow:0 2px 10px #0003}\
  .h4-study-eye[aria-expanded=true]{color:#a9531e}.h4-study-eye svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.9}\
  .h4-study-dock{display:flex;justify-content:flex-end;align-items:center;gap:6px}.h4-study-play,.h4-study-stop{min-height:40px;border-radius:8px;padding:4px 9px;box-shadow:0 2px 8px #0002}\
  .h4-study-panel{box-sizing:border-box;position:absolute;right:0;bottom:56px;width:min(495px,var(--h4-frame-width,calc(100vw - 28px)));max-height:min(62vh,510px,var(--h4-panel-height,510px));max-height:min(62dvh,510px,var(--h4-panel-height,510px));overflow:auto;overscroll-behavior:contain;border:1px solid #8ab495;border-radius:10px;background:#fff;box-shadow:0 4px 18px #0002;padding:12px}\
  .h4-study-head{font-weight:700;margin:0 0 6px;color:#245a3a}.h4-study-controls{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:0 0 8px}.h4-study-controls button,.h4-study-controls select{border-radius:6px;padding:6px 9px}.h4-study-controls button[aria-pressed=true]{background:#dcefe0}\
  .h4-study-option{display:grid;grid-template-columns:26px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}.h4-study-option-label{font-weight:700}.h4-study-qnumber{font-size:.95em;margin:9px 0 2px;padding-top:5px;border-top:1px solid #e8eee8}.h4-study-qnumber[aria-current=true]{color:#235c34}@media(max-width:500px){.h4-study-option{grid-template-columns:24px minmax(0,1fr);grid-auto-flow:row;gap:2px 6px}.h4-study-option>.h4-study-zh,.h4-study-option>.h4-study-py,.h4-study-option>.h4-study-vi{grid-column:2}.h4-study-option-label{grid-row:1}}.h4-study-kind{color:#38614a;font-size:.89em;margin:10px 0 3px;font-weight:700}.h4-study-line{border-bottom:1px solid #e8eee8;padding:5px 0 7px;overflow-wrap:anywhere}.h4-study-zh,.h4-study-py,.h4-study-vi{white-space:pre-line}.h4-study-zh{font-weight:600}.h4-study-py{color:#9a470f}.h4-study-vi{color:#375263}.h4-study-status{font-size:.82em;color:#38614a;text-align:right}.h4-study-status:not(:empty){margin-top:3px;padding:2px 6px;border-radius:4px;background:#fff}';
  shell=add(document.body,'div','h4-study-shell');
  const dock=add(shell,'div','h4-study-dock');
  play=add(dock,'button','h4-study-play');play.type='button';play.hidden=true;play.onclick=playClip;
  stop=add(dock,'button','h4-study-stop','Dừng');stop.type='button';stop.hidden=true;stop.onclick=()=>stopClip();
  eye=add(dock,'button','h4-study-eye');eye.type='button';eye.title='Pinyin và nghĩa tiếng Việt';eye.setAttribute('aria-controls','h4gs03-study-panel');
  eye.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"></path><circle cx="12" cy="12" r="2.7"></circle></svg>';
  panel=add(shell,'section','h4-study-panel');panel.id='h4gs03-study-panel';panel.setAttribute('aria-labelledby','h4-study-title');
  title=add(panel,'h2','h4-study-head');title.id='h4-study-title';
  const controls=add(panel,'div','h4-study-controls');
  pyButton=add(controls,'button','','Hiện Pinyin');pyButton.type='button';pyButton.onclick=()=>{showPy=!showPy;visibility()};
  viButton=add(controls,'button','','Hiện tiếng Việt');viButton.type='button';viButton.onclick=()=>{showVi=!showVi;visibility()};
  status=add(shell,'div','h4-study-status');status.setAttribute('role','status');
  content=add(panel,'div','h4-study-text');
  eye.onclick=()=>setOpen(panel.hidden);
  shell.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){setOpen(false);eye.focus();e.stopPropagation()}});
  window.addEventListener('pagehide',()=>stopClip());
  setOpen(false);watchDock();
 }
 function render(n,submitted=false,a=n,b=n,manual=false,active=false,panelOnly=false){
  last={n,submitted,a,b,active};
  alignArrows(a,b,active);window.HSK4Report?.showQuestion(n,submitted,a,b);
  const row=D?.questions?.[String(n)];
  if(!row?.lines?.length&&!currentClip(n,a,b,active)){hide(false);return}
  if(!shell)mount();shell.hidden=false;eye.hidden=!row?.lines?.length;
  if(eye.hidden)setOpen(false);
  if(!panelOnly){
   stopClip();clip=currentClip(n,a,b,active);play.hidden=!clip;
   if(clip){play.textContent=a===b?'▶ Nghe câu '+n:'▶ Nghe nhóm '+a+'–'+b;if(manual)playClip()}
  }
  anchorDock(); if(!row?.lines?.length)return; if(current===n&&review===Boolean(submitted))return;current=n;review=Boolean(submitted);
  title.textContent='Câu '+(a===b?n:a+'–'+b)+' · '+(n<=32?'Nghe':n<=64?'Đọc':'Viết');content.replaceChildren();
  const pack=Array.from({length:b-a+1},(_,i)=>[a+i,D.questions[String(a+i)]?.lines||[]]);
  const sharedKinds=new Set(['transcript','passage']);
  const oneLine=(x)=>{
   const opt=x.kind==='option'&&/^[A-Z]$/.test(x.label||'');
   const line=add(content,'div','h4-study-line'+(opt?' h4-study-option':''));
   const roles={男:['Nán: ','Nam: '],女:['Nǚ: ','Nữ: '],甲:['Jiǎ: ','A: '],乙:['Yǐ: ','B: '],旁白:['Pángbái: ','Lời dẫn: ']};
   const role=roles[x.label];
   const prefix=opt?'':x.label?x.label+(x.label.length===1?'：':': '):'';
   if(opt)add(line,'div','h4-study-option-label',x.label+'.');
   add(line,'div','h4-study-zh',prefix+x.zh).lang='zh-Hans';add(line,'div','h4-study-py',(role?.[0]||'')+x.py).lang='zh-Latn-pinyin';add(line,'div','h4-study-vi',(role?.[1]||'')+x.vi).lang='vi';
  };
  let prev='';
  const display=(x)=>{if(x.kind==='reference'&&!review)return;if(x.kind!==prev){add(content,'div','h4-study-kind',labels[x.kind]||'Văn bản');prev=x.kind}oneLine(x)};
  const seen=new Set();
  for(const [,ls] of pack)for(const x of ls)if(sharedKinds.has(x.kind)){const k=x.kind+'|'+x.label+'|'+x.zh;if(!seen.has(k)){seen.add(k);display(x)}}
  const options=(ls)=>ls.filter(x=>x.kind==='option');
  const sameBank=pack.length>1&&options(pack[0][1]).length>0&&pack.every(([,ls])=>JSON.stringify(options(ls))===JSON.stringify(options(pack[0][1])));
  if(sameBank)for(const x of options(pack[0][1]))display(x);
  for(const [num,ls] of pack){
   const entries=ls.filter(x=>!sharedKinds.has(x.kind)&&!(sameBank&&x.kind==='option')&&(review||x.kind!=='reference'));
   if(!entries.length)continue;
   if(a!==b){const head=add(content,'h3','h4-study-qnumber','Câu '+num);if(num===n)head.setAttribute('aria-current','true');prev=''}
   for(const x of entries)display(x);
  }
  if(!content.childElementCount)add(content,'p','h4-study-empty','Câu này không có chữ ngoài nội dung trên hình. Bài mẫu chỉ hiện sau khi nộp.');
  panel.scrollTop=0;visibility();
 }
 function hide(clear=true){if(clear)last=null;stopClip();clip=null;if(shell){setOpen(false);shell.hidden=true}}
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
  document.documentElement.dataset.hskPractice='1';
  HSK4App.stopExam();
  portal.classList.add('is-hidden');
  clock.textContent='Ôn luyện · không giới hạn thời gian';
  submit.disabled=false;
  HSK4App.showQuestion(1,true);
  const report=document.createElement('script');report.src='./hsk4-practice-report.js';document.head.append(report);
 }, {once:true});
})();

