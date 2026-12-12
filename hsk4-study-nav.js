'use strict';
(() => {
 const D=window.HSK4StudyData;
 if(!/^H4GS0[1-6]$/.test(D?.exam||'')||Object.keys(D.questions||{}).length!==70)return;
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
 const cleanBoundaries={"H4GS01":{"2":117.615,"3":150.49,"4":183.79,"5":220.8,"6":250.96,"7":285.9,"10":452.74,"12":553.21,"13":602.45,"16":769.82,"17":809.17,"18":845.01,"19":881.18,"20":973.6,"22":1037.62,"24":1103.0},"H4GS02":{"2":115.52,"3":148.01,"4":180.47,"5":214.18,"6":250.03,"7":285.44,"10":457.37,"12":544.6,"14":625.235,"15":709.17,"16":752.44,"18":823.58,"19":859.72,"26":1176.63},"H4GS03":{"2":22.33,"3":35.38,"4":53.43,"5":70.28,"6":84.14,"7":99.71,"8":117.08,"9":132.41,"10":147.72,"11":164.5,"14":210.72,"30":491.68},"H4GS04":{"2":21.43,"3":35.69,"5":65.16,"6":81.1,"7":95.53,"8":109.98,"9":124.45,"10":140.98,"11":156.15,"13":187.79,"14":201.75},"H4GS05":{"2":30.21,"3":45.86,"5":85.54,"6":103.03,"7":120.58,"8":137.58,"9":155.54,"11":189.46,"12":204.47,"13":220.54,"14":236.06,"15":248.1},"H4GS06":{"2":24.04,"3":42.04,"4":59.1,"5":74.13,"6":90.52,"7":107.17,"8":123.29,"9":142.31,"10":160.79,"11":178.16,"12":195.71,"13":215.02,"14":231.5}};
 function currentClip(n,a,b,active){
  if(active||n<1||n>32||typeof HSK4App!=='object')return null;
  const timeline=HSK4App.listeningTimeline, file=HSK4App.audioPlan?.source?.src;
  if(file!==D.exam+'.mp3'||!Array.isArray(timeline))return null;
  const group=timeline.filter(s=>s.type==='question'&&s.q>=a&&s.q<=b);
  if(!group.length||!group.some(s=>s.q===n))return null;
  const mappedStart=Math.min(...group.map(s=>s.start)),mappedEnd=Math.max(...group.map(s=>s.end));
  const fixes=cleanBoundaries[D.exam];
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
  play=add(dock,'button','h4-study-play');play.type='button';play.onclick=playClip;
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
  alignArrows(a,b,active);window.HSK4Report?.showQuestion(n,submitted,a,b);const row=D.questions[String(n)];if(!row?.lines?.length){hide();return}
  if(!shell)mount();shell.hidden=false;
  if(!panelOnly){
   stopClip();clip=currentClip(n,a,b,active);play.hidden=!clip;
   if(clip){play.textContent=a===b?'▶ Nghe câu '+n:'▶ Nghe nhóm '+a+'–'+b;if(manual)playClip()}
  }
  anchorDock(); if(current===n&&review===Boolean(submitted))return;current=n;review=Boolean(submitted);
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
  document.documentElement.dataset.hskPractice='1';
  HSK4App.stopExam();
  portal.classList.add('is-hidden');
  clock.textContent='Ôn luyện · không giới hạn thời gian';
  submit.disabled=false;
  HSK4App.showQuestion(1,true);
  const report=document.createElement('script');report.src='./hsk4-practice-report.js';document.head.append(report);
 }, {once:true});
})();

