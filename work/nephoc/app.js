const paths={help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 5 2.24Q12 12.5 12 14 M12 17v.1',book:'M3 4c3-1 6-.5 9 2 3-2.5 6-3 9-2v14c-3-1-6-.5-9 2-3-2.5-6-3-9-2z M12 6v14',home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',layers:'m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',errors:'M6 3h12v18l-6-4-6 4z M12 7v4 M12 13v.1',edit:'M4 4h9 M4 4v16h16v-9 M9 15l1-4 9-9 3 3-9 9z',users:'M3 20v-1a6 6 0 0 1 12 0v1 M14 4a4 4 0 0 1 0 8 M17 14a6 6 0 0 1 4 6 M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0',chart:'M3 3v18h18 M7 16v-5 M12 16V7 M17 16v-7',settings:'M3 6h8 M15 6h6 M3 12h2 M9 12h12 M3 18h11 M18 18h3 M11 3v6 M5 9v6 M14 15v6',down:'m6 9 6 6 6-6',right:'m9 5 7 7-7 7',arrow:'M4 12h16 M14 6l6 6-6 6',chevs:'m8 9 4-4 4 4 M8 15l4 4 4-4',calendar:'M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18',flag:'M5 21V3c5-3 8 3 14 0v10c-6 3-9-3-14 0',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',check:'m4 12 5 5L20 6',award:'M17 9a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M8 13l-2 8 6-3 6 3-2-8',file:'M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7',plus:'M12 4v16 M4 12h16',close:'m5 5 14 14 M19 5 5 19',trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',menu:'M3 5h18 M3 12h18 M3 19h18',leaf:'M20 3Q4 2 5 14q2 6 8 4 7-2 7-15z M4 21 15 9',list:'M8 6h13 M8 12h13 M8 18h13 M3 6h.1 M3 12h.1 M3 18h.1',back:'M20 12H4 M10 6l-6 6 6 6',unlock:'M6 10h13v11H6z M9 10V6a4 4 0 0 1 8 0',upload:'M12 16V4 M7 9l5-5 5 5 M4 17v4h16v-4'};
const ic=n=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const masteryMark=`<img class="mastery-mark" src="${document.querySelector('link[rel="icon"]').href}" alt="">`;
const $=s=>document.querySelector(s);
const dia=$('#dialog'),uid=()=>crypto.randomUUID();
let toastTimer;
function toast(s){$('#notice').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#notice').textContent='',4500)}
const head=(s,extra='')=>'<div class="heading"><h1>'+esc(s)+'</h1>'+extra+'</div>';
function appHeader(brandAction=''){
 const logo=masteryMark+'Mastery';
 const brand=brandAction?'<button class="brand" '+brandAction+'>'+logo+'</button>':'<div class="brand">'+logo+'</div>';
 return `<div class="mode-brand">${brand}</div>
  <button class="guide-info" data-a="guide" aria-label="Hướng dẫn sử dụng Mastery">${ic('help')}<span>Hướng dẫn</span></button>
  <button class="appearance-link" data-a="appearance" aria-label="Giao diện">${ic('settings')}<span>Giao diện</span></button>`
}
const appearanceKey='mastery-appearance';
const defaultAccent='#3046ef';
let appearance={theme:'light',accent:defaultAccent};
try{
 const saved=JSON.parse(localStorage.getItem(appearanceKey)||'{}');
 if(saved.theme==='dark')appearance.theme='dark';
 if(/^#[0-9a-f]{6}$/i.test(saved.accent))appearance.accent=saved.accent
}catch{}
function applyAppearance(){
 const root=document.documentElement;
 root.dataset.theme=appearance.theme;
 root.style.setProperty('--primary',appearance.accent);
 const linear=appearance.accent.slice(1).match(/../g).map(hex=>{
  const n=parseInt(hex,16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4
 });
 const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
 root.style.setProperty('--on-primary',luminance>.179?'#000':'#fff');
 document.querySelector('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--paper').trim()
}
applyAppearance();
function appearanceDialog(){
 dialog('Giao diện',`<label class="field">Chế độ hiển thị<select id="themeChoice"><option value="light">Sáng</option><option value="dark">Tối</option></select></label>
  <label class="field">Màu nhấn<input id="accentChoice" type="color" value="${appearance.accent}"></label>
  <div class="actions"><button class="btn" id="defaultAccent">Dùng màu xanh mặc định</button></div>`);
 const theme=$('#themeChoice'),accent=$('#accentChoice');
 theme.value=appearance.theme;
 function save(){
  appearance={theme:theme.value,accent:accent.value};applyAppearance();
  try{localStorage.setItem(appearanceKey,JSON.stringify(appearance))}catch{}
 }
 theme.onchange=save;accent.oninput=save;
 $('#defaultAccent').onclick=()=>{accent.value=defaultAccent;save()}
}
const jsonHelp='<button type="button" class="linkbtn" data-a="json-guide">Tạo file JSON bằng AI</button>';
function showGuide(){
 const role=portal?.dashboard?.role;
 const tutorials=[
  ['student','Học sinh',[
   'Chọn <b>Học sinh</b>. Nếu đây là lần đầu, bấm <b>Tạo tài khoản</b>, đăng ký rồi đăng nhập.',
   'Cho gia sư biết tên đăng nhập của em để gia sư thêm em vào lớp. Mở <b>Chuyên đề</b> để xem lý thuyết và làm bài kiểm tra hoặc <b>Benchmark</b> để làm bài có giới hạn thời gian.',
   'Chọn <b>Làm bài</b> và trả lời từng câu. Em có thể đổi lựa chọn trước khi bấm <b>Gửi đáp án</b>. Lời giải hiện dưới các lựa chọn. Nếu dừng giữa chừng, mở lại bài và chọn <b>Tiếp tục</b>.',
   'Xem điểm trong <b>Tiến độ</b>. Mở <b>Sổ lỗi sai</b> trên cùng trình duyệt để ôn lại.'
  ]],
  ['tutor','Gia sư',[
   'Chọn <b>Gia sư</b>, đăng nhập hoặc tạo tài khoản. Vào <b>Quản lý lớp</b>, nhập tên lớp rồi chọn <b>Tạo lớp</b>.',
   'Mở <b>Học sinh và phụ huynh</b>, chọn lớp và chọn tài khoản học sinh rồi bấm <b>Thêm học sinh</b>. Để liên kết gia đình, chọn học sinh trong lớp, chọn tài khoản phụ huynh rồi bấm <b>Liên kết phụ huynh</b>. Nếu tài khoản vừa đăng ký chưa xuất hiện, bấm <b>Làm mới danh sách tài khoản</b>.',
   jsonHelp,
   'Vào <b>Chuyên đề</b>, đặt tên rồi thêm lý thuyết, slide Canva hoặc câu hỏi. Môn học và lớp có thể để trống. Bấm <b>Lưu chuyên đề</b>. Bài chưa chọn lớp nằm trong <b>Kho riêng</b>. Khi muốn giao bài, chọn chuyên đề và lớp rồi bấm <b>Chuyển vào lớp</b>.',
   'Chọn đề và người nhận rồi bấm <b>Giao bài</b>. Với bài có giới hạn thời gian, mở <b>Benchmark</b>, tải đề JSON, lưu rồi chọn <b>Giao Benchmark</b> hoặc <b>Tạo link khách</b>. Mở <b>Theo dõi kết quả</b> để xem tiến độ và điểm từng em. Bấm <b>Làm mới</b> để cập nhật.'
  ]],
  ['parent','Phụ huynh',[
   'Chọn <b>Phụ huynh</b>. Nếu chưa có tài khoản, bấm <b>Tạo tài khoản</b>, đăng ký rồi đăng nhập.',
   'Cho gia sư biết tên đăng nhập của phụ huynh và của con để gia sư liên kết hai tài khoản trong lớp. Nếu theo dõi nhiều con, cho gia sư biết tài khoản của từng em.',
   'Sau khi đăng nhập, xem <b>Tiến độ của con</b>. Tìm tên con và lớp để biết bài nào chưa làm, đang làm hoặc đã hoàn thành. Điểm hiển thị theo thang 10.',
   'Nếu vừa được liên kết hoặc con vừa làm bài xong, bấm <b>Làm mới</b> để xem kết quả mới nhất.'
  ]]
 ];
 dialog('Hướng dẫn sử dụng Mastery','<div class="role-guides">'+tutorials.map(([id,label,steps])=>
  `<details name="mastery-tutorial" ${id===role?'open':''}><summary>${label}</summary><ol>${steps.map(step=>'<li>'+step+'</li>').join('')}</ol></details>`
 ).join('')+'</div>')
}
function dialog(title,html){$('#dialogBody').innerHTML='<div class="dialoghead"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="iconbtn" data-a="close" aria-label="Đóng">'+ic('close')+'</button></div>'+html;dia.setAttribute('aria-labelledby','dialogTitle');if(!dia.open)dia.showModal();else $('#dialogBody .iconbtn').focus()}
const close=()=>{if(dia.open)dia.close()};
const field=(label,name,value='')=>`<label class="field">${esc(label)}<input name="${name}" value="${esc(value)}" required></label>`;
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-a]');if(!el||el.disabled)return;
 const action=el.dataset.a;
 if(action==='appearance'){appearanceDialog();return}
 if(action==='json-guide'){showJsonGuide(portal?.classView==='benchmark');return}
 if(action==='guide'){showGuide();return}
 if(action==='close'){close();return}
});

