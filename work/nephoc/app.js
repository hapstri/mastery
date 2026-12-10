const paths={book:'M3 4c3-1 6-.5 9 2 3-2.5 6-3 9-2v14c-3-1-6-.5-9 2-3-2.5-6-3-9-2z M12 6v14',home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',layers:'m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',errors:'M6 3h12v18l-6-4-6 4z M12 7v4 M12 13v.1',edit:'M4 4h9 M4 4v16h16v-9 M9 15l1-4 9-9 3 3-9 9z',users:'M3 20v-1a6 6 0 0 1 12 0v1 M14 4a4 4 0 0 1 0 8 M17 14a6 6 0 0 1 4 6 M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0',chart:'M3 3v18h18 M7 16v-5 M12 16V7 M17 16v-7',settings:'M3 6h8 M15 6h6 M3 12h2 M9 12h12 M3 18h11 M18 18h3 M11 3v6 M5 9v6 M14 15v6',down:'m6 9 6 6 6-6',right:'m9 5 7 7-7 7',arrow:'M4 12h16 M14 6l6 6-6 6',chevs:'m8 9 4-4 4 4 M8 15l4 4 4-4',calendar:'M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18',flag:'M5 21V3c5-3 8 3 14 0v10c-6 3-9-3-14 0',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',check:'m4 12 5 5L20 6',award:'M17 9a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M8 13l-2 8 6-3 6 3-2-8',file:'M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7',plus:'M12 4v16 M4 12h16',close:'m5 5 14 14 M19 5 5 19',trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',menu:'M3 5h18 M3 12h18 M3 19h18',leaf:'M20 3Q4 2 5 14q2 6 8 4 7-2 7-15z M4 21 15 9',list:'M8 6h13 M8 12h13 M8 18h13 M3 6h.1 M3 12h.1 M3 18h.1',back:'M20 12H4 M10 6l-6 6 6 6',unlock:'M6 10h13v11H6z M9 10V6a4 4 0 0 1 8 0',upload:'M12 16V4 M7 9l5-5 5 5 M4 17v4h16v-4'};
const ic=n=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const masteryMark='<span class="mastery-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
const $=s=>document.querySelector(s);
const dia=$('#dialog'),uid=()=>crypto.randomUUID();
const labels={database:'Database',home:'Tổng quan',topics:'Chuyên đề của tôi',errors:'Sổ lỗi sai',bank:'Kho chuyên đề',profiles:'Hồ sơ học',stats:'Theo dõi tiến độ',settings:'Dữ liệu cá nhân',quiz:'Làm bài'};
const tutorPages=['database','bank','profiles','stats'];
let pid='self',unlocked=false,filter='Tất cả',selected=null,feedback=null,quizStep='',toastTimer=null;
try{pid=sessionStorage.getItem('nephoc-profile')||'self'}catch{}
function toast(s){$('#notice').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#notice').textContent='',4500)}
const button=(text,action,icon='',cls='',id='')=>'<button type="button" class="btn '+cls+'" data-a="'+action+'" data-id="'+esc(id)+'">'+(icon?ic(icon):'')+esc(text)+'</button>';
const route=()=>{const [name,id]=location.hash.slice(1).split('/');return {name:Object.hasOwn(labels,name)?name:'home',id}};
function go(name,id=''){const hash='#'+name+(id?'/'+id:'');if(location.hash===hash)render();else location.hash=hash;document.body.classList.remove('menuopen')}
const profile=()=>state.profiles.find(p=>p.id===pid)||state.profiles[0];
const available=()=>state.topics.filter(t=>t.published&&(pid==='self'||profile().assigned.includes(t.id)));
const attempts=(tid,kind)=>state.attempts.filter(a=>a.pid===pid&&(!tid||a.tid===tid)&&(!kind||a.kind===kind));
const latest=(tid,kind='full')=>attempts(tid,kind).at(-1);
const hits=a=>a.answers.reduce((n,v,i)=>n+(v===a.questions[i].answer),0);
const score=a=>(hits(a)*10/a.questions.length).toLocaleString('vi-VN',{maximumFractionDigits:1});
const keyQ=q=>JSON.stringify([q.text,q.options,q.answer]);
function mistakes(t){
 const results=new Map();
 for(const a of attempts(t.id))a.answers.forEach((v,i)=>results.set(keyQ(a.questions[i]),v!==a.questions[i].answer));
 return t.questions.filter(q=>results.get(keyQ(q)))
}
function badge(a){const txt=!a?'Chưa làm':a.done?'Hoàn thành · '+score(a)+'/10':'Đang làm · '+a.answers.length+'/'+a.questions.length;return '<span class="badge '+(!a?'':a.done?'done':'doing')+'"><i class="dot"></i>'+txt+'</span>'}
const head=(s,extra='')=>'<div class="heading"><h1>'+esc(s)+'</h1>'+extra+'</div>';
const section=(s,extra='')=>'<div class="sectionhead"><h2>'+esc(s)+'</h2>'+extra+'</div>';
const empty=(s,p,icon='book')=>'<div class="empty panel">'+ic(icon)+'<h3>'+esc(s)+'</h3><p>'+esc(p)+'</p></div>';
function card(t){
 const glyph={math:'ƒx',english:'Aa',physics:'Ω'}[t.style];
 return `<button class="card" data-a="topic" data-id="${esc(t.id)}">
 <span class="subject-mark ${t.style}" aria-hidden="true">${glyph}</span>
 <span class="topic-name"><span class="subject">${esc(t.subject)}</span><strong>${esc(t.title)}</strong></span>
 <span class="meta">${t.questions.length} câu hỏi${t.level?' · '+esc(t.level):''}</span>
 ${badge(latest(t.id))}<span class="row-arrow">${ic('arrow')}</span></button>`
}
function home(){
 const topics=available(),feature=topics.find(t=>latest(t.id)&&!latest(t.id).done)||topics.find(t=>!latest(t.id))||topics[0];
 const date=new Intl.DateTimeFormat('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date());
 const stat=(icon,n,label)=>`<div class="stat"><div class="statname">${ic(icon)}${label}</div><strong>${String(n).padStart(2,'0')}</strong></div>`;
 let poster='';
 if(feature){
  const attempt=latest(feature.id),ongoing=attempt&&!attempt.done;
  poster=`<section class="feature">
   <div class="featureline"><span><i class="signal" aria-hidden="true"></i>${ongoing?'Tiếp tục ôn tập':'Chuyên đề gợi ý'}</span><span>${esc([feature.subject,feature.level].filter(Boolean).join(' / '))}</span></div>
   <div class="featurebody"><div class="featuretext"><h2>${esc(feature.title)}</h2><p>${esc(feature.description||'Luyện tập bộ câu hỏi của chuyên đề này.')}</p>
   <button class="btn ink" data-a="start" data-id="${esc(feature.id)}">${ongoing?'Tiếp tục làm bài':attempt?'Luyện lại':'Bắt đầu ôn tập'} ${ic('arrow')}</button></div>
   <div class="art"><svg aria-hidden="true" data-art="wire" viewBox="0 0 320 224"></svg></div></div></section>`;
 }
 return head('Tổng quan ôn tập','<span class="date">'+ic('calendar')+esc(date)+'</span>')+poster+
 '<div class="statgrid">'+stat('layers',topics.length,'Chuyên đề')+stat('clock',topics.filter(t=>latest(t.id)&&!latest(t.id).done).length,'Đang làm')+stat('award',topics.filter(t=>latest(t.id)?.done).length,'Đã hoàn thành')+'</div>'+
 section('Chuyên đề của tôi','<button class="linkbtn" data-a="nav" data-id="topics">Xem tất cả '+ic('arrow')+'</button>')+
 (topics.length?'<div class="cards">'+topics.slice(0,3).map(card).join('')+'</div>':empty('Chưa có chuyên đề','Gia sư có thể giao bài trong mục Hồ sơ học.'))
}
function topicsPage(){
 const topics=available(),filtered=topics.filter(t=>filter==='Tất cả'||(filter==='Chưa làm'?!latest(t.id):filter==='Đang làm'?latest(t.id)&&!latest(t.id).done:latest(t.id)?.done));
 return head(labels.topics)+'<div class="filters">'+['Tất cả','Chưa làm','Đang làm','Hoàn thành'].map(f=>'<button class="tab '+(f===filter?'on':'')+'" data-a="filter" data-id="'+f+'">'+f+'</button>').join('')+'</div>'+(filtered.length?'<div class="cards">'+filtered.map(card).join('')+'</div>':empty('Chưa có chuyên đề trong mục này','Chọn trạng thái khác để xem thêm.'))
}
function errorPage(){
 const rows=available().map(t=>({t,wrong:mistakes(t),a:latest(t.id,'review')})).filter(x=>x.wrong.length||x.a&&!x.a.done);
 return head(labels.errors)+(rows.length?'<div class="listbox">'+rows.map(({t,wrong,a})=>'<div class="listitem"><div><strong>'+esc(t.title)+'</strong><p class="hint">'+wrong.length+' câu cần ôn</p></div>'+button(a&&!a.done?'Tiếp tục ôn':'Ôn câu sai','review','book','',t.id)+'</div>').join('')+'</div>':empty('Sổ lỗi sai đang trống','Khi bạn trả lời sai, câu hỏi sẽ xuất hiện ở đây để luyện lại.','errors'))
}
function bank(){
 return head(labels.bank,button('Thêm chuyên đề','edit','plus','primary'))+(state.topics.length?'<div class="listbox">'+state.topics.map(t=>'<div class="listitem"><div><strong>'+esc(t.title)+'</strong><div class="hint">'+esc(t.subject)+' · '+t.questions.length+' câu · '+(t.published?'Đang hiển thị':'Bản nháp')+'</div></div><div class="actions">'+button('Sửa','edit','edit','',t.id)+button('Xóa','del','trash','danger',t.id)+'</div></div>').join('')+'</div>':empty('Kho chuyên đề đang trống','Thêm chuyên đề để bắt đầu.'))
}
function profilesPage(){
 return head(labels.profiles,button('Thêm hồ sơ','person','plus','primary'))+'<div class="listbox">'+state.profiles.map(p=>'<div class="listitem"><div><strong>'+esc(p.name)+'</strong><p class="hint">'+(p.id==='self'?'Tất cả chuyên đề đang hiển thị':p.assigned.length+' chuyên đề được giao')+'</p></div>'+button(p.id==='self'?'Đổi tên':'Sửa và giao bài','person','edit','',p.id)+'</div>').join('')+'</div>'
}
function statsPage(){
 const stats=new Map();
 for(const a of state.attempts.filter(a=>a.kind==='full'))a.answers.forEach((v,i)=>{const q=a.questions[i],key=a.tid+keyQ(q),row=stats.get(key)||{title:a.title,text:q.text,n:0,bad:0};row.n++;if(v!==q.answer)row.bad++;stats.set(key,row)});
 const ranked=[...stats.values()].filter(r=>r.bad).sort((a,b)=>b.bad/b.n-a.bad/a.n||b.n-a.n);
 return head(labels.stats)+section('Tiến độ theo chuyên đề')+'<div class="tablewrap"><table><thead><tr><th>Hồ sơ</th>'+state.topics.map(t=>'<th>'+esc(t.title)+'</th>').join('')+'</tr></thead><tbody>'+state.profiles.map(p=>'<tr><th>'+esc(p.name)+'</th>'+state.topics.map(t=>{const a=state.attempts.filter(a=>a.tid===t.id&&a.pid===p.id&&a.kind==='full').at(-1);return '<td>'+(a?badge(a):!t.published?'Đã ẩn':p.id!=='self'&&!p.assigned.includes(t.id)?'Chưa giao':badge(null))+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>'+section('Câu có tỷ lệ sai cao')+(ranked.length?'<div class="tablewrap"><table><thead><tr><th>Câu hỏi</th><th>Chuyên đề</th><th>Lượt sai / trả lời</th><th>Tỷ lệ sai</th></tr></thead><tbody>'+ranked.map(r=>'<tr><td>'+esc(r.text)+'</td><td>'+esc(r.title)+'</td><td>'+r.bad+' / '+r.n+'</td><td>'+Math.round(100*r.bad/r.n)+'%</td></tr>').join('')+'</tbody></table></div>':empty('Chưa ghi nhận câu trả lời sai','Thống kê được tính từ các lượt làm bài chính thức.','chart'))
}
function settings(){
 return head(labels.settings)+cloudSettings()+'<div style="margin-top:16px" class="panel"><h2>Sao lưu trên thiết bị</h2><p class="hint" style="margin:10px 0 16px">Chuyên đề, hồ sơ và lịch sử làm bài được lưu trong trình duyệt này. Xuất bản sao JSON để giữ dữ liệu khi đổi trình duyệt hoặc thiết bị.</p><div class="actions">'+button('Xuất bản sao','backup','download')+button('Khôi phục từ tệp','restore','upload')+'</div></div>'+section('Ứng dụng ngoại tuyến')+'<div class="panel"><p class="hint" style="margin-bottom:12px">Tải ứng dụng về máy, mở bằng trình duyệt và dùng lại cùng một tệp cho các buổi học sau. Bạn có thể khôi phục bản sao để mang theo tiến độ.</p><a class="btn" href="'+esc(location.pathname.endsWith('/')?location.pathname+'index.html':location.pathname)+'" download="mastery.html">'+ic('download')+' Tải ứng dụng HTML</a></div>'
}
function profileInitials(){return profile().name.trim().split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase()}
function render(){
 if(classRoute()){portalPage();return}
 portal=null;
 if(!unlocked)forgetOwner();
 if(!state)return;
 if(!state.profiles.some(p=>p.id===pid))pid='self';
 const r=route(),locked=tutorPages.includes(r.name)&&!unlocked;
 const nav=(id,icon)=>'<button class="nav '+(r.name===id?'active':'')+'" data-a="nav" data-id="'+id+'" '+(r.name===id?'aria-current="page"':'')+'>'+ic(icon)+labels[id]+'</button>';
 const pages={database:databasePage,home,topics:topicsPage,errors:errorPage,bank,stats:statsPage,profiles:profilesPage,settings,quiz:()=>quizPage(r.id)};
 const body=locked?head(labels[r.name])+gatePanel():pages[r.name]();
 $('#app').innerHTML='<div class="frame"><button id="scrim" aria-label="Đóng menu" data-a="menu"></button><aside>'+modeHeader(false,'data-a="nav" data-id="home"')+'<div class="navgroup">KHÔNG GIAN HỌC</div>'+nav('home','home')+nav('topics','book')+nav('errors','errors')+'<div class="navgroup">GIA SƯ</div>'+nav('bank','layers')+nav('profiles','users')+nav('database','layers')+nav('stats','chart')+'<div class="bottom">'+(unlocked?'<button class="nav" data-a="lock">'+ic('lock')+'Khóa khu vực gia sư</button>':'')+nav('settings','settings')+'<button class="profile" data-a="switch"><span class="avatar">'+esc(profileInitials())+'</span><span><strong>'+esc(profile().name)+'</strong><small>Hồ sơ hiện tại</small></span><span class="tail">'+ic('chevs')+'</span></button></div></aside><div class="content"><header class="topbar"><div class="crumb"><button class="iconbtn mobilenav" aria-label="Mở menu" data-a="menu">'+ic('menu')+'</button>'+ic('book')+'<span class="crumbspace">Không gian học</span><span class="mobile-brand">Mastery</span><span>/</span><b>'+labels[r.name]+'</b></div><span class="device"><i class="dot"></i>Lưu trên thiết bị</span></header><main id="main" tabindex="-1">'+body+'</main></div></div>';
 document.title=labels[r.name]+' · Mastery';paint()
}
function modeHeader(online, brandAction=''){
 const logo=masteryMark+'Mastery';
 const brand=brandAction?'<button class="brand" '+brandAction+'>'+logo+'</button>':'<div class="brand">'+logo+'</div>';
 const choices=['Online','Offline'].map((label,i)=>{
  const selected=online===(i===0);
  return '<button type="button" data-mode="'+label.toLowerCase()+'" aria-pressed="'+selected+'">'+label+'</button>'
 }).join('');
 return '<div class="mode-brand">'+brand+'<button class="guide-info" data-a="guide" aria-label="Hướng dẫn sử dụng Mastery" title="Hướng dẫn sử dụng"><span aria-hidden="true">i</span></button></div><div class="mode-picker" role="group" aria-label="Chế độ học">'+choices+'</div><button class="appearance-link" data-a="appearance"><i aria-hidden="true"></i>Giao diện</button>'
}
const appearanceKey='mastery-appearance';
let appearance={theme:'light',accent:'#ff681f'};
try{
 const saved=JSON.parse(localStorage.getItem(appearanceKey)||'{}');
 if(saved.theme==='dark')appearance.theme='dark';
 if(/^#[0-9a-f]{6}$/i.test(saved.accent))appearance.accent=saved.accent
}catch{}
function applyAppearance(){
 const root=document.documentElement;
 root.dataset.theme=appearance.theme;
 root.style.setProperty('--accent',appearance.accent);
 const linear=appearance.accent.slice(1).match(/../g).map(hex=>{
  const n=parseInt(hex,16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4
 });
 const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
 root.style.setProperty('--on-accent',luminance>.179?'#000':'#fff');
 document.querySelector('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--paper').trim()
}
applyAppearance();
function appearanceDialog(){
 dialog('Giao diện',`<label class="field">Chế độ hiển thị<select id="themeChoice"><option value="light">Sáng</option><option value="dark">Tối</option></select></label>
  <label class="field">Màu nhấn<input id="accentChoice" type="color" value="${appearance.accent}"></label>
  <div class="actions"><button class="btn" id="defaultAccent">Dùng màu cam Mastery</button></div>`);
 const theme=$('#themeChoice'),accent=$('#accentChoice');
 theme.value=appearance.theme;
 function save(){
  appearance={theme:theme.value,accent:accent.value};applyAppearance();
  try{localStorage.setItem(appearanceKey,JSON.stringify(appearance))}catch{}
 }
 theme.onchange=save;accent.oninput=save;
 $('#defaultAccent').onclick=()=>{accent.value='#ff681f';save()}
}
function showGuide(){
 const role=classRoute()?portal?.dashboard?.role:null;
 const tutorials=[
  ['student','Học sinh',[
   'Chọn <b>Online → Học sinh</b>. Nếu đây là lần đầu, bấm <b>Tạo tài khoản</b>, đăng ký rồi đăng nhập.',
   'Cho gia sư biết tên đăng nhập của em để gia sư thêm em vào lớp. Mở <b>Bài được giao</b> để xem các bài cần làm.',
   'Chọn <b>Làm bài</b> và trả lời từng câu. Mastery lưu từng đáp án. Nếu dừng giữa chừng, mở lại bài và chọn <b>Tiếp tục</b>.',
   'Xem điểm trong <b>Tiến độ</b>. Mở <b>Sổ lỗi sai</b> trên cùng trình duyệt để ôn lại. Khi muốn tự ôn riêng trên thiết bị, chọn <b>Offline</b>.'
  ]],
  ['tutor','Gia sư',[
   'Chọn <b>Online → Gia sư</b>, đăng nhập hoặc tạo tài khoản. Vào <b>Quản lý lớp</b>, nhập tên lớp rồi chọn <b>Tạo lớp</b>.',
   'Mở <b>Học sinh và phụ huynh</b>, chọn lớp và chọn tài khoản học sinh rồi bấm <b>Thêm học sinh</b>. Để liên kết gia đình, chọn học sinh trong lớp, chọn tài khoản phụ huynh rồi bấm <b>Liên kết phụ huynh</b>. Nếu tài khoản vừa đăng ký chưa xuất hiện, bấm <b>Làm mới danh sách tài khoản</b>.',
   'Vào <b>Kho đề và giao bài</b>. Tải tệp TXT, Markdown hoặc JSON, hoặc dán câu hỏi theo <b>Xem mẫu đề</b>. Điền tên đề, môn học rồi bấm <b>Lưu đề</b>.',
   'Chọn đề, chọn cả lớp hoặc một học sinh rồi bấm <b>Giao bài</b>. Mở <b>Theo dõi kết quả</b> để xem tiến độ và điểm từng em. Bấm <b>Làm mới</b> để cập nhật.'
  ]],
  ['parent','Phụ huynh',[
   'Chọn <b>Online → Phụ huynh</b>. Nếu chưa có tài khoản, bấm <b>Tạo tài khoản</b>, đăng ký rồi đăng nhập.',
   'Cho gia sư biết tên đăng nhập của phụ huynh và của con để gia sư liên kết hai tài khoản trong lớp. Nếu theo dõi nhiều con, cho gia sư biết tài khoản của từng em.',
   'Sau khi đăng nhập, xem <b>Tiến độ của con</b>. Tìm tên con và lớp để biết bài nào chưa làm, đang làm hoặc đã hoàn thành. Điểm hiển thị theo thang 10.',
   'Nếu vừa được liên kết hoặc con vừa làm bài xong, bấm <b>Làm mới</b> để xem kết quả mới nhất.'
  ]]
 ];
 dialog('Hướng dẫn sử dụng Mastery','<div class="role-guides">'+tutorials.map(([id,label,steps])=>
  `<details name="mastery-tutorial" ${id===role?'open':''}><summary>${label}</summary><ol>${steps.map(step=>'<li>'+step+'</li>').join('')}</ol></details>`
 ).join('')+'</div>')
}
function gatePanel(){return '<div class="panel empty">'+ic('lock')+'<h3>Khu vực gia sư</h3><p>'+(!state.pin?'Đặt mã PIN để quản lý chuyên đề, giao bài và theo dõi tiến độ.':'Nhập mã PIN để vào khu vực quản lý.')+'</p><div style="margin-top:15px">'+button(state.pin?'Mở khóa':'Tạo mã PIN','unlock','lock','primary')+'</div></div>'}
function dialog(title,html){$('#dialogBody').innerHTML='<div class="dialoghead"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="iconbtn" data-a="close" aria-label="Đóng">'+ic('close')+'</button></div>'+html;dia.setAttribute('aria-labelledby','dialogTitle');if(!dia.open)dia.showModal()}
const close=()=>{if(dia.open)dia.close()};
const errorMsg=e=>{const field=$('#formError');if(field)field.textContent=e.message||e;else toast(e.message||e)};
const errBox='<div id="formError" class="err" role="alert"></div>';
function gate(callback){
 if(unlocked){callback();return}
 const setting=!state.pin;
 dialog(setting?'Tạo mã PIN gia sư':'Mở khóa khu vực gia sư','<form id="pinForm"><p class="hint">Mã PIN bảo vệ thao tác quản lý trên trình duyệt này. Dữ liệu trên thiết bị không được mã hóa.</p><label class="field">Mã PIN (4–8 chữ số)<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" required autofocus></label>'+(setting?'<label class="field">Nhập lại mã PIN<input name="again" type="password" inputmode="numeric" required></label>':'')+errBox+'<div class="dialogend"><button class="btn primary">'+(setting?'Tạo mã PIN':'Mở khóa')+'</button></div></form>');
 $('#pinForm').onsubmit=async e=>{e.preventDefault();const f=e.target.elements;try{
 const existing=state.pin,salt=existing?.salt||uid(),hash=await pinHash(f.pin.value,salt);
 if(setting){if(existing)throw Error('Mã PIN đã được thiết lập ở thẻ khác.');if(f.pin.value!==f.again.value)throw Error('Hai mã PIN chưa khớp.');if(!await change(s=>{if(s.pin)throw Error('Mã PIN đã được thiết lập.');s.pin={salt,hash}}))return}
 else if(state.pin?.hash!==hash||state.pin?.salt!==salt)throw Error('Mã PIN chưa đúng.');
 unlocked=true;close();render();callback()
 }catch(ex){errorMsg(ex)}}
}
function showTopic(t){
 const a=latest(t.id),err=mistakes(t).length,history=attempts(t.id).filter(a=>a.done).slice().reverse();
 dialog(t.title,'<div class="meta">'+esc(t.subject)+' · '+t.questions.length+' câu hỏi'+(t.level?' · '+esc(t.level):'')+'</div><p style="margin:12px 0;line-height:1.6">'+esc(t.description)+'</p>'+badge(a)+'<div class="actions" style="margin-top:15px">'+button(a?a.done?'Làm lại chuyên đề':'Tiếp tục làm bài':'Bắt đầu ôn tập','start','arrow','primary',t.id)+(err?button('Ôn '+err+' câu sai','review','errors','',t.id):'')+'</div>'+(history.length?'<details><summary>Lịch sử làm bài ('+history.length+')</summary>'+history.map(a=>'<div class="listitem"><div>'+esc(new Date(a.updated).toLocaleString('vi-VN'))+'<div class="hint">'+(a.kind==='full'?'Làm cả chuyên đề':'Ôn câu sai')+'</div></div><strong>'+score(a)+'/10</strong></div>').join('')+'</details>':''))
}
async function start(tid,kind){
 const t=available().find(t=>t.id===tid);if(!t){close();render();toast('Chuyên đề hiện chưa được giao.');return}
 let a=latest(tid,kind);
 if(!a||a.done){const questions=kind==='review'?mistakes(t):t.questions;if(!questions.length){close();render();toast('Bạn đã ôn hết các câu sai.');return}
 const now=Date.now();a={id:uid(),pid,tid,title:t.title,kind,ts:now,updated:now,questions:structuredClone(questions),answers:[],done:false};
 if(!await change(s=>s.attempts.push(a)))return}
 feedback=null;selected=null;quizStep='';close();go('quiz',a.id)
}
function currentAttempt(id){return state.attempts.find(a=>a.id===id&&a.pid===pid&&available().some(t=>t.id===a.tid))}
function quizPage(id){
 const a=currentAttempt(id);
 if(!a)return head('Làm bài')+empty('Lượt làm bài không khả dụng','Mở chuyên đề từ danh sách bài được giao.');
 if(a.done){
 const t=available().find(t=>t.id===a.tid),wrong=mistakes(t).length;
 return head('Kết quả ôn tập')+'<div class="panel quiz"><div class="eyebrow">'+ic('award')+'Đã hoàn thành</div><h2 style="margin:14px 0">'+esc(a.title)+'</h2><div style="font:600 46px var(--mono)">'+score(a)+'<small style="font-size:22px"> / 10</small></div><p class="hint">Đúng '+hits(a)+' trên '+a.questions.length+' câu · '+(a.kind==='full'?'Làm cả chuyên đề':'Ôn câu sai')+'</p><div class="actions" style="margin:18px 0">'+button('Về tổng quan','nav','home','','home')+(wrong?button('Ôn lại '+wrong+' câu sai','review','errors','primary',a.tid):'')+'</div><details><summary>Xem đáp án và lời giải</summary>'+a.questions.map((q,i)=>'<div class="feedback"><b>'+esc((i+1)+'. '+q.text)+'</b><br>Bạn chọn: '+esc(q.options[a.answers[i]])+'<br>Đáp án: '+esc(q.options[q.answer])+'<br>'+esc(q.explanation)+'</div>').join('')+'</details></div>'
 }
 const total=a.questions.length,n=a.answers.length,show=n===total||feedback===a.id+'-'+n;
 const i=show?n-1:n,q=a.questions[i];
 const step=a.id+'-'+n+'-'+show;if(step!==quizStep){selected=null;quizStep=step}
 return head(a.kind==='review'?'Ôn lại câu sai':'Làm bài',button('Lưu và thoát','nav','back','','topics'))+'<section class="quiz panel"><div class="sectionhead" style="margin-top:0"><h2>'+esc(a.title)+'</h2><span class="pill">Câu '+(i+1)+'/'+total+'</span></div><div class="progress"><i style="width:'+(100*n/total)+'%"></i></div><h3 class="question">'+esc(q.text)+'</h3><div class="options">'+q.options.map((o,j)=>'<button class="option '+(show?(j===q.answer?'correct':a.answers[i]===j?'wrong':''):j===selected?'chosen':'')+'" data-a="choose" data-id="'+j+'" aria-pressed="'+((show?a.answers[i]:selected)===j)+'" '+(show?'disabled':'')+'><span class="optletter">'+'ABCD'[j]+'</span>'+esc(o)+'</button>').join('')+'</div>'+(show?'<div class="feedback"><b>'+(a.answers[i]===q.answer?'Chính xác.':'Đáp án đúng là '+ 'ABCD'[q.answer]+'.')+'</b> '+esc(q.explanation)+'</div>':'')+'<div class="dialogend">'+(show?button(n===total?'Xem kết quả':'Câu tiếp theo','next','arrow','primary'): '<button class="btn primary" data-a="answer" '+(selected===null?'disabled':'')+'>Kiểm tra đáp án '+ic('check')+'</button>')+'</div></section>'
}
const example='Câu 1. Giá trị của 2 + 3 là bao nhiêu?\nA. 3\nB. 4\nC. 5\nD. 6\nĐáp án: C\nGiải thích: Cộng 3 vào 2 được 5.';
const field=(label,name,value='',required=true)=>'<label class="field">'+esc(label)+'<input name="'+name+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>';
function editTopic(id){
 const t=state.topics.find(t=>t.id===id),before=JSON.stringify(t);
 dialog(t?'Sửa chuyên đề':'Thêm chuyên đề','<form id="topicForm">'+field('Tên chuyên đề','title',t?.title)+'<div class="twocol">'+field('Môn học','subject',t?.subject)+field('Khối lớp','level',t?.level,false)+'</div><label class="field">Mô tả ngắn<textarea name="description" rows="2">'+esc(t?.description)+'</textarea></label><label class="field">Bộ câu hỏi (JSON hoặc văn bản)<textarea class="mono" name="questions" rows="8" required placeholder="'+esc(example)+'">'+(t?esc(JSON.stringify(t.questions,null,2)):'')+'</textarea></label><label class="field">Nhập nội dung từ tệp<input id="topicFile" type="file" accept=".json,.md,.txt,text/plain,application/json"></label><details><summary>Xem định dạng nhập</summary><p class="hint">Mỗi câu có bốn lựa chọn. Tách các câu bằng một dòng trống. Với JSON, answer dùng số từ 0 đến 3 theo thứ tự A đến D.</p><pre class="mono">'+esc(example)+'</pre><pre class="mono">'+esc(JSON.stringify([samples[0].questions[0]],null,2))+'</pre></details><label class="check"><input name="published" type="checkbox" '+(!t||t.published?'checked':'')+'>Hiện trong danh sách ôn tập</label>'+errBox+'<div class="dialogend">'+button('Hủy','close')+'<button class="btn primary">Lưu chuyên đề</button></div></form>');
 const form=$('#topicForm');$('#topicFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const raw=await f.text();const qs=parseImport(raw);form.elements.questions.value=JSON.stringify(qs,null,2);
 if(raw.trimStart().startsWith('{')){const obj=JSON.parse(raw);for(const name of ['title','subject','description','level'])if(typeof obj[name]==='string')form.elements[name].value=obj[name]}$('#formError').textContent=''}catch(ex){errorMsg(ex)}};
 form.onsubmit=async e=>{e.preventDefault();try{
 const f=form.elements,subject=f.subject.value.trim(),title=f.title.value.trim();if(!title||!subject)throw Error('Nhập tên chuyên đề và môn học.');
 const topic={id:t?.id||uid(),title,subject,level:f.level.value.trim(),description:f.description.value.trim(),published:f.published.checked,questions:parseImport(f.questions.value),style:/anh|english|văn|ngữ/i.test(subject)?'english':/vật|lý|lí|khoa học/i.test(subject)?'physics':'math'};
 if(await change(s=>{if(!unlocked||JSON.stringify(s.topics.find(v=>v.id===id))!==before)throw Error('Chuyên đề đã thay đổi. Hãy mở lại biểu mẫu.');if(t)s.topics[s.topics.findIndex(v=>v.id===id)]=topic;else s.topics.push(topic)})){close();render();toast('Đã lưu chuyên đề.')}
 }catch(ex){errorMsg(ex)}}
}
function personForm(id){
 const p=state.profiles.find(p=>p.id===id),before=JSON.stringify(p);
 dialog(p?'Sửa hồ sơ':'Thêm hồ sơ','<form id="personForm">'+field('Tên hồ sơ','name',p?.name)+(p?.id==='self'?'<p class="hint">Hồ sơ cá nhân có thể học mọi chuyên đề đang hiển thị.</p>':'<h3 style="margin:18px 0 8px">Giao chuyên đề</h3>'+state.topics.map(t=>'<label class="check"><input type="checkbox" name="assignment" value="'+t.id+'" '+(p?.assigned.includes(t.id)?'checked':'')+'>'+esc(t.title)+(t.published?'':' (bản nháp)')+'</label>').join(''))+errBox+'<div class="dialogend">'+button('Hủy','close')+'<button class="btn primary">Lưu hồ sơ</button></div></form>');
 $('#personForm').onsubmit=async e=>{e.preventDefault();const form=e.target,name=form.elements.name.value.trim(),assigned=new FormData(form).getAll('assignment');
 if(!name){errorMsg('Nhập tên hồ sơ.');return}
 if(await change(s=>{if(!unlocked||JSON.stringify(s.profiles.find(p=>p.id===id))!==before||assigned.some(id=>!s.topics.some(t=>t.id===id)))throw Error('Dữ liệu đã thay đổi. Hãy mở lại hồ sơ.');
 if(s.profiles.some(v=>v.id!==id&&v.name.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi')))throw Error('Tên hồ sơ đã được sử dụng.');
 const next={id:p?.id||uid(),name,assigned};if(p)s.profiles[s.profiles.findIndex(v=>v.id===id)]=next;else s.profiles.push(next)})){close();render();toast('Đã lưu hồ sơ và chuyên đề được giao.')}}
}
function confirmAction(title,copy,label,fn){
 dialog(title,'<p style="line-height:1.6">'+esc(copy)+'</p>'+errBox+'<div class="dialogend">'+button('Hủy','close')+'<button class="btn primary" id="confirm">'+esc(label)+'</button></div>');$('#confirm').onclick=fn
}
function backup(){
 const {version,profiles,topics,attempts}=state,url=URL.createObjectURL(new Blob([JSON.stringify({version,profiles,topics,attempts},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='mastery-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function restore(){
 dialog('Khôi phục bản sao','<label class="field">Tệp sao lưu Mastery<input type="file" id="restoreFile" accept=".json,application/json"></label>'+errBox);
 $('#restoreFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 try{const data=checkBackup(JSON.parse(await f.text())),rev=state.rev;confirmAction('Thay thế dữ liệu hiện tại?','Bản sao có '+data.profiles.length+' hồ sơ, '+data.topics.length+' chuyên đề và '+data.attempts.length+' lượt làm bài. Khôi phục sẽ thay toàn bộ dữ liệu học tập hiện tại. Mã PIN của thiết bị vẫn được giữ.','Khôi phục',async()=>{if(await change(s=>{if(!unlocked||s.rev!==rev)throw Error('Dữ liệu vừa thay đổi. Hãy chọn lại bản sao.');Object.assign(s,data)})){close();go('home');toast('Đã khôi phục bản sao.')}})}catch(ex){errorMsg(ex)}}
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-a]');if(!el||el.disabled)return;
 const action=el.dataset.a;
 if(action==='appearance'){appearanceDialog();return}
 if(action==='guide'){showGuide();return}
 if(action==='close'){close();return}
 const id=el.dataset.id,topic=available().find(t=>t.id===id),a=currentAttempt(route().id);
 try{
 if(action.startsWith('cloud-')){await cloudAction(action,id);return}
 switch(action){
 case 'menu':document.body.classList.toggle('menuopen');break;
 case 'nav':close();filter='Tất cả';go(id);break;
 case 'filter':filter=id;render();break;
 case 'topic':if(topic)showTopic(topic);break;
 case 'start':case 'review':await start(id,action==='review'?'review':'full');break;
 case 'choose':if(a&&!a.done){selected=Number(id);render();document.querySelector('.option.chosen')?.focus()}break;
 case 'answer':{
 if(!a||a.done||selected===null||a.answers.length>=a.questions.length||feedback===a.id+'-'+a.answers.length)return;
 const answer=selected,expected=a.answers.length;
 if(await change(s=>{const item=s.attempts.find(v=>v.id===a.id);if(item.answers.length!==expected)throw Error('Câu này đã được trả lời.');item.answers.push(answer);item.updated=Math.max(Date.now(),item.ts)})){feedback=a.id+'-'+(expected+1);render()}break}
 case 'next':if(!a||a.done)return;if(a.answers.length===a.questions.length){if(!await change(s=>{const item=s.attempts.find(v=>v.id===a.id);item.done=true;item.updated=Math.max(Date.now(),item.ts)}))return}feedback=null;selected=null;render();break;
 case 'unlock':gate(()=>{});break;
 case 'lock':unlocked=false;close();render();toast('Đã khóa khu vực gia sư.');break;
 case 'edit':gate(()=>editTopic(id));break;
 case 'person':gate(()=>personForm(id));break;
 case 'del':gate(()=>{const t=state.topics.find(v=>v.id===id);if(!t)return;const before=JSON.stringify(t);confirmAction('Xóa chuyên đề?', '“'+t.title+'” sẽ bị gỡ khỏi kho đề và danh sách được giao. Lịch sử đã làm vẫn được lưu trong bản sao và thống kê câu sai.','Xóa chuyên đề',async()=>{if(await change(s=>{if(!unlocked||JSON.stringify(s.topics.find(t=>t.id===id))!==before)throw Error('Chuyên đề đã thay đổi. Hãy mở lại.');s.topics=s.topics.filter(t=>t.id!==id);s.profiles.forEach(p=>p.assigned=p.assigned.filter(v=>v!==id))})){close();render();toast('Đã xóa chuyên đề.')}})});break;
 case 'switch':dialog('Chọn hồ sơ học','<div class="listbox">'+state.profiles.map(p=>'<div class="listitem"><strong>'+esc(p.name)+'</strong>'+button(p.id===pid?'Đang dùng':'Chọn','use','',p.id===pid?'primary':'',p.id)+'</div>').join('')+'</div>');break;
 case 'use':if(state.profiles.some(p=>p.id===id)){pid=id;try{sessionStorage.setItem('nephoc-profile',pid)}catch{}unlocked=false;close();go('home')}break;
 case 'backup':gate(backup);break;
 case 'restore':gate(restore);break
 }
 }catch(ex){errorMsg(ex)}
});
window.addEventListener('hashchange',()=>{close();if(classRoute()){unlocked=false;forgetOwner()}render();window.scrollTo(0,0)});
openStore().then(()=>{render();if(channel)channel.onmessage=()=>refresh().catch(e=>toast(e.message));document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh().catch(e=>toast(e.message))})}).catch(()=>{if(classRoute()){portalPage();return}$('#app').innerHTML='<main><h1>Không thể mở kho dữ liệu</h1><p>Hãy cho phép trình duyệt lưu dữ liệu trên thiết bị rồi tải lại ứng dụng.</p></main>'});
