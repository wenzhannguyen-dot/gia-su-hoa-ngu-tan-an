'use strict';
(() => {
 const names={scene:'Đúng hình',keyword:'Từ bắt buộc',grammar:'Câu đúng và rõ',topic:'Đúng đề',organization:'Mạch lạc',language:'Từ vựng và ngữ pháp',length:'Độ dài'};
 const max={scene:4,keyword:3,grammar:3,topic:20,organization:10,language:15,length:5};
 function add(parent,tag,text,className){
  const n=document.createElement(tag);if(className)n.className=className;n.textContent=text;parent.append(n);return n
 }
 window.HSK4WritingPilot={render(modal,answers) {
   const area=modal.querySelector('#cleanReportBody .result-section.writing');
   if(!area || area.querySelector('.pilot-writing-feedback') || !Array.isArray(answers))return;
   for(const old of area.querySelectorAll('.result-detail'))old.remove();
   const panel=add(area,'div','','pilot-writing-feedback');
   add(panel,'strong','Chấm Viết AI (thử nghiệm)');
   if(!answers.some(a=>/\p{L}|\p{N}/u.test(a.text))){add(panel,'p','Chưa nhập câu trả lời phần Viết.');return;}
   const form=add(panel,'form','');
   const label=add(form,'label','Mã thử: ');
   const code=add(label,'input','');
   code.type='password';code.autocomplete='off';code.maxLength=100;code.required=true;
   const row=add(form,'p','');
   const checkLabel=add(row,'label','');
   const consent=add(checkLabel,'input','');consent.type='checkbox';consent.required=true;
   checkLabel.append(document.createTextNode(' Tôi đồng ý gửi câu trả lời phần Viết cho Cloudflare để chấm. Không gửi họ tên hoặc số báo danh; không ghi thông tin cá nhân trong bài.'));
   const go=add(form,'button','Chấm phần Viết');go.type='submit';
   const status=add(panel,'p','');status.setAttribute('role','status');
   let pending=false;
   form.addEventListener('submit',async ev=>{
    ev.preventDefault();if(pending||!consent.checked)return;
    pending=true;go.disabled=true;status.textContent='Đang chấm phần Viết…';
    try{
     const resp=await fetch('https://hsk4-cham-viet.wenzhannguyen.workers.dev/grade',{
       method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(90000),
       body:JSON.stringify({exam:'H4GS03',version:'H4GS03_BOOK_ALIGNED',answers,consent:true,code:code.value.trim()})
     });
     const r=await resp.json();
     if(!resp.ok)throw new Error(r?.error||'Chưa chấm được phần Viết.');
     if(r.mode!=='live'||r.rubric!=='HSK4-WRITE-PILOT-v1'||!Array.isArray(r.items)||r.items.length!==6)throw new Error('Kết quả chấm chưa hợp lệ.');
     panel.replaceChildren();panel.setAttribute('aria-live','polite');
    add(panel,'strong','Điểm luyện tập AI, không phải điểm thi');
    add(panel,'p',r.total===null?'Chưa cộng tổng: có câu cần thầy xem lại.':'Phần Viết: '+r.total+'/100');
    for(const q of r.items){
      const detail=add(panel,'details','','pilot-writing-detail');
      add(detail,'summary','Câu '+q.id+': '+(q.score===null?'Thầy xem lại':q.score+'/'+q.max));
      if(q.id===70)add(detail,'p','Số chữ Hán: '+q.han+' (yêu cầu ít nhất 80).');
      if(q.score!==null&&Object.keys(q.criteria||{}).length>0)
        add(detail,'p',Object.entries(q.criteria).map(([k,v])=>names[k]+': '+v+'/'+max[k]).join(' · '));
      if(q.evidence)add(detail,'p','Chỗ cần xem: '+q.evidence);
      if(q.feedback)add(detail,'p',q.feedback);
      if(q.suggestion)add(detail,'p','Gợi ý sửa: '+q.suggestion);
    }

    }catch(e){status.textContent=(e instanceof Error && e.name==='Error'?e.message:'Dịch vụ chấm chưa phản hồi.')+' Điểm Nghe–Đọc giữ nguyên; không ghi 0 điểm.';}
    finally{pending=false;go.disabled=false;}
   });
 }};
})();