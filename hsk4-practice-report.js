/* Detailed HSK4 practice reporting: no storage, no remote scoring. */
'use strict';
(()=>{
 const exam=decodeURIComponent(location.pathname.split('/').pop()||'').replace(/\.html$/i,'').toUpperCase();
 if(!/^H4GS(0[1-9]|1[0-5])$/.test(exam)||window.HSK4Report)return;
 const $=(q,p=document)=>p.querySelector(q);
 const clean=v=>typeof v==='number'||typeof v==='string'?String(v).trim():'';
 const itemLabel={correct:'Đúng',incorrect:'Sai',blank:'Bỏ trống',ungraded:'Chưa có điểm'};
 const sections=[['listening','Nghe'],['reading','Đọc'],['writing','Viết']];
 const kindLabels={transcript:'Lời thoại',passage:'Bài đọc',dialogue:'Đoạn hội thoại',prompt:'Câu hỏi',instruction:'Yêu cầu',word:'Từ gợi ý'};
 const choices=new Map();
 let data=null,submitted=false,active=null,reportModal=null,wrapped=false,installed=false,fetching=true,pendingJump=0;
 function add(host,tag,text='',cls=''){
  const element=document.createElement(tag);
  if(cls)element.className=cls;
  if(text)element.textContent=text;
  host.appendChild(element);
  return element;
 }
 function langs(host,row,cls=''){
  if(typeof row==='string')row={zh:row};
  if(!row)return;
  const zh=clean(row.zh),vi=clean(row.vi);
  if(zh){const n=add(host,'div',zh,'h4r-zh '+cls);n.lang='zh-Hans';}
  if(vi){const n=add(host,'div',vi,'h4r-vi '+cls);n.lang='vi';}
 }
 function question(n){return data?.questions?.[String(n)];}
 function activeChoice(n){return clean(choices.get(n));}
 function correctChoice(q){return q?.section==='writing'?'':clean(q?.answer);}
 function state(n,q){
  const correct=correctChoice(q),chosen=activeChoice(n);
  return !correct?'ungraded':!chosen?'blank':chosen===correct?'correct':'incorrect';
 }
 function choiceDescription(label,q){
  if(!label)return '';
  const option=q?.options?.[label];
  return clean(option?.vi)||clean(option?.zh)||clean(option);
 }
 function grid(target,ids){
  const el=add(target,'div','','h4r-grid');
  for(const [n,q] of ids){
   const status=state(n,q),selected=activeChoice(n),correct=correctChoice(q);
   const button=add(el,'button','','h4r-cell h4r-'+status);
   button.type='button'; button.dataset.reportJump=String(n);
   // Include both symbols and meaningful text; color is redundant.
   const mark={correct:'✓',incorrect:'×',blank:'○',ungraded:'—'}[status];
   add(button,'strong',n+' '+mark);
   if(correct)add(button,'span',selected?(selected===correct?correct:selected+' → '+correct):'– → '+correct);
   button.setAttribute('aria-label','Câu '+n+', '+itemLabel[status]+
    (selected&&q.section!=='writing'?', đã chọn '+selected:'')+(correct?', đáp án '+correct:''));
   button.title=button.getAttribute('aria-label');
  }
 }
 function extras(){
  const node=document.createElement('section');
  node.className='h4r-extra';node.lang='vi';
  node.setAttribute('aria-label','Chi tiết từng câu');
  add(node,'h3','Chi tiết từng câu');
  if(!data){
   add(node,'p',fetching?'Đang tải bảng đối chiếu từng câu…':'Chưa tải được chi tiết từng câu. Kết quả tổng hợp vẫn giữ nguyên.');
   return node;
  }
  const ids=Object.entries(data.questions).map(([n,q])=>[Number(n),q]).sort((a,b)=>a[0]-b[0]);
  const totals={correct:0,incorrect:0,blank:0,ungraded:0};
  for(const [n,q] of ids)if(q.section!=='writing')totals[state(n,q)]++;
  add(node,'p',`Nghe và Đọc: ${totals.correct} đúng · ${totals.incorrect} sai · ${totals.blank} bỏ trống.`,'h4r-overall');
  add(node,'p','Bấm số câu để xem bài làm, đáp án và phần đối chiếu. Ký hiệu: ✓ đúng, × sai, ○ bỏ trống.','h4r-help');
  for(const [sec,label] of sections){
   const group=ids.filter(([,q])=>q.section===sec);
   if(!group.length)continue;
   const part=add(node,'section','','h4r-part');
   add(part,'h4',label);
   if(sec==='writing'){
    add(part,'p','Phần Viết không cộng vào số câu đúng Nghe và Đọc. Mở từng câu để xem bài làm và bài tham khảo, nếu có.');
   }else{
    const counts={correct:0,incorrect:0,blank:0,ungraded:0};
    for(const [n,q] of group)counts[state(n,q)]++;
    add(part,'p',`${counts.correct}/${group.length} đúng · ${counts.incorrect} sai · ${counts.blank} bỏ trống`+
      (counts.ungraded?` · ${counts.ungraded} chưa có đáp án`:''));
   }
   grid(part,group);
  }
  return node;
 }
 function normalized(v){
  return clean(v).normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');
 }
 function exactEvidence(q,answer,rows){
  const option=q.options?.[answer];
  const term=normalized(option?.zh??option);
  if(term.length<2||term.length>36)return '';
  return rows.some(r=>normalized(r.zh).includes(term))?clean(option?.zh??option):'';
 }
 function strategy(q){
  const prompt=clean(q.prompt?.zh??q.prompt);
  if(/不正确|不符合|不包括|没有提到|不能|错误/.test(prompt))
   return 'Câu hỏi yêu cầu tìm ý không đúng, không phù hợp hoặc không được nêu. Chú ý từ phủ định trong câu hỏi khi đối chiếu.';
  if(q.type==='letters'){
   if(/\b(?:58|59|60|61|62|63|64)\b/.test((q.context||[]).map(x=>x?.zh||'').join(' ')))
     return 'Đối chiếu ý trước và sau chỗ trống để chọn câu nối phù hợp. Không chỉ nhìn từ riêng lẻ.';
   return 'Thử đặt từ hoặc cụm từ vào câu rồi đọc lại cả câu: kiểm tra nghĩa và cách kết hợp từ.';
  }
  if(/主要|最适合|标题/.test(prompt))return 'Đối chiếu ý chính của toàn đoạn, không chọn chỉ vì một chi tiết có xuất hiện.';
  if(/为什么|原因/.test(prompt))return 'Đối chiếu nguyên nhân được nêu hoặc ngụ ý trong đoạn, phân biệt với kết quả.';
  if(/什么时候|几点|哪儿|哪里|哪个|多少/.test(prompt))return 'Đối chiếu đúng người, địa điểm, thời gian hoặc con số mà câu hỏi nhắm tới.';
  return q.section==='listening'?'Nghe lại lời thoại và đối chiếu đúng người, hành động hoặc ý được hỏi.':'Đọc lại đoạn và đối chiếu ý của đáp án với thông tin trong bài.';
 }
 function optionRow(root,title,key,q,cls=''){
  const row=add(root,'div','','h4r-answer '+cls);
  add(row,'strong',title+': '+(key||'–'));
  if(key)langs(row,q.options?.[key]);
 }
 function detail(n,q){
  const node=document.createElement('section');
  node.className='h4r-detail';node.lang='vi';node.setAttribute('aria-label','Phân tích câu '+n);
  const answer=correctChoice(q),picked=activeChoice(n),status=state(n,q);
  add(node,'h3',`Câu ${n} · ${q.section==='writing'?'Phần Viết':itemLabel[status]}`);
  if(q.section==='writing'){
   add(node,'p',picked?'Bài làm đã nộp. Điểm Viết được chấm riêng.':'Chưa làm câu này. Phần Viết được chấm riêng.');
   if(picked){const own=add(node,'details');add(own,'summary','Bài làm của em');langs(own,{zh:picked});}
   if(q.reference){const ref=add(node,'details');add(ref,'summary','Xem bài tham khảo');langs(ref,q.reference);}
   return node;
  }
  const selections=add(node,'div','','h4r-answers');
  optionRow(selections,picked?'Em chọn':'Em chưa chọn',picked,q,'h4r-'+status);
  optionRow(selections,answer?'Đáp án đúng':'Chưa có đáp án xác nhận',answer,q,answer?'h4r-correct':'h4r-ungraded');
  if(q.prompt){
   const heading=add(node,'div','','h4r-prompt');
   add(heading,'strong','Câu hỏi');langs(heading,q.prompt);
  }
  const ctx=Array.isArray(q.context)?q.context.filter(r=>r&&r.kind!=='prompt'&&(clean(r.zh)||clean(r.vi))):[];
  const guide=add(node,'div','','h4r-guide');
  const reason=q.reason??q.explanation;
  if(reason&&(typeof reason==='string'||clean(reason.vi)||clean(reason.zh))){
   add(guide,'strong','Giải thích');
   if(typeof reason==='string')add(guide,'p',reason);else langs(guide,reason);
  }else{
   const fixed=exactEvidence(q,answer,ctx);
   add(guide,'strong','Cách đối chiếu');
   add(guide,'p',strategy(q));
   if(fixed)add(guide,'p','Cụm “'+fixed+'” trong đáp án cũng xuất hiện ở ngữ liệu bên dưới. Đọc hoặc nghe cả câu để xác định ý.');
   if(picked&&status==='incorrect'){
    const a=choiceDescription(picked,q),b=choiceDescription(answer,q);
    if(a&&b&&a!==b)add(guide,'p','Ý phương án đã chọn: '+a+' · Ý đáp án: '+b+'.');
   }
  }
  if(ctx.length){
   const source=add(node,'details','','h4r-evidence');
   add(source,'summary',q.section==='listening'?'Xem lời thoại để đối chiếu':'Xem ngữ liệu để đối chiếu');
   for(const r of ctx){
    const block=add(source,'div','','h4r-evidence-line');
    if(r.label||kindLabels[r.kind])add(block,'strong',clean(r.label)||kindLabels[r.kind]);
    langs(block,r);
   }
  }
  return node;
 }
 function showQuestion(n,isSubmitted,a=n,b=n){
  active={n:Number(n),a:Number(a),b:Number(b)};
  if(!isSubmitted&&!submitted)return;
  submitted=Boolean(isSubmitted||submitted);
  const q=question(active.n), body=$('#contentBody');
  if(!body)return;
  body.querySelector('.h4r-detail')?.remove();
  const previous=$('.h4r-reviewed-question',body);
  if(previous){previous.classList.remove('h4r-reviewed-question');previous.removeAttribute('aria-current');}
  const groupCard=$(`[data-group-question="${active.n}"]`,body);
  if(groupCard){groupCard.classList.add('h4r-reviewed-question');groupCard.setAttribute('aria-current','true');}
  let block=null;
  if(q){
   const card=(groupCard&&$('.group-sub-body',groupCard))||$('.question-inner-scroll',body)||$('.question-answer-container',body)||body;
   block=detail(active.n,q);
   card.appendChild(block);
  }
  if(pendingJump===active.n){
   pendingJump=0;
   requestAnimationFrame(()=>{const focus=block||groupCard;if(focus?.isConnected)focus.scrollIntoView({block:'nearest',behavior:'instant'});});
  }
 }
 function observeReports(){
  const overlay=$('.result-modal-overlay:has(#cleanReportBody)');
  if(!overlay)return;
  reportModal=overlay;
  const host=$('#cleanReportBody',overlay);
  if(!$('.h4r-extra',host))host.appendChild(extras());
  const btn=$('#submitBtn');
  if(btn){btn.disabled=false;btn.textContent='Xem kết quả';}
 }
 function wrapApp(){
  if(wrapped||typeof HSK4App==='undefined'||typeof HSK4App.buildReport!=='function')return;
  wrapped=true;
  const original=HSK4App.buildReport;
  HSK4App.buildReport=function(...args){
   submitted=true;
   return original.apply(this,args)+extras().outerHTML;
  };
 }
 function setup(){
  if(installed)return;installed=true;
  const css=add(document.head,'style');
  css.textContent=`
  .h4r-extra,.h4r-detail{font:15px/1.55 system-ui,sans-serif;color:#24382e;text-align:left;white-space:normal;overflow-wrap:anywhere}
  .h4r-extra h3,.h4r-detail h3{margin:0 0 6px;font-size:1.14em}
  .h4r-extra h4{margin:0 0 3px;font-size:1em}.h4r-extra p,.h4r-detail p{margin:3px 0 8px}
  .h4r-overall{font-weight:650}.h4r-help{color:#45594e}
  .h4r-part{margin:12px 0;padding:10px;border-radius:8px;background:#f6f8f7;border:1px solid #e0e9e3}
  .h4r-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(53px,1fr));gap:6px}
  .h4r-cell{border-radius:7px;min-height:43px;padding:3px 4px;line-height:1.3;font:inherit;cursor:pointer;border:1px solid #b9c9bf}
  .h4r-cell span{display:block;font-size:.78em}
  .h4r-correct{color:#20532c;background:#e5f5e7;border-color:#b0d7b7}
  .h4r-incorrect{color:#842721;background:#fce9e6;border-color:#e9b9b3}
  .h4r-blank,.h4r-ungraded{color:#405047;background:#eef1ef;border-color:#c4ccc6}
  .h4r-cell:focus-visible,.h4r-detail summary:focus-visible{outline:2px solid #235293;outline-offset:2px}
  .h4r-reviewed-question{outline:2px solid #398258;outline-offset:2px}.h4r-detail{scroll-margin:16px;margin:14px 0 0;padding:12px;border:1px solid #c8ddd0;background:#f7fbf8;border-radius:9px}
  .h4r-answers{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 10px}.h4r-answer{flex:1 1 180px;border-width:1px;border-style:solid;border-radius:7px;padding:6px 8px}
  .h4r-zh{white-space:pre-line}.h4r-vi{color:#3b5548;white-space:pre-line}
  .h4r-prompt,.h4r-guide{margin:7px 0}.h4r-detail summary{cursor:pointer;font-weight:650;padding:5px 0}
  .h4r-evidence-line{padding:6px 0;border-top:1px solid #dfebe2}
  @media(max-width:550px){.h4r-detail,.h4r-extra{font-size:14px}.h4r-detail{padding:9px}.h4r-part{padding:7px}.h4r-grid{grid-template-columns:repeat(auto-fill,minmax(45px,1fr))}}
  `;
  // Observe original controls in capture phase: bank clicks immediately rerender their DOM.
  document.addEventListener('change',e=>{
   if(submitted)return;
   const el=e.target.closest?.('#contentBody input[data-answer-q]');
   if(el?.checked&&!el.disabled){const n=Number(el.dataset.answerQ);if(n>=1&&n<=70)choices.set(n,clean(el.dataset.answerValue));}
  },true);
  document.addEventListener('input',e=>{
   if(submitted)return;
   const el=e.target.closest?.('#contentBody [data-text-answer-q]');
   if(el&&!el.disabled){const n=Number(el.dataset.textAnswerQ);if(n>=1&&n<=70)choices.set(n,clean(el.value));}
  },true);
  document.addEventListener('click',e=>{
   const jump=e.target.closest?.('.result-modal-overlay #cleanReportBody [data-report-jump]');
   if(submitted&&jump)pendingJump=Number(jump.dataset.reportJump)||0;
   const source=e.target.closest?.('#contentBody [data-bank-choice][data-bank-q]');
   if(!submitted&&source){const n=Number(source.dataset.bankQ);if(n>=1&&n<=70)choices.set(n,clean(source.dataset.bankChoice));}
   const btn=e.target.closest?.('#submitBtn');
   if(!btn||!submitted||!reportModal)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(!reportModal.isConnected)document.body.appendChild(reportModal);
   $('button[data-modal-action="close-report"]',reportModal)?.focus({preventScroll:true});
  },true);
  new MutationObserver(observeReports).observe(document.body,{childList:true});
  wrapApp();
  observeReports();
 }
 window.HSK4Report={showQuestion};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
 fetch(new URL('hsk4-report-'+exam+'.json',location.href),{credentials:'same-origin'})
  .then(r=>{if(!r.ok)throw Error('report data');return r.json();})
  .then(x=>{
   if(x?.exam!==exam||!x.questions||Object.keys(x.questions).length!==70||
    Array.from({length:70},(_,i)=>String(i+1)).some(n=>!sections.some(([sec])=>sec===x.questions[n]?.section)))throw Error('report shape');
   data=x;
  }).catch(()=>{}).finally(()=>{
   fetching=false;
   if(reportModal)$('#cleanReportBody .h4r-extra',reportModal)?.replaceWith(extras());
   if(submitted&&active)showQuestion(active.n,true,active.a,active.b);
  });
})();
