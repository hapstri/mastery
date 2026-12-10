const fresh=()=>({version:1,rev:0,pin:null,topics:structuredClone(samples),profiles:[{id:'self',name:'Cá nhân',assigned:[]}],attempts:[]});
const request = r=>new Promise((yes,no)=>{r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)});
let db,state;
async function openStore(){
 const opening=indexedDB.open('nep-hoc',1);
 opening.onupgradeneeded=()=>opening.result.createObjectStore('data');
 db=await request(opening);
 const tx=db.transaction('data','readwrite'), store=tx.objectStore('data');
 state=await request(store.get('workspace'));
 if(!state){ state=fresh(); await request(store.put(state,'workspace')); }
}
let channel;
try{channel=new BroadcastChannel('nep-hoc-sync')}catch{}
async function refresh(){
 const next=await request(db.transaction('data').objectStore('data').get('workspace'));
 if(next && next.rev!==state.rev){if(JSON.stringify(next.pin)!==JSON.stringify(state.pin))unlocked=false;state=next;render()}
}
let busy=false;
async function change(update){
 if(busy)return false;
 busy=true;
 try{
  const next=structuredClone(state);
  update(next);
  const tx=db.transaction('data','readwrite'),store=tx.objectStore('data');
  const committed=new Promise((yes,no)=>{tx.oncomplete=yes;tx.onabort=tx.onerror=()=>no(tx.error||new Error('Lưu thất bại'))});
  const saved=await request(store.get('workspace'));
  if(saved.rev!==state.rev){await committed;if(JSON.stringify(saved.pin)!==JSON.stringify(state.pin))unlocked=false;state=saved;render();toast('Dữ liệu vừa đổi ở thẻ khác. Vui lòng kiểm tra và thử lại.');return false}
  next.rev=saved.rev+1;store.put(next,'workspace');await committed;state=next;channel?.postMessage(next.rev);return true;
 }catch(e){toast(e.message||'Không thể lưu dữ liệu trên trình duyệt.');return false}finally{busy=false}
}
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string'&&v.trim().length>0;
const idOk=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(v);
function checkQuestions(items){
 if(!Array.isArray(items)||!items.length)throw Error('Cần ít nhất một câu hỏi.');
 return items.map((v,i)=>{
  if(!isObj(v)||!str(v.text)||!Array.isArray(v.options)||v.options.length!==4||!v.options.every(str)||!Number.isInteger(v.answer)||v.answer<0||v.answer>3||typeof v.explanation!=='string')throw Error('Kiểm tra câu '+(i+1)+': cần nội dung, 4 lựa chọn, đáp án từ 0 đến 3 và trường explanation.');
  return {text:v.text.trim(),options:v.options.map(x=>x.trim()),answer:v.answer,explanation:v.explanation.trim()}
 })
}
function checkBackup(x){
 const validList=arr=>Array.isArray(arr)&&arr.every(v=>isObj(v)&&idOk(v.id))&&new Set(arr.map(v=>v.id)).size===arr.length;
 if(!isObj(x)||x.version!==1||!validList(x.topics)||!validList(x.profiles)||!validList(x.attempts)||!x.profiles.some(v=>v.id==='self'))throw Error('Tệp sao lưu không đúng định dạng Mastery.');
 for(const t of x.topics){if(!str(t.title)||!str(t.subject)||typeof t.published!=='boolean'||typeof t.level!=='string'||typeof t.description!=='string'||!['math','english','physics'].includes(t.style))throw Error('Thông tin chuyên đề không hợp lệ.');checkQuestions(t.questions)}
 for(const p of x.profiles)if(!str(p.name)||!Array.isArray(p.assigned)||!p.assigned.every(id=>x.topics.some(t=>t.id===id)))throw Error('Hồ sơ học không hợp lệ.');
 for(const a of x.attempts){
  checkQuestions(a.questions);
  if(!x.profiles.some(p=>p.id===a.pid)||!idOk(a.tid)||!str(a.title)||!['full','review'].includes(a.kind)||!Array.isArray(a.answers)||a.answers.length>a.questions.length||!a.answers.every(n=>Number.isInteger(n)&&n>=0&&n<4)||!Number.isSafeInteger(a.ts)||a.ts<0||!Number.isSafeInteger(a.updated)||a.updated<a.ts||typeof a.done!=='boolean'||(a.done&&a.answers.length!==a.questions.length))throw Error('Lượt làm bài không hợp lệ.')
 }
 return {topics:x.topics,profiles:x.profiles,attempts:x.attempts}
}
function parseImport(raw){
 const s=raw.trim();if(!s)throw Error('Hãy nhập nội dung câu hỏi.');
 if(/^[\[{]/.test(s)){const obj=JSON.parse(s);return checkQuestions(Array.isArray(obj)?obj:obj.questions)}
 const blocks=s.replace(/\r/g,'').split(/\n\s*\n|\n(?=(?:#{1,6}\s*)?Câu\s+\d+[.:)])/i).map(b=>b.trim()).filter(Boolean);
 return checkQuestions(blocks.map((b,i)=>{
  const lines=b.split('\n').map(l=>l.trim().replace(/^[-*]\s+/,'').replace(/\*\*/g,''));
  const options=lines.slice(1,5).map((l,j)=>{const m=l.match(/^([A-D])[.)]\s*(.+)$/i);if(!m||m[1].toUpperCase()!=='ABCD'[j])throw Error('Câu '+(i+1)+' cần đủ lựa chọn A, B, C, D theo thứ tự.');return m[2]});
  const m=lines[5]?.match(/^(?:Đáp án|Answer)\s*:\s*([A-D])\s*$/i);
  if(!m)throw Error('Câu '+(i+1)+' cần dòng “Đáp án: A/B/C/D”.');
  return {text:lines[0].replace(/^#{1,6}\s*/,'').replace(/^Câu\s+\d+[.:)]\s*/i,''),options,answer:'ABCD'.indexOf(m[1].toUpperCase()),explanation:lines.slice(6).join(' ').replace(/^(Giải thích|Lời giải)\s*:\s*/i,'')}
 }))
}
async function pinHash(pin,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
 const bytes=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:120000,hash:'SHA-256'},key,256);
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}
