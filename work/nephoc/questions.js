const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string'&&v.trim().length>0;
const idOk=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(v);
function checkQuestions(items){
 if(!Array.isArray(items)||!items.length)throw Error('Cần ít nhất một câu hỏi.');
 return items.map((v,i)=>{
  const prefix='Câu '+(i+1)+' · ';
  if(!isObj(v)||!str(v.text))throw Error(prefix+'Thiếu nội dung câu hỏi (text).');
  if(!Array.isArray(v.options)||v.options.length!==4||!v.options.every(str))throw Error(prefix+'Cần đủ 4 lựa chọn có nội dung (options).');
  if(!Number.isInteger(v.answer)||v.answer<0||v.answer>3)throw Error(prefix+'Đáp án (answer) cần là số nguyên từ 0 đến 3 tương ứng A đến D.');
  if(typeof v.explanation!=='string')throw Error(prefix+'Lời giải (explanation) cần là văn bản.');
  return {text:v.text.trim(),options:v.options.map(x=>x.trim()),answer:v.answer,explanation:v.explanation.trim()}
 })
}
function parseImport(raw){
 const s=raw.trim();if(!s)throw Error('Hãy nhập nội dung câu hỏi.');
 if(/^[\[{]/.test(s)){const obj=JSON.parse(s);const items=Array.isArray(obj)?obj:obj.questions;
  return checkQuestions(Array.isArray(items)?items.map(q=>{
   if(!isObj(q))return q;
   let answer=q.answer;
   if(typeof answer==='string'&&/^[a-d]$/i.test(answer.trim()))answer='ABCD'.indexOf(answer.trim().toUpperCase());
   return {...q,answer,explanation:q.explanation??q.note??''}
  }):items)}
 const blocks=s.replace(/\r/g,'').split(/\n\s*\n|\n(?=(?:#{1,6}\s*)?Câu\s+\d+[.:)])/i).map(b=>b.trim()).filter(Boolean);
 return checkQuestions(blocks.map((b,i)=>{
  const lines=b.split('\n').map(l=>l.trim().replace(/^[-*]\s+/,'').replace(/\*\*/g,''));
  const options=lines.slice(1,5).map((l,j)=>{const m=l.match(/^([A-D])[.)]\s*(.+)$/i);if(!m||m[1].toUpperCase()!=='ABCD'[j])throw Error('Câu '+(i+1)+' cần đủ lựa chọn A, B, C, D theo thứ tự.');return m[2]});
  const m=lines[5]?.match(/^(?:Đáp án|Answer)\s*:\s*([A-D])\s*$/i);
  if(!m)throw Error('Câu '+(i+1)+' cần dòng “Đáp án: A/B/C/D”.');
  return {text:lines[0].replace(/^#{1,6}\s*/,'').replace(/^Câu\s+\d+[.:)]\s*/i,''),options,answer:'ABCD'.indexOf(m[1].toUpperCase()),explanation:lines.slice(6).join(' ').replace(/^(Giải thích|Lời giải)\s*:\s*/i,'')}
 }))
}
