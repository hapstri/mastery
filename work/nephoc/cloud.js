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
 if(!response.ok||data?.error){const err=new Error(data?.error||data?.message||'Máy chủ chưa thể xử lý yêu cầu.');err.expired=data?.code==='PT401';throw err}
 return data
}
let ownerKey='',ownerData=null;
function forgetOwner(){ownerKey='';ownerData=null}
function cloudSettings(){
 return section('Lớp trực tuyến')+'<div class="panel"><p class="hint">Kết nối một dự án Supabase để giao bài, cấp tài khoản học sinh và cho phụ huynh theo dõi tiến độ.</p><div class="actions" style="margin-top:13px">'+button('Quản lý kết nối','cloud-admin','settings')+'<a class="btn" href="#lop">Đăng nhập lớp</a></div></div>'
}
function adminDialog(){
 if(!unlocked)return;
 const c=savedConfig();
 if(!ownerKey||!ownerData){
 dialog('Kết nối lớp trực tuyến','<p class="hint">Chạy supabase.sql trong SQL Editor của dự án. Sau đó chạy <code>select nh_private.rotate_owner_key();</code> để lấy khóa ghép nối cho riêng gia sư. Lệnh này thay khóa cũ.</p><form id="cloudPair">'+field('Project URL','url',c?.url||'')+field('Publishable key / anon key','key',c?.key||'')+'<label class="field">Khóa ghép nối riêng<input type="password" name="owner" autocomplete="off" required></label>'+errBox+'<div class="dialogend"><button class="btn primary">Kết nối</button></div></form>');
 const f=$('#cloudPair');
 f.onsubmit=async e=>{e.preventDefault();await submitting(f,async()=>{
  const config=checkConfig(f.url.value,f.key.value),secret=f.owner.value.trim();
  const data=await rpc(config,'owner',{p_key:secret,p_op:'status'});
  if(!unlocked||!f.isConnected||!dia.open)return;
  localStorage.setItem(cfgSlot,JSON.stringify(config));ownerData=data;ownerKey=secret;adminDialog()
 })};return
 }
 const familyUrl=location.href.split('#')[0]+'#lop?'+new URLSearchParams({url:c.url,key:c.key});
 const profiles=ownerData.profiles;
 dialog('Lớp trực tuyến','<p class="hint">'+esc(new URL(c.url).host)+' · Danh mục phiên bản '+esc(ownerData.revision)+'</p><label class="field">Liên kết đăng nhập của lớp<input readonly id="familyUrl" value="'+esc(familyUrl)+'"></label><p class="hint">Dùng địa chỉ web gia đình có thể mở. Nếu đang mở tệp HTML trên máy, hãy đặt ứng dụng lên web trước khi gửi liên kết.</p><div class="actions" style="margin:15px 0">'+button('Đồng bộ danh mục','cloud-publish','upload')+button('Làm mới tiến độ','cloud-refresh','chart')+button('Ngắt ghép nối','cloud-unpair','lock')+'</div><h3>Cấp tài khoản</h3>'+(profiles.length?'<form id="cloudAccount"><div class="twocol"><label class="field">Vai trò<select name="role"><option value="student">Học sinh</option><option value="parent">Phụ huynh</option></select></label><label class="field">Tên đăng nhập<input name="username" minlength="3" maxlength="48" pattern="[a-zA-Z0-9_.\\-]{3,48}" autocomplete="off" required></label></div><label class="field">Mật khẩu (ít nhất 8 ký tự)<input type="password" minlength="8" name="password" autocomplete="new-password" required></label><fieldset><legend>Hồ sơ liên kết</legend>'+profiles.map(p=>'<label class="check"><input type="checkbox" name="linked" value="'+esc(p.id)+'">'+esc(p.name)+'</label>').join('')+'</fieldset><p class="hint">Chọn một hồ sơ cho học sinh, hoặc các con của phụ huynh.</p><div class="dialogend"><button class="btn primary">Tạo tài khoản</button></div></form>':'<p class="hint">Tạo hồ sơ học sinh và giao bài trong mục Hồ sơ học, sau đó đồng bộ danh mục.</p>')+errBox+'<h3 style="margin:15px 0 7px">Lượt làm gần đây</h3>'+(ownerData.progress.length?'<div class="listbox">'+ownerData.progress.map(a=>'<div class="listitem"><div><strong>'+esc(a.title)+'</strong><div class="hint">'+esc(profiles.find(p=>p.id===a.profile)?.name||'Hồ sơ đã gỡ')+'</div></div>'+esc(progressText(a))+'</div>').join('')+'</div>':'<p class="hint">Chưa có lượt làm trực tuyến.</p>'));
 const f=$('#cloudAccount');if(f)f.onsubmit=async e=>{e.preventDefault();await submitting(f,async()=>{
 const linked=new FormData(f).getAll('linked');
 if(!linked.length||f.role.value==='student'&&linked.length!==1)throw Error('Kiểm tra số hồ sơ đã chọn cho vai trò này.');
 const data=await ownerCall('create',{username:f.username.value,password:f.password.value,role:f.role.value,profiles:linked});if(!data)return;
 ownerData=data;adminDialog();toast('Đã cấp tài khoản.')
 })}
}
async function submitting(form,fn){
 const submit=form.querySelector('button:not([type]),button[type=submit]');if(submit.disabled)return;
 submit.disabled=true;$('#formError').textContent='';
 try{await fn()}catch(e){errorMsg(e)}finally{submit.disabled=false}
}
async function ownerCall(op,data={}){
 const key=ownerKey;if(!key||!unlocked)throw Error('Hãy mở lại kết nối gia sư.');
 const r=await rpc(savedConfig(),'owner',{p_key:key,p_op:op,p_data:data});return key===ownerKey&&unlocked?r:null
}
function exportCatalog(){
 const profiles=state.profiles.filter(p=>p.id!=='self');
 const topics=state.topics.filter(t=>t.published&&profiles.some(p=>p.assigned.includes(t.id)));
 return {profiles:profiles.map(p=>({...p,assigned:p.assigned.filter(id=>topics.some(t=>t.id===id))})),topics:topics.map(t=>({id:t.id,title:t.title,subject:t.subject,questions:t.questions}))}
}
function progressText(a){return !a?'Chưa làm':a.done?'Hoàn thành · '+a.score+'/10':'Đang làm · '+a.answered+'/'+a.total}
async function cloudAction(action){
 if(action==='cloud-admin'){gate(adminDialog);return}
 if(!unlocked||!ownerKey)return;
 if(action==='cloud-unpair'){forgetOwner();adminDialog()}
 if(action==='cloud-refresh'){const r=await ownerCall('status');if(r&&dia.open){ownerData=r;adminDialog()}}
 if(action==='cloud-publish'){
 const catalog=exportCatalog(),revision=ownerData.revision;
 confirmAction('Đồng bộ danh mục lớp?', 'Thay danh mục trực tuyến bằng '+catalog.profiles.length+' hồ sơ học sinh và '+catalog.topics.length+' chuyên đề đang giao trên thiết bị này. Lịch sử làm bài trực tuyến được giữ lại.','Đồng bộ',async()=>{
  const btn=$('#confirm');btn.disabled=true;
  try{const r=await ownerCall('publish',{catalog,revision});if(r&&dia.open){ownerData=r;adminDialog();toast('Đã đồng bộ danh mục lớp.')}}catch(ex){errorMsg(ex)}finally{btn.disabled=false}
 })}
}
const classRoute=()=>/^#lop(?:\?|$)/.test(location.hash);
let portal=null;
function portalConfig(){
 const params=new URLSearchParams(location.hash.split('?')[1]);
 if(params.has('url')||params.has('key'))return checkConfig(params.get('url')||'',params.get('key')||'');
 return savedConfig()
}
function sessionSlot(c){return 'nephoc-session:'+c.url}
function endSession(v){
 if(v.c)sessionStorage.removeItem(sessionSlot(v.c));v.session=null;v.dashboard=null;v.run=null;v.feedback=null;v.role='student';v.section='overview';v.practiceNote='';v.reviewIndex=0
}
function initPortal(){
 if(portal?.hash===location.hash)return;
 const v={hash:location.hash,role:'student',c:null,session:null,dashboard:null,run:null,feedback:null,busy:false,message:''};portal=v;
 try{v.c=portalConfig();if(v.c)v.session=JSON.parse(sessionStorage.getItem(sessionSlot(v.c))||'null')}
 catch{v.message='Liên kết lớp chưa hợp lệ. Hãy mở liên kết do gia sư gửi.'}
 if(v.session)queueMicrotask(()=>loadDashboard(v))
}
function active(v){return portal===v&&classRoute()&&v.hash===location.hash}
const studentSections={overview:'Tổng quan',tasks:'Bài được giao',progress:'Tiến độ',mistakes:'Sổ lỗi sai'};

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
function studentPage(v){
 const page=v.section||'overview', topics=v.dashboard.profiles.flatMap(p=>p.topics);
 const nav=Object.entries(studentSections).map(([id,label])=>`<button class="tab ${page===id?'on':''}" data-online="section" data-id="${id}" aria-pressed="${page===id}">${label}</button>`).join('');
 let body='';
 if(page==='overview'){
  const counts=[['Được giao',topics.length],['Đang làm',topics.filter(t=>t.progress&&!t.progress.done).length],['Hoàn thành',topics.filter(t=>t.progress?.done).length]];
  body='<div class="statgrid">'+counts.map(([name,n])=>`<div class="stat"><span class="statname">${name}</span><strong>${n}</strong></div>`).join('')+'</div>';
  const next=topics.find(t=>t.progress&&!t.progress.done)||topics.find(t=>!t.progress);
  if(next)body+=studentTask(next);
  else body+=topics.length?'Bạn đã hoàn thành các bài được giao.':'Chưa có bài được giao.'
 }else if(page==='tasks'){
  body=topics.length?topics.map(studentTask).join(''):'Chưa có bài được giao.'
 }else if(page==='progress'){
  body=topics.length?topics.map(t=>`<div class="listitem"><strong>${esc(t.title)}</strong><span>${esc(progressText(t.progress))}</span></div>`).join(''):'Tiến độ sẽ hiển thị khi có bài được giao.'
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
 return `<nav class="filters" aria-label="Không gian học sinh">${nav}</nav><div class="sectionhead"><div><span class="subject">Học sinh · ${esc(v.dashboard.username)}</span><h2>${studentSections[page]}</h2></div><button class="btn" data-online="dash">Làm mới</button></div>${body}`
}
function studentTask(t){
 return `<div class="listitem"><div><strong>${esc(t.title)}</strong><p class="hint">${esc(t.subject)} · ${esc(progressText(t.progress))}</p></div><button class="btn" data-online="start" data-id="${esc(t.id)}">${!t.progress?'Làm bài':t.progress.done?'Làm lại':'Tiếp tục'}</button></div>`
}

function portalPage(){
 initPortal();const v=portal;
 const welcome='<div class="class-intro"><div class="brand">'+masteryMark+'Mastery</div><h1>'+(v.dashboard?.role==='student'?'Không gian học sinh':'Lớp trực tuyến')+'</h1><p>'+(v.dashboard?.role==='student'?esc(v.dashboard.profiles.map(p=>p.name).join(', ')):v.session?'Bài học và tiến độ của gia đình.':'Chọn vai trò và đăng nhập bằng tài khoản gia sư đã cấp.')+'</p></div>';
 let inner='';
 if(!v.session){
 inner='<form id="classLogin"><fieldset class="rolepicker"><legend>Vai trò của bạn</legend>'+[['student','Học sinh','book'],['parent','Phụ huynh','users']].map(([r,n,i])=>'<label><input type="radio" name="role" value="'+r+'" '+(v.role===r?'checked':'')+'>'+ic(i)+n+'</label>').join('')+'</fieldset><label class="field">Tên đăng nhập<input name="username" autocomplete="username" autocapitalize="none" value="'+esc(v.username||'')+'" required></label><label class="field">Mật khẩu<input name="password" type="password" autocomplete="current-password" required></label>'+(!v.c?'<p class="hint">Thiết bị này chưa kết nối lớp. Hãy mở liên kết gia sư gửi, hoặc thiết lập dự án trong Dữ liệu cá nhân.</p>':'<p class="hint">Lớp tại '+esc(new URL(v.c.url).host)+'</p>')+'<div class="dialogend"><button class="btn primary" '+(!v.c||v.busy?'disabled':'')+'>'+(v.busy?'Đang đăng nhập…':'Đăng nhập')+'</button></div></form>'
 }else if(v.run){
 const a=v.run,fb=v.feedback;
 inner='<div class="sectionhead"><h2>'+esc(a.title)+'</h2><span class="pill">'+a.answered+'/'+a.total+'</span></div>';
 if(fb)inner+='<div class="feedback"><strong>'+(fb.choice===fb.answer?'Chính xác.':'Đáp án đúng: '+esc(fb.options[fb.answer])+'.')+'</strong> '+esc(fb.explanation)+'</div><div class="dialogend"><button class="btn primary" data-online="next">'+(a.done?'Xem kết quả':'Câu tiếp theo')+'</button></div>';
 else if(a.done)inner+='<h3>Kết quả: '+esc(a.score)+'/10</h3>';
 else inner+='<h3 class="question">'+esc(a.question.text)+'</h3><div class="options">'+a.question.options.map((o,i)=>'<button class="option" data-online="pick" data-id="'+i+'"><span class="optletter">'+'ABCD'[i]+'</span>'+esc(o)+'</button>').join('')+'</div><p class="hint" style="margin-top:10px">Chọn một đáp án để gửi và chấm điểm.</p>';
 inner+='<div class="actions" style="margin-top:18px"><button class="btn" data-online="dash">Về danh sách bài</button></div>'
 }else if(v.dashboard?.role==='student'){
 inner=studentPage(v)
 }else if(v.dashboard){
 const d=v.dashboard;
 inner='<div class="sectionhead"><div><span class="subject">Phụ huynh · '+esc(d.username)+'</span><h2>Tiến độ của con</h2></div><button class="btn" data-online="dash">Làm mới</button></div>';
 if(!d.profiles.length)inner+='<p class="hint">Chưa có hồ sơ đang được chia sẻ với tài khoản này.</p>';
 for(const p of d.profiles){
 inner+='<h3 style="margin:19px 0 8px">'+esc(p.name)+'</h3>'+(p.topics.length?'<div class="listbox">'+p.topics.map(t=>'<div class="listitem"><div><strong>'+esc(t.title)+'</strong><p class="hint">'+esc(t.subject)+' · '+esc(progressText(t.progress))+'</p></div></div>').join('')+'</div>':'<p class="hint">Chưa có bài được giao.</p>')
 }
 inner+='<p class="hint" style="margin-top:12px">Cập nhật mỗi 20 giây khi trang đang mở.</p>'
 }else inner='<p>Đang tải lớp học…</p><button class="btn" data-online="dash">Tải lại</button>';
 $('#app').innerHTML='<main id="main" class="classroom">'+welcome+'<div class="panel">'+inner+'<p class="err" role="alert" id="classMessage">'+esc(v.message)+'</p></div><div class="class-footer">'+(v.session?'<button class="linkbtn" data-online="exit">Đăng xuất</button>':'<a href="#home">Về không gian cá nhân</a>')+'</div></main>';
 if(v.busy)document.querySelectorAll('[data-online]').forEach(b=>b.disabled=true);
 const f=$('#classLogin');if(f)f.onsubmit=async e=>{e.preventDefault();const data=new FormData(f);v.role=data.get('role');v.username=data.get('username');
 await portalWork(v,async()=>{
  const login=await rpc(v.c,'login',{p_username:v.username,p_password:data.get('password'),p_role:v.role});
  if(!active(v))return;v.session=login;sessionStorage.setItem(sessionSlot(v.c),JSON.stringify(login));v.dashboard=await portalCall(v,'dashboard')
 })};
 document.title='Lớp trực tuyến · Mastery'
}
function portalCall(v,op,data={}){return rpc(v.c,'portal',{p_token:v.session.token,p_op:op,p_data:data})}
async function portalWork(v,fn){
 if(!active(v)||v.busy)return;v.busy=true;v.message='';portalPage();
 try{await fn()}catch(e){if(active(v)){if(e.expired)endSession(v);v.message=e.message}}
 finally{v.busy=false;if(active(v))portalPage()}
}
async function loadDashboard(v){await portalWork(v,async()=>{v.dashboard=await portalCall(v,'dashboard');v.run=null;v.feedback=null})}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-online]');if(!b||b.disabled||!classRoute())return;
 const v=portal,op=b.dataset.online;
 if(op==='dash'){if(v.run)v.section='tasks';return loadDashboard(v)}
 await portalWork(v,async()=>{
  if(v.dashboard?.role==='student'&&op==='section'&&Object.hasOwn(studentSections,b.dataset.id)){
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
   await portalCall(v,'logout');endSession(v)
  }else if(op==='start'){v.run=await portalCall(v,'start',{topic:b.dataset.id});v.feedback=null}
  else if(op==='pick'){const a=v.run;v.run=await portalCall(v,'answer',{id:a.id,index:a.answered,choice:Number(b.dataset.id)});v.feedback=v.run.feedback;try{rememberAnswer(v,a,v.feedback)}catch{v.message='Đã lưu đáp án trên lớp. Trình duyệt không thể lưu Sổ lỗi sai.'}}
  else if(op==='next')v.feedback=null
 })
});
setInterval(()=>{if(portal&&active(portal)&&!document.hidden&&portal.dashboard?.role==='parent')loadDashboard(portal)},20000);
// Direct class links also work on browsers that disable local IndexedDB.
if(classRoute())portalPage();
