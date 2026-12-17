// Supabase Data API adapter. The public connection details may be shared with families.
const cfgSlot='nephoc-class-public-v1';
function checkConfig(url,key){
 const parsed=new URL(url.trim());
 if(parsed.protocol!=='https:'||!/^([a-z0-9-]+)\.supabase\.co$/.test(parsed.hostname)||parsed.username||parsed.password||parsed.port||parsed.search||parsed.hash||parsed.pathname!=='/')throw Error('Nhập Project URL dạng https://<project>.supabase.co');
 key=key.trim();
 let publicKey=/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key);
 if(!publicKey)try{const claims=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));publicKey=claims.role==='anon'}catch{}
 if(!publicKey)throw Error('Hãy dùng publishable key hoặc legacy anon key của dự án.');
 return {url:parsed.origin,key}
}
const defaultClass=checkConfig(
 'https://sihrrapssppwujbidhmz.supabase.co',
 'sb_publishable_UeeKGqdPbuRcC6HNO4MjfQ_o4cQaPqX'
);
function savedConfig(){
 try{
  const saved=JSON.parse(localStorage.getItem(cfgSlot));
  if(saved)return checkConfig(saved.url,saved.key);
 }catch{}
 return defaultClass
}
async function rpc(c,name,args){
 let response;
 try{response=await fetch(c.url+'/rest/v1/rpc/nh_'+name,{method:'POST',credentials:'omit',redirect:'error',
 headers:{'Content-Type':'application/json',apikey:c.key,...(c.key.startsWith('eyJ')?{Authorization:'Bearer '+c.key}:{})},
 body:JSON.stringify(args),signal:AbortSignal.timeout(15000)})}catch{throw Error('Chưa nhận được phản hồi từ máy chủ. Kiểm tra kết nối rồi thử lại.')}
 const data=await response.json().catch(()=>null);
 if(data?.code==='PGRST202'&&name==='register')throw Error('Lớp chưa mở đăng ký. Hãy liên hệ gia sư.');
 if(!response.ok||data?.error){const err=new Error(data?.error||data?.message||'Máy chủ chưa thể xử lý yêu cầu.');err.expired=data?.code==='PT401';throw err}
 return data
}
function progressText(a){if(a?.benchmark)return a.done?benchmarkScore(a):'Đang làm Benchmark';return !a?'Chưa làm':a.done?'Hoàn thành · '+a.score+'/10':'Đang làm · '+a.answered+'/'+a.total}
let portal=null;
function portalConfig(){
 const params=new URLSearchParams(location.hash.split('?')[1]);
 if(params.has('url')||params.has('key'))return checkConfig(params.get('url')||'',params.get('key')||'');
 return savedConfig()
}
function sessionSlot(c){return 'nephoc-session:'+c.url}
function endSession(v){
 if(v.c&&v.session){
  const key=sessionSlot(v.c),store=v.remember?localStorage:sessionStorage;
  const saved=JSON.parse(store.getItem(key)||'null');
  if(saved?.token===v.session.token)store.removeItem(key)
 }
 v.session=null;v.accountChoices=null;v.classView='overview';v.classId=null;v.examDraft=null;v.className="";v.dashboard=null;v.run=null;v.feedback=null;v.section='overview';v.practiceNote='';v.reviewIndex=0
}
function initPortal(){
 if(portal?.hash===location.hash)return;
 const v={hash:location.hash,role:'student',c:null,session:null,dashboard:null,run:null,feedback:null,busy:false,message:''};portal=v;
 try{
  const params=new URLSearchParams(v.hash.split('?')[1]);
  if(params.has('guest')){
   v.guest=params.get('guest');
   if(!/^[a-f0-9-]{36}$/i.test(v.guest)){v.message='Link khách không hợp lệ.';return}
   v.c=params.has('url')?checkConfig(params.get('url'),params.get('key')||''):defaultClass;
   v.guestKey=JSON.stringify(['mastery-guest',v.c.url,v.guest]);
   const saved=JSON.parse(localStorage.getItem(v.guestKey)||'{}');
   v.secret=saved.secret||uid();v.run=saved.run;v.name=saved.name||'';
   if(v.run&&!v.run.done)openBenchmark(v.run,v);
   return
  }
  v.c=portalConfig();v.remember=true;
  if(v.c){
   const key=sessionSlot(v.c);
   const temporary=sessionStorage.getItem(key);
   v.remember=!temporary;
   v.session=JSON.parse(temporary||localStorage.getItem(key)||'null');
   const identity=v.session||JSON.parse(localStorage.getItem(key+':identity')||'null');
   if(identity){v.username=identity.username;v.role=identity.role}
  }
 }
 catch{v.message='Liên kết lớp chưa hợp lệ. Hãy mở liên kết do gia sư gửi.'}
 if(v.session&&!resumeClassBenchmark(v))queueMicrotask(()=>loadDashboard(v))
}
$('.skip').addEventListener('click',event=>{
 event.preventDefault();
 const main=$('#main');
 main.tabIndex=-1;
 main.focus()
});
window.addEventListener('hashchange',()=>{close();portalPage();window.scrollTo(0,0)});
function active(v){return portal===v&&v.hash===location.hash}
const studentSections={overview:'Tổng quan',tasks:'Chuyên đề',benchmark:'Benchmark',progress:'Tiến độ',mistakes:'Sổ lỗi sai'};

function notebookKey(v){
 return JSON.stringify(['mastery-mistakes',v.c.url,v.dashboard.username,v.dashboard.profiles[0]?.id])
}
function readNotebook(v){
 const records=JSON.parse(localStorage.getItem(notebookKey(v))||'[]');
 const topics=v.dashboard.profiles.flatMap(p=>p.topics.map(t=>t.id));
 return records.filter(r=>topics.includes(r.topic))
}
function rememberAnswer(v,run,feedback){
 const records=readNotebook(v);
 const id=JSON.stringify([run.topic,run.question.text,feedback.options,feedback.answer]);
 const updated=records.filter(r=>r.id!==id);
 if(feedback.choice!==feedback.answer)updated.push({id,topic:run.topic,title:run.title,text:run.question.text,
  options:feedback.options,answer:feedback.answer,explanation:feedback.explanation});
 localStorage.setItem(notebookKey(v),JSON.stringify(updated))
}
function familyClasses(d){
 const rows=d.memberships||[];
 if(!rows.length)return '';
 return '<h3>Lớp đang học</h3><ul class="listbox">'+rows.map(m=>`<li class="listitem"><div><strong>${esc(m.class)}</strong><p class="hint">${d.role==='parent'?esc(m.student)+' · ':''}Gia sư: ${esc(m.tutor)}</p></div></li>`).join('')+'</ul>'
}
function manageButton(op,label,attributes='',confirmText=''){
 return `<button class="btn" data-online="${op}" ${attributes} data-confirm="${esc(confirmText)}">${esc(label)}</button>`
}
function classResults(c){
 return `<button class="linkbtn" data-online="class-list">← Lớp của tôi</button><div class="sectionhead"><div><span class="subject">${esc(c.name)}</span><h2>Kết quả học tập</h2></div><button class="btn" data-online="dash">Làm mới</button></div>`+
 (c.exams.length?c.exams.map(e=>`<section><h3>${e.benchmark?'Benchmark · ':''}${esc(e.title)}</h3>${e.results?.length?e.results.map(r=>`<div class="listitem"><div><strong>${esc(r.student)}</strong><p>${e.count===0?'Chỉ lý thuyết':esc(progressText(r.progress))}</p>${r.scores.length?`<small>Điểm các lượt đã xong, mới nhất trước: ${r.scores.map(esc).join(' · ')}</small>`:''}</div>${(r.reports||[]).map(b=>reportButtons(b.id,b.at)).join('')}${manageButton('withdraw','Thu hồi',`data-exam="${esc(e.id)}" data-student="${esc(r.student_id)}"`,`Thu hồi bài “${e.title}” của ${r.student}? Gia đình sẽ ngừng thấy bài này.`)}</div>`).join(''):(e.guests?.length?'':'<p>Chưa giao bài.</p>')}${(e.guests||[]).map(g=>`<div class="listitem"><div><strong>${esc(g.name)}</strong> · Khách<p>${esc(benchmarkScore(g.progress))}</p></div>${reportButtons(g.progress.id,g.progress.updated)}</div>`).join('')}</section>`).join(''):'<p>Lớp chưa có đề.</p>')
}
const tutorSections={overview:'Tổng quan','class-list':'Quản lý lớp',roster:'Học sinh và phụ huynh',exams:'Chuyên đề',benchmark:'Benchmark',results:'Theo dõi kết quả'};
function metrics(counts){
 return `<dl class="statgrid">${counts.map(([label,n])=>
  `<div><dt>${label}</dt><dd>${n.toLocaleString('vi-VN')}</dd></div>`).join('')}</dl>`
}