function jsonPrompt(benchmark){
 const question={text:'Nội dung câu hỏi',options:['Lựa chọn A','Lựa chọn B','Lựa chọn C','Lựa chọn D'],answer:0};
 const info={title:'Tên đề',subject:'Môn học'};
 const format=benchmark
  ? {...info,exam_id:'exam_01',duration_seconds:1200,clusters:[{cluster_id:'c1',skill_tag:'Tên kỹ năng',passage:'Đoạn đọc dùng chung',questions:[{q_id:'q1',tier:1,...question,note:'Lời giải'}]}]}
  : {...info,questions:[{...question,explanation:'Lời giải'}]};
 const rules=benchmark
  ? 'Chia câu hỏi thành các cụm theo kỹ năng. Mỗi cụm có ít nhất một câu. Đặt passage là chuỗi rỗng nếu không có đoạn đọc. Dùng mã c1, c2… cho cluster_id và q1, q2… cho q_id, duy nhất trong toàn đề. Dùng tier là số nguyên 1, 2 hoặc 3 theo độ khó tăng dần. Đổi thời lượng sang số giây nguyên dương trong duration_seconds. Viết lời giải trong note.'
  : 'Mỗi câu phải có trường explanation chứa lời giải ngắn gọn.';
 return `Hãy soạn đề ${benchmark?'Benchmark':'kiểm tra chuyên đề'} cho Mastery theo yêu cầu sau.
Môn và lớp: [môn học, lớp]
Chủ đề hoặc tài liệu nguồn: [chủ đề hoặc nội dung đính kèm]
Số câu: [số câu]${benchmark?'\nThời lượng: [số phút] phút':''}
Mỗi câu có 4 lựa chọn khác nhau, đúng duy nhất một đáp án. Dùng số nguyên cho answer theo thứ tự A=0, B=1, C=2, D=3. Tự giải lại từng câu để kiểm tra đáp án và lời giải.
${rules}
Thay nội dung minh họa bằng đề thật. Giữ đúng tên trường và kiểu dữ liệu. Xuất tệp .json UTF-8 tải được. Nếu chỉ trả lời bằng văn bản, chỉ xuất JSON hợp lệ, không kèm Markdown hay lời dẫn.
${JSON.stringify(format,null,2)}`
}
function showJsonGuide(benchmark){
 dialog('Tạo file JSON bằng AI',`<label class="field">Loại đề<select id="promptKind"><option value="quiz">Chuyên đề</option><option value="benchmark">Benchmark</option></select></label>
 <p>1. Sao chép câu lệnh dưới đây và dán vào ChatGPT hoặc công cụ AI bạn dùng. Thay các phần trong ngoặc vuông bằng yêu cầu của bạn. Nếu đã có đề, hãy đính kèm đề gốc.</p>
 <label class="field">Câu lệnh cho AI<textarea id="examPrompt" readonly rows="7"></textarea></label>
 <button class="btn primary" id="copyPrompt">Sao chép câu lệnh</button>
 <p role="status" id="copyStatus"></p>
 <p>2. Tải file AI tạo về máy. Nếu AI trả về văn bản, sao chép từ dấu <b>{</b> đầu tiên đến dấu <b>}</b> cuối cùng. Lưu dưới dạng văn bản UTF-8 với tên <b>de.json</b> hoặc dán thẳng vào ô <b>Câu hỏi</b>.</p>
 <p>3. Trong <b id="targetKind"></b>, chọn lớp rồi chọn <b>Nhập đề từ tệp</b>. Kiểm tra tên đề, môn học, đáp án và lời giải trước khi lưu. Nếu Mastery báo lỗi, gửi thông báo lỗi cùng JSON cho AI để sửa.</p>`);
 const kind=$('#promptKind'),prompt=$('#examPrompt'),status=$('#copyStatus');
 kind.value=benchmark?'benchmark':'quiz';
 function updatePrompt(){
  prompt.value=jsonPrompt(kind.value==='benchmark');
  prompt.scrollTop=0;
  $('#targetKind').textContent=kind.selectedOptions[0].textContent;
  status.textContent=''
 }
 kind.onchange=updatePrompt;
 updatePrompt();
 $('#copyPrompt').onclick=async()=>{
  try{
   await navigator.clipboard.writeText(prompt.value);
   status.textContent='Đã sao chép. Hãy dán vào công cụ AI.'
  }catch{
   prompt.focus();prompt.select();
   status.textContent='Đã chọn câu lệnh. Hãy dùng lệnh Sao chép trên thiết bị.'
  }
 };
 dia.scrollTop=0
}
