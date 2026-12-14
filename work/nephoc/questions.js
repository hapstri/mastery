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