// The value and group label are readable even without the visual bars.
function chart(title,rows,empty){
 const max=Math.max(1,...rows.map(row=>row[1]));
 return `<section><h2>${title}</h2>${rows.length?
  `<div class="plot" tabindex="0" role="region" aria-label="${title}">
   <ul style="--columns:${rows.length}">${rows.map(([label,value])=>
    `<li><span class="column"><span style="height:${100*value/max}%"><b>${value}</b></span></span>
     <span class="axis">${esc(label)}</span></li>`).join('')}</ul>
  </div>`:`<p class="hint">${empty}</p>`}</section>`
}
function topicMetrics(topics){
 return metrics([['Được giao',topics.length],['Đang làm',topics.filter(t=>t.progress&&!t.progress.done).length],
  ['Hoàn thành',topics.filter(t=>t.progress?.done).length]])
}
function tutorOverview(d,form){
 const classes=d.classes;
 const students=new Set(classes.flatMap(c=>(c.students||[]).map(s=>s.id)));
 const counts=[['Lớp đang dạy',classes.length],['Học sinh',students.size],['Đề trong các lớp',classes.reduce((n,c)=>n+(c.exams||[]).length,0)]];
 const groups=classes.map(c=>[c.name,c.students?.length||0]);
 return `<div class="sectionhead"><div><span class="subject">Gia sư · ${esc(d.username)}</span><h1>Không gian gia sư</h1></div>
  <button class="btn" data-online="dash">Làm mới</button></div>
  ${metrics(counts)}<div class="analysis">
   ${chart('Sĩ số từng lớp',groups,'Tạo lớp đầu tiên để bắt đầu thêm học sinh.')}
   <section><h2>Tạo lớp</h2>${form}</section>
  </div>`
}
function studentOverview(topics){
 const groups=new Map();
 for(const t of topics){
  const name=t.subject||'Khác';
  groups.set(name,(groups.get(name)||0)+1)
 }
 const next=topics.find(t=>t.progress&&!t.progress.done)||topics.find(t=>t.total!==0&&!t.progress)||topics.find(t=>t.total===0);
 const task=next?`<div class="task">
   <span class="pill">${next.benchmark?'Benchmark':next.progress?'Đang làm':'Bài được giao'}</span>
   <h3>${esc(next.title)}</h3><p class="hint">${esc(next.subject)} · ${next.total===0?'Chỉ lý thuyết':esc(progressText(next.progress))+' · '+esc(next.total)+' câu hỏi'}</p>
   <div class="actions">${theoryButton(next)}${next.total===0?'':`<button class="btn primary" data-online="start" data-id="${esc(next.id)}">${next.progress?'Tiếp tục':'Làm bài'} ${ic('arrow')}</button>`}</div>
  </div>`:`<p>${topics.length?'Bạn đã hoàn thành các bài được giao.':'Chưa có bài được giao.'}</p>`;
 return `${topicMetrics(topics)}<div class="analysis">
  ${chart([...groups.keys()].some(label=>label.includes(' · '))?'Số bài theo môn và lớp':'Số bài theo môn',[...groups],'Các môn học sẽ xuất hiện khi gia sư giao bài.')}
  <section><h2>Bài tiếp theo</h2>${task}</section>
 </div>`
}
function slideLink(value){
 const raw=(value||'').trim();
 if(!raw)return '';
 const short=raw.match(/^(?:https:\/\/)?canva\.link\/([\w-]+)\/?(?:[?#].*)?$/i);
 if(short)return 'https://canva.link/'+short[1];
 const match=raw.match(/^(?:https:\/\/)?(?:www\.)?canva\.com\/design\/([\w-]+(?:\/[\w-]+)?)\/(?:view|edit)\/?(?:[?#].*)?$/i);
 if(!match)throw Error('Hãy dán link canva.link hoặc link thiết kế trên canva.com. Bạn cũng có thể để trống ô này và thêm slide sau.');
 return 'https://www.canva.com/design/'+match[1]+'/view'
}
// The slides column accepts only embeddable URLs. Keep external links readable on older clients.
function theoryPayload({theory='',slides}){
 const link=slideLink(slides);
 if(link.startsWith('https://canva.link/'))return {theory:theory+'\n\n[Slide Canva]('+link+')',slides:''};
 return {theory,slides:link}
}
function unpackTheory(data){
 const m=!data.slides&&data.theory?.match(/\n\n\[Slide Canva\]\((https:\/\/canva\.link\/[\w-]+)\)$/);
 return m?{...data,theory:data.theory.slice(0,m.index),slides:m[1]}:data
}
function theoryFields(data){
 data=unpackTheory(data);
 return `<label class="field">Nội dung lý thuyết<textarea name="theory" rows="4" placeholder="Kiến thức cần nhớ, công thức hoặc ví dụ">${esc(data.theory)}</textarea></label>
 <label class="field">Link xem slide Canva<input type="text" inputmode="url" autocapitalize="off" spellcheck="false" name="slides" value="${esc(data.slides)}" placeholder="https://www.canva.com/design/…/view"></label>
 <p class="hint">Link canva.link sẽ mở trong tab mới. Để nhúng slide, mở link rồi sao chép địa chỉ dài trên canva.com. Chọn quyền “Có thể xem” trong Canva trước khi giao bài.</p>`
}
function hasTheory(t){return t&&!t.benchmark&&(t.theory||t.slides)}
function theoryButton(t){
 return hasTheory(t)?`<button class="btn" data-online="theory" data-id="${esc(t.id)}">Lý thuyết</button>`:''
}
function showTheory(t){
 t=unpackTheory(t);
 const link=slideLink(t.slides);
 dialog(t.title,`<h3>Lý thuyết</h3><p class="theory-text">${esc(t.theory)}</p>
 ${link.startsWith('https://www.canva.com/')?`<iframe class="slides" title="Slide Canva" src="${esc(link)}?embed" allowfullscreen></iframe>`:''}
 ${link?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Mở trên Canva ↗</a>`:''}
 <div class="dialogend"><button class="btn primary" data-a="close">Đóng</button></div>`)
}
function lessonQuiz(v){
 const a=v.run,fb=v.feedback;
 const topic=v.dashboard.profiles.flatMap(p=>p.topics).find(t=>t.id===a.topic);
 const back='<button class="btn" data-online="dash">Về danh sách chuyên đề</button>';
 if(a.done&&!fb)return `<section class="panel"><h2>${esc(a.title)}</h2><h3>Kết quả: ${esc(a.score)}/10</h3>${back}</section>`;
 const question=fb?v.previousQuestion:a.question;
 const index=fb?fb.index:a.answered;
 const selected=fb?fb.choice:v.choice;
 const options=question.options.map((option,i)=>{
  const chosen=selected===i;
  const style=fb?(i===fb.answer?'correct':chosen?'wrong':''):chosen?'chosen':'';
  return `<button class="option ${style}" data-online="pick" data-id="${i}" aria-pressed="${chosen}" ${fb?'disabled':''}><span class="optletter">${'ABCD'[i]}</span>${esc(option)}${fb&&chosen?' · Bạn chọn':''}</button>`
 }).join('');
 const result=fb?`<div class="feedback" role="status"><strong>${fb.choice===fb.answer?'Chính xác.':'Chưa đúng.'} Đáp án ${'ABCD'[fb.answer]} · ${esc(fb.options[fb.answer])}</strong><p class="theory-text">${esc(fb.explanation||'Câu này chưa có lời giải.')}</p></div>
 <button class="btn primary" data-online="next">${a.done?'Xem kết quả':'Câu tiếp theo'}</button>`:
 `<button class="btn primary" data-online="submit-answer" ${selected==null?'disabled':''}>Gửi đáp án</button>`;
 return `<div class="sectionhead"><h2>${esc(a.title)}</h2>${theoryButton(topic)}</div>
 <section class="panel lesson-quiz"><span class="subject">Kiểm tra · Câu ${index+1}/${a.total}</span>
 <div class="progress"><i style="width:${100*a.answered/a.total}%"></i></div>
 <h3 class="question">${esc(question.text)}</h3><div class="options">${options}</div>${result}</section>
 <div class="actions">${back}</div>`
}
function editableQuiz(questions){
 const text=questions.map((q,i)=>[
  'Câu '+(i+1)+'. '+q.text,...q.options.map((o,j)=>'ABCD'[j]+'. '+o),
  'Đáp án: '+'ABCD'[q.answer],'Giải thích: '+q.explanation
 ].join('\n')).join('\n\n');
 // Keep JSON when line breaks or punctuation would change the original content.
 try{if(JSON.stringify(parseImport(text))===JSON.stringify(questions))return text}catch{}
 return JSON.stringify(questions,null,2)
}
function classOptions(v,id){
 return v.dashboard.classes.map(c=>`<option value="${esc(c.id)}" ${id===c.id?'selected':''}>${esc(c.name)}</option>`).join('')
}
function classExams(v,c){
 const library=!c.id;
 const benchmark=v.classView==='benchmark';
 const exams=(c.exams||[]).filter(e=>Boolean(e.benchmark)===benchmark);
 const draft=v.examDraft||{},students=c.students||[];
 const formats=benchmark?'.json':'.txt,.md,.json';
 return `<button class="linkbtn" data-online="class-list">← Lớp của tôi</button><h2>${esc(c.name)}</h2>
  ${library?v.dashboard.classes.map(k=>`<button class="btn" data-online="exams" data-id="${esc(k.id)}">${esc(k.name)}</button>`).join(' '):''}
  <h3>${benchmark?'Thêm đề Benchmark':'Thêm chuyên đề'}</h3>${jsonHelp}<form id="uploadExam">
  <label class="field">Nhập đề từ tệp (${formats})<input name="file" type="file" accept="${formats}"></label>
  <div id="importStatus" role="status" aria-live="polite"></div>
  ${field('Tên đề','title',draft.title)}${benchmark?field('Môn học','subject',draft.subject):`
  <label class="field">Môn học (không bắt buộc)<input name="subject" value="${esc(draft.subject)}"></label>
  <label class="field">Lớp (không bắt buộc)<select name="destination"><option value="">Kho riêng · Chưa chọn lớp</option>${classOptions(v,draft.destination===undefined?c.id:draft.destination)}</select></label>
  <p class="hint">Đặt tên chuyên đề rồi thêm lý thuyết, slide Canva hoặc câu hỏi. Bạn có thể để trống phần kiểm tra.</p>`}
  ${benchmark?'':`<h3>Lý thuyết</h3>${theoryFields(draft)}<h3>Kiểm tra (không bắt buộc)</h3>`}
  <label class="field">Câu hỏi<textarea name="questions" rows="6" ${benchmark?'required':''}>${esc(draft.questions||'')}</textarea></label>
  ${benchmark?'<p class="hint">Dùng đề JSON có mã đề, thời lượng và các cụm câu hỏi. Sau khi lưu, bạn có thể giao trong lớp hoặc tạo link khách.</p>':'<details><summary>Hướng dẫn nhập đề</summary><p>Viết câu hỏi trên một dòng, sau đó ghi lần lượt A., B., C., D. trên bốn dòng riêng. Dòng tiếp theo ghi “Đáp án:” và chữ cái đúng. Tách các câu bằng một dòng trống.</p></details>'}
  <button class="btn primary">${benchmark?'Lưu đề':'Lưu chuyên đề'}</button></form>
  <h3>${library?'Chuyên đề chưa chọn lớp':'Giao bài'}</h3>${exams.length?`<ul class="listbox">${exams.map(e=>`<li class="listitem"><strong>${esc(e.title)}</strong><span>${e.count?e.count+' câu':'Chỉ lý thuyết'}${library?'':' · Đã giao cho '+e.recipients+' học sinh'}</span>${!benchmark?manageButton('edit-theory','Sửa lý thuyết',`data-exam="${esc(e.id)}"`):''}${e.benchmark?manageButton('share_benchmark',e.guest_open?'Lấy link khách':'Tạo link khách',`data-exam="${esc(e.id)}"`):''}${e.guest_open?manageButton('close_guest_link','Đóng link',`data-exam="${esc(e.id)}"`):''}${manageButton('read_exam','Xem / sửa bản sao',`data-exam="${esc(e.id)}"`)}${manageButton('delete_exam','Xóa đề',`data-exam="${esc(e.id)}" data-recipients="${e.recipients||0}"`,`Xóa vĩnh viễn “${e.title}”? ${e.recipients?'Đề sẽ được thu hồi từ '+e.recipients+' học sinh. ':''}${e.guest_open?'Link khách sẽ ngừng hoạt động. ':''}Toàn bộ lượt làm, điểm và báo cáo của đề trên máy chủ sẽ bị xóa. Bạn không thể hoàn tác.`)}</li>`).join('')}</ul>
  ${library?(v.dashboard.classes.length?`<form data-roster="place_lesson">
   <label class="field">Chọn chuyên đề<select name="exam_id">${exams.map(e=>`<option value="${esc(e.id)}" ${e.id===v.savedLesson?'selected':''}>${esc(e.title)}</option>`).join('')}</select></label>
   <label class="field">Chuyển đến lớp<select name="class_id" required><option value="">Chọn lớp</option>${classOptions(v)}</select></label>
   <button class="btn primary">Chuyển vào lớp</button><p class="hint">Sau khi chuyển, chọn học sinh để giao bài.</p></form>`:'<p>Tạo lớp khi bạn muốn giao bài.</p>'):students.length?`<form data-roster="assign_exam"><label class="field">Chọn đề<select name="exam_id">${exams.map(e=>`<option value="${esc(e.id)}" ${e.id===v.savedLesson?'selected':''}>${esc(e.title)}</option>`).join('')}</select></label>
  <label class="field">Giao cho<select name="recipient"><option value="all">Cả lớp (${students.length} học sinh hiện tại)</option>${students.map(st=>`<option value="${esc(st.id)}">${esc(st.username)}</option>`).join('')}</select></label>
  <button class="btn primary">${benchmark?'Giao Benchmark':'Giao bài'}</button></form>`:'<p>Thêm học sinh vào lớp để giao bài.</p>'}`:library?'<p>Chưa có chuyên đề trong kho riêng.</p>':'<p>Lưu đề đầu tiên để giao bài.</p>'}`
}
function rosterOptions(names,prompt){
 return '<option value="">'+esc(prompt)+'</option>'+names.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('')
}
function classRoster(c,choices){
 const students=c.students||[];
 const enrolled=new Set(students.map(s=>s.username));
 const available=(choices?.students||[]).filter(name=>!enrolled.has(name));
 return `<button class="linkbtn" data-online="class-list">← Lớp của tôi</button><h2>${esc(c.name)}</h2>
  <details><summary>Cài đặt lớp</summary><form data-roster="rename_class"><label class="field">Tên lớp mới<input name="name" value="${esc(c.name)}" maxlength="100" required></label><button class="btn">Đổi tên lớp</button></form>${!students.length&&!c.exams?.length?manageButton('delete_class','Xóa lớp trống','',`Xóa lớp “${c.name}”?`):''}</details>
  <button class="linkbtn" data-online="refresh-choices">Làm mới danh sách tài khoản</button>
  <form data-roster="add_student"><label class="field">Tài khoản học sinh<select name="username" required>${rosterOptions(available,available.length?'Chọn học sinh':choices?'Chưa có học sinh để thêm':'Danh sách chưa tải')}</select></label><button class="btn" ${available.length?'':'disabled'}>Thêm học sinh</button></form>
  <h3>Danh sách học sinh (${students.length})</h3>
  ${students.length?`<ul class="listbox">${students.map(s=>`<li class="listitem"><div><strong>${esc(s.username)}</strong><p class="hint">${s.parents.length?'Phụ huynh: '+s.parents.map(esc).join(', '):'Chưa liên kết phụ huynh'}</p><details><summary>Quản lý liên kết</summary>${s.parents.map(name=>manageButton('unlink_parent','Gỡ '+name,`data-student="${esc(s.id)}" data-username="${esc(name)}"`,`Gỡ liên kết giữa ${name} và ${s.username} trong lớp này?`)).join('')}${manageButton('remove_student','Gỡ khỏi lớp',`data-student="${esc(s.id)}"`,`Gỡ ${s.username} khỏi lớp, thu hồi bài được giao và liên kết phụ huynh trong lớp này?`)}</details></div></li>`).join('')}</ul>
  <form data-roster="link_parent"><label class="field">Học sinh trong lớp<select name="student_id" required><option value="">Chọn học sinh</option>${students.map(s=>`<option value="${esc(s.id)}">${esc(s.username)}</option>`).join('')}</select></label>
  <label class="field">Tài khoản phụ huynh<select name="username" required disabled></select></label><button class="btn" disabled>Liên kết phụ huynh</button></form>`:'<p>Chọn một tài khoản học sinh đã đăng ký để thêm vào lớp.</p>'}`
}
function studentPage(v){
 const page=v.section||'overview', topics=v.dashboard.profiles.flatMap(p=>p.topics);
 let body='';
 if(!v.dashboard.profiles.length&&!v.dashboard.memberships?.length)return head('Chờ liên kết')+'<p>Gia sư sẽ liên kết tài khoản của bạn với hồ sơ học sinh.</p><button class="btn" data-online="dash">Làm mới</button>';
 if(page==='overview'){
  body=studentOverview(topics)
 }else if(page==='tasks'||page==='benchmark'){
  const benchmark=page==='benchmark';
  const assigned=topics.filter(t=>Boolean(t.benchmark??t.progress?.benchmark)===benchmark);
  body=assigned.map(studentTask).join('')||(benchmark?'Chưa có Benchmark được giao.':'Chưa có chuyên đề được giao.')
 }else if(page==='progress'){
  body=topics.length?topics.map(t=>`<div class="listitem"><strong>${t.benchmark?'Benchmark · ':''}${esc(t.title)}</strong><span>${t.total===0?'Chỉ lý thuyết':esc(progressText(t.progress))}</span></div>`).join(''):'Tiến độ sẽ hiển thị khi có bài được giao.'
 }else{
  body='<p class="hint">Các câu trả lời sai được lưu trên trình duyệt này từ khi có Sổ lỗi sai. Trả lời đúng khi ôn để bỏ câu khỏi sổ.</p>';
  try{
   const rows=readNotebook(v),r=rows[v.reviewIndex??0];
   if(r){
    body+=`<div class="sectionhead"><strong>${esc(r.title)}</strong><span class="pill">${rows.length} câu cần ôn</span></div><h3 class="question">${esc(r.text)}</h3><div class="options">${r.options.map((o,i)=>`<button class="option" data-online="practice" data-id="${i}">${esc(o)}</button>`).join('')}</div>`;
    if(rows.length>1)body+='<button class="linkbtn" data-online="skip">Ôn câu khác</button>'
   }else body+='<p>Sổ lỗi sai đang trống.</p>';
   if(v.practiceNote)body+='<div class="feedback">'+esc(v.practiceNote)+'</div>'
  }catch{body+='<p>Trình duyệt chưa cho phép mở sổ trên thiết bị này.</p>'}
 }
 return `<div class="sectionhead"><div><span class="subject">Học sinh · ${esc(v.dashboard.username)}</span><h1>${studentSections[page]}</h1></div><button class="btn" data-online="dash">Làm mới</button></div>${body}`
}
function studentTask(t){
 return `<div class="listitem"><div><strong>${t.benchmark?'Benchmark · ':''}${esc(t.title)}</strong><p class="hint">${esc(t.subject)} · ${t.duration?benchDuration(t.duration)+' · ':''}${t.total===0?'Chỉ lý thuyết':esc(progressText(t.progress))}</p></div>${theoryButton(t)}${t.total===0?'':`<button class="btn" data-online="start" data-id="${esc(t.id)}">${!t.progress?'Làm bài':t.progress.done?'Làm lại':'Tiếp tục'}</button>`}</div>`
}

function showGuestLink(v,token){
 const url=new URL(location.protocol==='file:'?'https://hapstri.github.io/mastery/':location.href);
 const params=new URLSearchParams({guest:token});
 if(v.c.url!==defaultClass.url||v.c.key!==defaultClass.key){params.set('url',v.c.url);params.set('key',v.c.key)}
 url.hash='lop?'+params;url.search='';
 dialog('Link làm Benchmark',`<label class="field">Link gửi học sinh<input id="guestURL" readonly value="${esc(url.href)}"></label><button class="btn" id="copyGuestURL">Sao chép link</button>`);
 const input=$('#guestURL');input.select();
 $('#copyGuestURL').onclick=async()=>{try{await navigator.clipboard.writeText(input.value);toast('Đã sao chép link.')}catch{input.focus();input.select();toast('Chọn Sao chép để lấy link.')}}
}
function storeGuest(v,run){
 localStorage.setItem(v.guestKey,JSON.stringify({secret:v.secret,name:v.name,run}))
}
function guestCall(v,op,data){
 return rpc(v.c,'guest',{p_op:op,p_link:v.guest,p_secret:v.secret,p_data:data})
}
function guestQuestionIndex(v){
 if(!v.run||v.run.done||bench?.run.id!==v.run.id||bench.d.sealed)return '';
 const {responses,index}=bench.d;
 const buttons=v.run.items.map((q,i)=>{
  const r=responses[q.q_id],answered=Number.isInteger(r?.choice);
  const status=r?.unsure?'Phân vân':answered?'Đã trả lời':'Chưa trả lời';
  return `<button type="button" data-question="${i}" class="guest-number ${answered?'answered':''}" aria-label="Câu ${i+1}, ${status}" aria-current="${i===index?'step':'false'}" title="${status}">${i+1}${r?.unsure?' ⚑':''}</button>`
 }).join('');
 return `<nav class="guest-index" aria-label="Mục lục câu"><h2>Mục lục câu</h2><div>${buttons}</div></nav>`
}
function guestPage(v){
 document.title='Benchmark · Mastery';
 let body='';
 if(v.run)body=benchmarkPage(v.run);
 else if(v.secret)body=`<h1>Làm Benchmark</h1><form id="guestStart"><label class="field">Họ và tên<input name="student" required maxlength="100" autocomplete="name" value="${esc(v.name)}"></label><button class="btn primary" ${v.busy?'disabled':''}>Bắt đầu làm bài</button></form>`;
 const index=guestQuestionIndex(v);
 $('#app').innerHTML=`<div class="guest-shell"><header class="guest-header"><strong>${masteryMark} Mastery</strong>
  ${v.name?`<span class="guest-name">${esc(v.name)}</span>`:''}
  <label>Giao diện <select id="guestTheme"><option value="light">Sáng</option><option value="dark">Tối</option></select></label>
  ${document.fullscreenEnabled?'<button class="btn" id="guestFull">Toàn màn hình</button>':''}</header>
  <main id="main" class="guest-main ${index?'taking':''}"><div class="guest-content">${body}<p class="err" role="alert">${esc(v.message)}</p></div>${index}</main></div>`;
 const theme=$('#guestTheme');theme.value=appearance.theme;
 theme.onchange=()=>{
  appearance.theme=theme.value;applyAppearance();localStorage.setItem(appearanceKey,JSON.stringify(appearance));
  $('.guest-shell .bench-viewer')?.classList.toggle('dark',theme.value==='dark')
 };
 const full=$('#guestFull');
 if(full)full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){toast(e.message)}};
 const nav=$('.guest-index');
 if(nav)nav.onclick=e=>{const item=e.target.closest('[data-question]');if(item){benchmarkInput('index',Number(item.dataset.question));$('#benchPrompt')?.focus()}};
 restoreBenchmarkScroll();
 const form=$('#guestStart');
 if(form)form.onsubmit=e=>{
  e.preventDefault();v.name=form.elements.student.value.trim();
  if(!v.name)return;
  return portalWork(v,async()=>{
   storeGuest(v,null);
   v.run=await guestCall(v,'start',{name:v.name});storeGuest(v,v.run);
   if(active(v)&&!v.run.done)openBenchmark(v.run,v)
  })
 };
 const reset=$('[data-guest-reset]');
 if(reset)reset.onclick=()=>{localStorage.removeItem(v.guestKey);portal=null;portalPage()}
}

function loginForm(v){
 const roles=[['student','Học sinh','book'],['parent','Phụ huynh','users'],['tutor','Gia sư','layers']];
 return `<form id="classLogin">
  <fieldset class="rolepicker"><legend>Vai trò của bạn</legend>
   ${roles.map(([id,label,icon])=>`<label><input type="radio" name="role" value="${id}" ${v.role===id?'checked':''}>${ic(icon)}${label}</label>`).join('')}
  </fieldset>
  <label class="field">Tên đăng nhập<input name="username" autocomplete="username" autocapitalize="none" value="${esc(v.username||'')}" required></label>
  <label class="field">Mật khẩu<input name="password" type="password" autocomplete="${v.signup?'new-password':'current-password'}" minlength="${v.signup?8:1}" ${v.signup?'aria-describedby="passwordHint"':''} required></label>
  ${v.signup?'<p id="passwordHint" class="hint">Mật khẩu cần ít nhất 8 ký tự.</p>':
   `<label class="check"><input type="checkbox" name="remember" ${v.remember?'checked':''}>Duy trì đăng nhập trên thiết bị này</label>`}
  <div class="dialogend">
   <button class="btn primary" ${v.busy?'disabled':''}>${v.signup?'Đăng ký':'Đăng nhập'} ${ic('arrow')}</button>
   <button type="button" class="linkbtn" data-online="mode">${v.signup?'Đã có tài khoản':'Tạo tài khoản'}</button>
  </div>
 </form>`
}

function classroom(v,inner){
 const header=`<header class="site-header">${appHeader()}</header>`;
 const message=`<p class="err" role="alert" id="classMessage">${esc(v.message)}</p>`;
 if(v.session)return `${header}<main id="main" class="classroom">
  ${inner}${message}<footer><button class="linkbtn" data-online="exit">Đăng xuất</button></footer>
 </main>`;
 return `${header}<main id="main" class="welcome">
  <div class="entry">
   <h1>${v.signup?'Tạo tài khoản':'Lớp trực tuyến'}</h1>
   <p>Chọn vai trò để đăng nhập hoặc tạo tài khoản.</p>
   ${inner}${message}
  </div>
  ${welcomeArt}
 </main>`
}

function toggleMenu(){
 const open=document.body.classList.toggle('menuopen');
 $('.mobilenav').setAttribute('aria-expanded',String(open));
 $('.content').inert=open;
 $(open?'.mobileclose':'.mobilenav').focus()
}
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!dia.open&&document.body.classList.contains('menuopen'))toggleMenu()
});
matchMedia('(max-width: 960px)').addEventListener('change',()=>{
 if(document.body.classList.contains('menuopen'))toggleMenu()
});

function portalPage(){
 document.body.classList.remove('menuopen');
 initPortal();const v=portal;
 if(Object.hasOwn(v,'guest')){guestPage(v);return}
 let inner='';
 if(!v.session){
  inner=loginForm(v);
 }else if(v.run?.benchmark){
 inner=benchmarkPage(v.run);
 }else if(v.run){
 inner=lessonQuiz(v);
 }else if(v.dashboard?.role==='student'){
 inner=studentPage(v)+((v.section||'overview')==='overview'?familyClasses(v.dashboard):'')
 }else if(v.dashboard?.role==='tutor'){
  const classes=v.dashboard.classes;
  const createForm=`
   <form id="createClass"><label class="field">Tên lớp<input name="name" maxlength="100" required placeholder="Ví dụ: Toán lớp 8" value="${esc(v.className||'')}"></label>
   <div class="dialogend"><button class="btn primary" ${v.busy?'disabled':''}>Tạo lớp</button></div></form>`;
  const overview=!v.classView||v.classView==='overview';
  inner=overview?tutorOverview(v.dashboard,createForm)+'<h2>Lớp của tôi</h2>':
   `<div class="sectionhead"><div><span class="subject">Gia sư · ${esc(v.dashboard.username)}</span><h1>Lớp của tôi</h1></div></div>${createForm}`;
  inner+=classes.length?'<ul class="listbox">'+classes.map(c=>'<li class="listitem"><strong>'+esc(c.name)+'</strong><button class="btn" data-online="roster" data-id="'+esc(c.id)+'">Thành viên</button><button class="btn" data-online="exams" data-id="'+esc(c.id)+'">Chuyên đề</button><button class="btn" data-online="benchmark" data-id="'+esc(c.id)+'">Benchmark</button><button class="btn" data-online="results" data-id="'+esc(c.id)+'">Kết quả</button></li>').join('')+'</ul>':'<p>Bạn chưa có lớp nào.</p>';
  const selected=classes.find(c=>c.id===v.classId);
  if(selected)inner=v.classView==='results'?classResults(selected):['exams','benchmark'].includes(v.classView)?classExams(v,selected):classRoster(selected,v.accountChoices);
  else if(v.classView==='exams')inner=classExams(v,{name:'Kho riêng',exams:v.dashboard.library||[]});
  else if(['roster','benchmark','results'].includes(v.classView)){
   inner=`<h1>${tutorSections[v.classView]}</h1><section class="panel"><h2>Chọn lớp</h2>${classes.length?classes.map(c=>`<button class="nav" data-online="${v.classView}" data-id="${esc(c.id)}">${ic('book')}${esc(c.name)}</button>`).join(''):'<p>Bạn chưa có lớp nào.</p><button class="btn primary" data-online="class-list">Tạo lớp đầu tiên</button>'}</section>`
  }
 }else if(v.dashboard){
 const d=v.dashboard;
 inner='<div class="sectionhead"><div><span class="subject">Phụ huynh · '+esc(d.username)+'</span><h1>Tiến độ của con</h1></div><button class="btn" data-online="dash">Làm mới</button></div>';
 const topics=d.profiles.flatMap(p=>p.topics);
 if(topics.length){
  const children=new Map();
  for(const p of d.profiles){
   const id=p.id||p.name;
   const child=children.get(id)||[p.name,0];
   if(String(id).startsWith('account:'))child[0]=p.name.split(' · ')[0];
   child[1]+=p.topics.filter(t=>t.progress?.done).length;
   children.set(id,child)
  }
  inner+=topicMetrics(topics)+`<div class="analysis">${chart('Bài đã hoàn thành',[...children.values()],'')}
   <section>${familyClasses(d)||'<p>Chưa có thông tin lớp.</p>'}</section></div>`
 }else inner+=familyClasses(d);
 if(!d.profiles.length&&!d.memberships?.length)inner+='<p class="hint">Đang chờ gia sư liên kết tài khoản với hồ sơ của con.</p>';
 for(const p of d.profiles){
 inner+='<h3>'+esc(p.name)+'</h3>'+(p.topics.length?'<div class="listbox">'+p.topics.map(t=>'<div class="listitem"><div><strong>'+(t.benchmark?'Benchmark · ':'')+esc(t.title)+'</strong><p class="hint">'+esc(t.subject)+' · '+(t.total===0?'Chỉ lý thuyết':esc(progressText(t.progress)))+'</p></div></div>').join('')+'</div>':'<p class="hint">Chưa có bài được giao.</p>')
 }
 inner+='<p class="hint">Cập nhật mỗi 20 giây khi trang đang mở.</p>'
 }else inner='<p>Đang tải lớp học…</p><button class="btn" data-online="dash">Tải lại</button>';
 const tutor=v.dashboard?.role==='tutor';
 if(tutor||v.dashboard?.role==='student'){
  const sections=tutor?tutorSections:studentSections;
  const section=(tutor?v.classView:v.section)||'overview';
  const icons={overview:'home','class-list':'layers',roster:'users',exams:'book',benchmark:'clock',results:'chart',tasks:'book',progress:'chart',mistakes:'errors'};
  const action=tutor?'tutor-nav':'section',space=tutor?'Không gian gia sư':'Không gian học';
  const nav=Object.entries(sections).map(([id,label])=>`<button class="nav ${id===section?'active':''}" data-online="${action}" data-id="${id}" ${id===section?'aria-current="page"':''}>${ic(icons[id])}${label}</button>`).join('');
  $('#app').innerHTML=`<div class="frame"><button id="scrim" tabindex="-1" aria-label="Đóng menu" data-online="menu"></button><aside id="sidebar"><button class="iconbtn mobileclose" aria-label="Đóng menu" data-online="menu">${ic('close')}</button>${appHeader('data-online="'+action+'" data-id="overview"')}<div class="navgroup">${space.toUpperCase()}</div>${nav}<div class="bottom"><button class="nav" data-online="exit">Đăng xuất</button><div class="profile"><strong>${esc(v.dashboard.username)}</strong><small>${tutor?'Gia sư':'Học sinh'}</small></div></div></aside><div class="content"><header class="topbar"><div class="crumb"><button class="iconbtn mobilenav" aria-expanded="false" aria-controls="sidebar" aria-label="Mở menu" data-online="menu">${ic('menu')}</button>${space} / ${esc(sections[section])}</div></header><main id="main" class="${tutor?'tutor-main':''}">${inner}<p class="err" role="alert" id="classMessage">${esc(v.message)}</p></main></div></div>`;
 }else $('#app').innerHTML=classroom(v,inner);
 if(v.busy)document.querySelectorAll('[data-online], [data-roster] input, [data-roster] select, [data-roster] button').forEach(b=>b.disabled=true);
 for(const form of document.querySelectorAll('[data-roster]')){
  form.onsubmit=e=>{
   e.preventDefault();
   const data=Object.fromEntries(new FormData(form));
   return portalWork(v,async()=>{
    if(form.dataset.roster==='place_lesson'){
     v.dashboard=await portalCall(v,'place_lesson',data);
     v.savedLesson=data.exam_id;v.classId=data.class_id;v.examDraft=null;toast('Đã chuyển chuyên đề vào lớp.');return
    }
    v.dashboard=await portalCall(v,form.dataset.roster,{...data,class_id:v.classId});if(form.dataset.roster==='assign_exam')toast('Đã giao bài.')
   })
  }
 }
 const parentForm=document.querySelector('[data-roster="link_parent"]');
 if(parentForm){
  const {student_id,username}=parentForm.elements;
  const students=v.dashboard.classes.find(c=>c.id===v.classId).students;
  student_id.onchange=()=>{
   const student=students.find(s=>s.id===student_id.value);
   const names=student?(v.accountChoices?.parents||[]).filter(n=>!student.parents.includes(n)):[];
   username.innerHTML=rosterOptions(names,!student?'Chọn học sinh trước':names.length?'Chọn phụ huynh':'Chưa có phụ huynh để liên kết');
   username.disabled=v.busy||!names.length;parentForm.querySelector('button').disabled=username.disabled
  };
  student_id.onchange()
 }
 const upload=$('#uploadExam');
 if(upload){
  const f=upload.elements;
  const benchmark=v.classView==='benchmark';
  function parseSelectedExam(raw){
   const parsed=parseClassExam(raw);
   if(Boolean(parsed.benchmark)!==benchmark)throw Error(benchmark?'Đề này thuộc mục Chuyên đề.':'Hãy mở mục Benchmark để tải đề này.');
   return parsed
  }
  if(v.busy)for(const el of f)el.disabled=true;
  const status=upload.querySelector('#importStatus'),save=upload.querySelector('button[type=submit],button.primary');
  f.questions.oninput=()=>{status.textContent='';f.questions.setCustomValidity('')};
  f.file.onchange=async()=>{
   const file=f.file.files[0];if(!file)return;
   f.file.disabled=save.disabled=true;
   status.className='hint';status.textContent='Đang đọc tệp…';
   try{
    const raw=(await file.text()).trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1').trim();
    if(!upload.isConnected)return;
    if(!raw)throw Error('Tệp trống.');
    const parsed=parseSelectedExam(raw);
    const meta=raw.startsWith('{')?JSON.parse(raw):{};
    f.questions.value=benchmark?raw:editableQuiz(parsed.questions);
    f.questions.setCustomValidity('');
    f.title.value=meta.title||f.title.value||file.name.replace(/\.[^.]+$/,'');
    if(meta.subject||meta.clusters)f.subject.value=meta.subject||'Tiếng Anh';
    $('#classMessage').textContent='';
    status.textContent='Đã điền '+parsed.questions.length+' câu từ '+file.name+'. ';
    const jump=document.createElement('button');
    jump.type='button';jump.className='linkbtn';jump.textContent='Xem câu hỏi';
    jump.onclick=()=>{f.questions.focus();f.questions.scrollIntoView({block:'center'})};
    status.append(jump)
   }catch(e){
    status.className='err';
    const reason=e instanceof SyntaxError?'JSON chưa hợp lệ. '+e.message:e.message;
    status.textContent='Chưa nhập '+file.name+'. '+reason+' Nội dung cũ được giữ nguyên. Chọn lại tệp hoặc sửa ô câu hỏi.';
    f.questions.setCustomValidity('Hãy chọn lại tệp hoặc sửa ô câu hỏi trước khi lưu.');
    const cancel=document.createElement('button');
    cancel.type='button';cancel.className='linkbtn';cancel.textContent='Bỏ qua tệp';
    cancel.onclick=()=>{status.textContent='';f.questions.setCustomValidity('')};
    status.append(' ',cancel);
    f.file.value=''
   }finally{f.file.disabled=save.disabled=false}
  };
  upload.onsubmit=e=>{
   e.preventDefault();
   const draft={destination:benchmark?v.classId:f.destination.value,title:f.title.value.trim(),subject:f.subject.value.trim(),questions:f.questions.value,theory:f.theory?.value.trim()||'',slides:f.slides?.value.trim()||''};
   const old=v.examDraft;
   draft.id=old?.id&&old.destination===draft.destination&&old.title===draft.title&&old.subject===draft.subject&&old.questions===draft.questions&&old.theory===draft.theory&&old.slides===draft.slides?old.id:uid();
   v.examDraft=draft;
   return portalWork(v,async()=>{
    if((draft.theory||draft.slides)&&!v.dashboard.supports_theory)throw Error('Máy chủ chưa hỗ trợ lưu lý thuyết. Hãy liên hệ quản trị viên cập nhật Mastery.');
    if(!draft.title)throw Error('Nhập tên đề.');
    if(!benchmark&&!draft.questions.trim()&&!draft.theory&&!draft.slides)throw Error('Thêm lý thuyết, slide Canva hoặc câu hỏi.');
    if(!benchmark&&!v.dashboard.library&&(!draft.destination||!draft.questions.trim()||!draft.subject))throw Error('Máy chủ cần cập nhật để lưu chuyên đề không có lớp, môn hoặc câu hỏi.');
    const parsed=!benchmark&&!draft.questions.trim()?{questions:[]}:parseSelectedExam(draft.questions);
     v.dashboard=await portalCall(v,parsed.benchmark?'upload_benchmark':'upload_exam',{class_id:draft.destination||null,exam_id:draft.id,title:draft.title,subject:draft.subject,...theoryPayload(draft),...parsed});
    v.savedLesson=draft.id;v.classId=draft.destination||null;v.examDraft=null;toast(v.classId?'Đã lưu đề.':'Đã lưu vào kho riêng.')
   })
  }
 }
 const createForm=$('#createClass');
 if(createForm)createForm.onsubmit=e=>{
  e.preventDefault();v.className=createForm.elements.name.value.trim();
  return portalWork(v,async()=>{
   if(!v.className)throw Error('Hãy nhập tên lớp.');
   v.dashboard=await portalCall(v,'create_class',{name:v.className});v.className=''
  })
 };
 const f=$('#classLogin');if(f)f.onsubmit=async e=>{e.preventDefault();const data=new FormData(f);v.role=data.get('role');v.username=data.get('username');if(!v.signup)v.remember=data.has('remember');
 await portalWork(v,async()=>{
  if(v.signup){
   await rpc(v.c,'register',{p_username:v.username,p_password:data.get('password'),p_role:v.role});
   v.signup=false;v.message=v.role==='tutor'?'Đã tạo tài khoản gia sư. Đăng nhập để tạo lớp đầu tiên.':'Đã tạo tài khoản. Đăng nhập để xem trạng thái liên kết.';return
  }
  const login=await rpc(v.c,'login',{p_username:v.username,p_password:data.get('password'),p_role:v.role});
  if(!active(v))return;
  const key=sessionSlot(v.c);
  sessionStorage.removeItem(key);localStorage.removeItem(key);localStorage.removeItem(key+':identity');
  (v.remember?localStorage:sessionStorage).setItem(key,JSON.stringify(login));
  if(v.remember)localStorage.setItem(key+':identity',JSON.stringify({username:login.username,role:login.role}));
  v.session=login;if(!resumeClassBenchmark(v))v.dashboard=await portalCall(v,'dashboard')
 })};
 restoreBenchmarkScroll();
 document.title=tutor?(tutorSections[v.classView||'overview']+' · Mastery'):'Lớp trực tuyến · Mastery'
}
function portalCall(v,op,data={}){return rpc(v.c,'portal',{p_token:v.session.token,p_op:op,p_data:data})}
async function portalWork(v,fn){
 if(!active(v)||v.busy)return;v.busy=true;v.message='';portalPage();
 try{await fn()}catch(e){if(active(v)){if(e.expired)endSession(v);v.message=e.message}}
 finally{v.busy=false;if(active(v))portalPage()}
}
async function loadDashboard(v){await portalWork(v,async()=>{v.dashboard=await portalCall(v,'dashboard');v.run=null;v.feedback=null})}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-online]');if(!b||b.disabled)return;
 const v=portal,op=b.dataset.online;
 if(op==='theory'){
  const t=v.dashboard.profiles.flatMap(p=>p.topics).find(t=>t.id===b.dataset.id);
  if(hasTheory(t))showTheory(t);
  return
 }
 if(op==='edit-theory'){
  const item=(v.classId?v.dashboard.classes.find(c=>c.id===v.classId).exams:v.dashboard.library).find(e=>e.id===b.dataset.exam);
  dialog(item.title,`<form id="editTheory">${theoryFields(item)}<p class="err" role="alert"></p><button class="btn primary">Lưu lý thuyết</button></form>`);
  const form=$('#editTheory');
  form.onsubmit=async event=>{
   event.preventDefault();
   const save=form.querySelector('button');save.disabled=true;
   try{
    const data=Object.fromEntries(new FormData(form));

    const dashboard=await portalCall(v,'update_theory',{...theoryPayload(data),class_id:v.classId,exam_id:item.id});
    if(active(v)){v.dashboard=dashboard;if(form.isConnected)close();portalPage();toast('Đã lưu lý thuyết.')}
   }catch(error){form.querySelector('.err').textContent=error.message}
   finally{save.disabled=false}
  };
  return
 }
 if(op==='pick'){
  v.choice=Number(b.dataset.id);
  for(const option of document.querySelectorAll('[data-online=pick]')){
   option.classList.toggle('chosen',option===b);
   option.setAttribute('aria-pressed',String(option===b))
  }
  $('[data-online=submit-answer]').disabled=false;
  return
 }
 if(op==='share_benchmark'||op==='close_guest_link'){
  if(op==='close_guest_link'&&!confirm('Đóng link cho lượt mới? Học sinh đã bắt đầu vẫn có thể nộp bài.'))return;
  return portalWork(v,async()=>{
   const result=await portalCall(v,op,{exam_id:b.dataset.exam});
   const exam=v.dashboard.classes.flatMap(c=>c.exams).find(e=>e.id===b.dataset.exam);
   if(exam)exam.guest_open=!!result.link;
   if(result.link)showGuestLink(v,result.link)
  })
 }
 if(op==='download-report'||op==='copy-report')return portalWork(v,async()=>exportBenchmark(await portalCall(v,'benchmark_report',{id:b.dataset.id}),op));
 if(op==='menu'){toggleMenu();return}
 document.body.classList.remove('menuopen');
 async function loadChoices(){
  v.accountChoices=null;
  return portalWork(v,async()=>{v.accountChoices=await portalCall(v,'account_choices',{class_id:v.classId})})
 }
 if(v.run?.benchmark&&!v.run.done&&['section','dash'].includes(op)){localStorage.removeItem(classBenchmarkKey(v))}
 if(op==='refresh-choices')return loadChoices();
 if(op==='tutor-nav'&&v.dashboard?.role==='tutor'&&Object.hasOwn(tutorSections,b.dataset.id)){
  const view=b.dataset.id;
  const selected=v.dashboard.classes.find(c=>c.id===v.classId)||(v.dashboard.classes.length===1?v.dashboard.classes[0]:null);
  v.classId=['overview','class-list','exams'].includes(view)?null:selected?.id;
  v.classView=view;if(view==='roster'&&v.classId)return loadChoices();v.examDraft=null;v.message='';portalPage();window.scrollTo(0,0);return
 }
 if(['roster','exams','benchmark','results','class-list'].includes(op)){
  v.classView=op;v.examDraft=null;v.classId=b.dataset.id||null;if(op==='roster'&&v.classId)return loadChoices();v.message='';portalPage();return
 }
 if(['read_exam','delete_class','delete_exam','withdraw','unlink_parent','remove_student'].includes(op)){
  if(b.dataset.confirm&&!window.confirm(b.dataset.confirm))return;
  return portalWork(v,async()=>{
   const data=await portalCall(v,op,{class_id:v.classId,exam_id:b.dataset.exam,confirmed_recipients:b.dataset.recipients,student_id:b.dataset.student,username:b.dataset.username});
   if(op==='read_exam'){
    v.examDraft={theory:data.theory,slides:data.slides,title:data.title+' (bản sao)',subject:data.subject,questions:!data.questions.length?'':JSON.stringify(data.benchmark?benchmarkSource(data):data.questions,null,2)};
    toast('Có thể chỉnh sửa rồi lưu thành đề mới.');window.scrollTo(0,0)
   }else{v.dashboard=data;if(op==='delete_class')v.classId=null;toast(op==='delete_exam'?'Đã xóa đề.':'Đã cập nhật.')}
  })
 }
 if(op==='mode'){v.signup=!v.signup;v.role=$('#classLogin input:checked').value;v.username=$('#classLogin [name=username]').value;v.message='';portalPage();$('#classLogin [name=username]').focus();return}
 if(op==='dash'){if(v.run)v.section=v.run.benchmark?'benchmark':'tasks';return loadDashboard(v)}
 await portalWork(v,async()=>{
  if(v.dashboard?.role==='student'&&op==='section'&&Object.hasOwn(studentSections,b.dataset.id)){
   if(v.run){v.dashboard=await portalCall(v,'dashboard');v.run=null;v.feedback=null}
   v.section=b.dataset.id;v.reviewIndex=0;v.practiceNote='';return
  }
  if(v.dashboard?.role==='student'&&['practice','skip'].includes(op)){
   const rows=readNotebook(v),index=v.reviewIndex||0,r=rows[index];
   if(!r)return;
   if(op==='skip'){v.reviewIndex=(index+1)%rows.length;v.practiceNote='';return}
   if(Number(b.dataset.id)===r.answer){
    rows.splice(index,1);localStorage.setItem(notebookKey(v),JSON.stringify(rows));v.reviewIndex=0;
    v.practiceNote='Chính xác. '+(r.explanation||'')
   }else v.practiceNote='Chưa đúng. '+(r.explanation||'Hãy thử lại.');
   return
  }
  if(op==='exit'){
   await portalCall(v,'logout');
   endSession(v);localStorage.removeItem(sessionSlot(v.c)+':identity');v.username='';v.role='student'
  }else if(op==='start'){v.choice=null;v.run=await portalCall(v,'start',{topic:b.dataset.id});v.feedback=null;if(v.run.benchmark){v.section='benchmark';openBenchmark(v.run,v)}}
  else if(op==='submit-answer'&&v.choice!=null&&!v.feedback){
   const attempt=v.run;
   v.previousQuestion=attempt.question;
   v.run=await portalCall(v,'answer',{id:attempt.id,index:attempt.answered,choice:v.choice});
   v.feedback=v.run.feedback;
   try{rememberAnswer(v,attempt,v.feedback)}
   catch{v.message='Đã lưu đáp án trên lớp. Trình duyệt không thể lưu Sổ lỗi sai.'}
  }
  else if(op==='next'){v.feedback=null;v.choice=null;v.previousQuestion=null}
 })
});
window.addEventListener('storage',e=>{
 if(!portal?.c||!portal.remember||e.key!==sessionSlot(portal.c))return;
 portal=null;portalPage()
});
setInterval(()=>{
 if(!portal||!active(portal)||document.hidden)return;
 const role=portal.dashboard?.role;
 if(role==='parent'||(role==='tutor'&&portal.classView==='results'))loadDashboard(portal)
},20000);
portalPage();
