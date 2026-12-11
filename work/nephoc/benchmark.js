// The teacher imports clustered JSON. Flatten only the question list used by class assignment.
function parseClassExam(raw){
 const source=raw.trimStart().startsWith('{')?JSON.parse(raw):null;
 if(!source || !('clusters' in source))return {questions:parseImport(raw)};
 const {exam_id,duration_seconds,clusters}=source;
 if(!str(exam_id)||!str(source.title)||!Number.isInteger(duration_seconds)||duration_seconds<1||duration_seconds>999999||!Array.isArray(clusters)||!clusters.length)
  throw Error('Kiểm tra mã đề, tên đề, thời lượng và các cụm.');
 const ids=new Set(),groups=new Set(),questions=[];
 for(const c of clusters){
  if(!c||!idOk(c.cluster_id)||Object.hasOwn(Object.prototype,c.cluster_id)||groups.has(c.cluster_id)||!str(c.skill_tag)||!Array.isArray(c.questions)||!c.questions.length||typeof (c.passage??'')!=='string')
   throw Error('Mỗi cụm cần mã riêng, nhãn kỹ năng và câu hỏi.');
  groups.add(c.cluster_id);
  for(const q of c.questions){
   if(!q||!idOk(q.q_id)||Object.hasOwn(Object.prototype,q.q_id)||ids.has(q.q_id)||![1,2,3].includes(q.tier))throw Error('Kiểm tra mã câu và tier.');
   ids.add(q.q_id);
   const [base]=checkQuestions([{...q,explanation:q.note||''}]);
   questions.push({...base,q_id:q.q_id,tier:q.tier,cluster_id:c.cluster_id,skill_tag:c.skill_tag,passage:c.passage||''});
  }
 }
 return {benchmark:{exam_id,duration_seconds},questions}
}
function benchmarkSource(exam){
 const clusters=new Map();
 for(const q of exam.questions){
  if(!clusters.has(q.cluster_id))clusters.set(q.cluster_id,{cluster_id:q.cluster_id,skill_tag:q.skill_tag,passage:q.passage,questions:[]});
  clusters.get(q.cluster_id).questions.push({q_id:q.q_id,tier:q.tier,text:q.text,options:q.options,answer:q.answer,note:q.explanation})
 }
 return {...exam.benchmark,title:exam.title,clusters:[...clusters.values()]}
}
function benchmarkScore(a){return a.score.toLocaleString('vi-VN')+'/10 · '+a.correct+' câu đúng · '+(a.total-a.correct)+' câu sai'}
function reportButtons(id,at){
 return '<div><small>'+esc(new Date(at).toLocaleString('vi-VN'))+'</small> '+['download-report','copy-report'].map((op,i)=>'<button class="btn" data-online="'+op+'" data-id="'+esc(id)+'">'+['Tải JSON','Copy JSON'][i]+'</button>').join(' ')+'</div>'
}
async function exportBenchmark(report,op){
 const json=JSON.stringify(report,null,2);
 if(op==='copy-report'){await navigator.clipboard.writeText(json);toast('Đã sao chép báo cáo.');return}
 const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='result.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
let bench=null;
const benchKey=id=>'mastery-benchmark:'+id;
function classBenchmarkKey(v){return JSON.stringify(['mastery-active-benchmark',v.c.url,v.session.username])}
function resumeClassBenchmark(v){
 if(v.session.role!=='student')return false;
 const run=JSON.parse(localStorage.getItem(classBenchmarkKey(v))||'null');
 if(!run)return false;
 v.run=run;
 // The cached runner has only the public questions. Reconnect when the sealed attempt is submitted.
 v.dashboard={role:'student',username:v.session.username,profiles:[]};
 openBenchmark(run,v);
 return true
}
function openBenchmark(run,v){
 if(v&&!v.guest)localStorage.setItem(classBenchmarkKey(v),JSON.stringify(run));
 const saved=JSON.parse(localStorage.getItem(benchKey(run.id))||'null');
 bench={run,v,last:Date.now(),visible:!document.hidden,retry:0,d:saved||{index:0,tab:'question',positions:{},responses:{},ms:{},switches:0,sealed:false}};
 saveBenchmark()
}
function saveBenchmark(){localStorage.setItem(benchKey(bench.run.id),JSON.stringify(bench.d))}
function benchmarkMounted(){return bench && document.querySelector('[data-bench-run="'+CSS.escape(bench.run.id)+'"]')}
function accrueBenchmark(now){
 const b=bench, end=Date.parse(b.run.started)+b.run.duration*1000;
 if(!b.d.sealed&&b.visible&&benchmarkMounted()){
  const key=b.run.items[b.d.index].cluster_id;
  b.d.ms[key]=(Object.hasOwn(b.d.ms,key)?b.d.ms[key]:0)+Math.max(0,Math.min(now,end)-b.last)
 }
 b.last=now;b.visible=!!benchmarkMounted()&&!document.hidden
}
function benchmarkPage(run){
 if(run.done)return '<h2>Kết quả Benchmark</h2><p class="stat">'+esc(benchmarkScore(run))+'</p>'+benchBack();
 const b=bench;if(!b||b.run.id!==run.id)return '';
 const d=b.d,q=run.items[d.index],r=Object.hasOwn(d.responses,q.q_id)?d.responses[q.q_id]:{};
 if(d.sealed)return '<section data-bench-run="'+esc(run.id)+'"><h2>Đã chốt bài</h2><p>Đang chờ gửi bài để nhận điểm.</p><button class="btn" data-bench="retry">Gửi lại</button></section>';
 const btn=(action,label)=>'<button type="button" class="btn" data-bench="'+action+'">'+label+'</button>';
 const passage=esc(q.passage||'').replace(/&lt;u&gt;/gi,'<u>').replace(/&lt;\/u&gt;/gi,'</u>');
 const narrow=matchMedia('(max-width:720px)').matches;
 const layout=localStorage.getItem('mastery-reader-layout')||(narrow?'stack':'columns');
 const theme=localStorage.getItem('mastery-reader-theme')||document.documentElement.dataset.theme;
 const columns=layout==='columns',dark=theme==='dark';
 const arrow=(action,label,icon,disabled)=>`<button class="btn bench-arrow" type="button" data-bench="${action}" aria-label="${label}" title="${label}" ${disabled?'disabled':''}>${ic(icon)}</button>`;
 const choices=q.options.map((option,i)=>`<button class="option ${r.choice===i?'chosen':''}" data-bench="choice" data-choice="${i}" aria-pressed="${r.choice===i}">${esc(/^[A-D][.)]\s/.test(option)?option:'ABCD'[i]+'. '+option)}</button>`).join('');
 return `<section data-bench-run="${esc(run.id)}">
  <div class="sectionhead"><h2>${esc(run.title)}</h2><strong id="benchClock">${benchTime(run)}</strong></div>
  <div class="bench-tools">
   <div class="bench-nav">${arrow('prev','Câu trước','back',d.index===0)}
    <select id="benchIndex" aria-label="Chọn câu">${run.items.map((_,i)=>`<option value="${i}" ${i===d.index?'selected':''}>Câu ${i+1} / ${run.total}</option>`).join('')}</select>
    ${arrow('next','Câu sau','arrow',d.index===run.total-1)}</div>
   <div class="bench-settings">
    <label>Bố cục <select id="benchLayout"><option value="stack" ${columns?'':'selected'}>Xếp dọc</option><option value="columns" ${columns?'selected':''}>Hai cột</option></select></label>
    <label>Khung đề <select id="benchTheme"><option value="light" ${dark?'':'selected'}>Sáng</option><option value="dark" ${dark?'selected':''}>Tối</option></select></label>
   </div>
  </div>
  <div class="bench-grid ${columns?'columns':'stack'} ${passage?'has-reading':''} tab-${d.tab}">
   ${passage?`<div class="bench-tabs">${btn('passage','Bài đọc')}${btn('question','Câu hỏi')}</div>`:''}
   <section aria-label="Khung đề" class="bench-viewer ${dark?'dark':''}">
    ${passage?`<article id="benchPassage" lang="en" tabindex="0">${passage}</article>`:''}
    <article id="benchPrompt" lang="en" tabindex="0">${esc(q.text)}</article>
   </section>
   <section class="bench-answers" aria-label="Đáp án"><div class="options">${choices}</div>
    <label><input type="checkbox" id="benchUnsure" ${r.unsure?'checked':''}> Phân vân / Đoán</label>
   </section>
  </div><div class="dialogend">${btn('submit','Nộp bài')}</div></section>`

}
function benchBack(){if(classRoute()&&portal?.guest)return '<p>Đã gửi kết quả cho gia sư.</p><button class="btn" data-guest-reset>Lượt làm mới</button>';return classRoute()?'<button class="btn" data-online="dash">Về bài được giao</button>':'<button class="btn" data-bench="local-list">Về Benchmark</button>'}
function benchTime(run){
 const sec=Math.max(0,Math.ceil((Date.parse(run.started)+run.duration*1000-Date.now())/1000));
 return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
}
function restoreBenchmarkScroll(){
 if(!benchmarkMounted()||bench.run.done)return;
 const question=bench.run.items[bench.d.index];
 for(const [selector,key] of [['#benchPassage',question.cluster_id],['#benchPrompt','prompt:'+question.q_id]]){
  const panel=$(selector);
  if(!panel)continue;
  panel.scrollTop=bench.d.positions[key]||0;
  panel.onscroll=()=>{if(panel.clientHeight){bench.d.positions[key]=panel.scrollTop;saveBenchmark()}}
 }

}
function redrawBenchmark(){if(classRoute())portalPage();else render()}
function benchmarkPayload(b){
 return {id:b.run.id,responses:b.d.responses,times:Object.fromEntries(Object.entries(b.d.ms).map(([k,v])=>[k,Math.round(v/1000)])),elapsed:b.d.elapsed,switches:b.d.switches}
}
async function finishBenchmark(){
 const b=bench;
 if(!b || b.sending || b.run.done)return;
 accrueBenchmark(Date.now());
 if(!b.d.sealed){
  b.d.elapsed=Math.max(0,Math.min(b.run.duration,Math.round((Date.now()-Date.parse(b.run.started))/1000)));
  b.d.sealed=true;saveBenchmark()
 }
 b.sending=true;b.retry=Date.now()+15000;
 try{
  redrawBenchmark();
  const data=benchmarkPayload(b);
  if(b.v){
   const result=b.v.guest?await guestCall(b.v,'submit',data):await portalCall(b.v,'benchmark_submit',data);
   if(b.v.run?.id===b.run.id)b.v.run=result;
   b.run=result;
   if(b.v.guest)storeGuest(b.v,result);else localStorage.removeItem(classBenchmarkKey(b.v))
  }else finishLocalBenchmark(b,data);
  localStorage.removeItem(benchKey(b.run.id))
 }catch(e){if(e.expired&&b.v)endSession(b.v);toast(e.message)}finally{b.sending=false;if(bench===b)redrawBenchmark()}
}
function benchmarkInput(action,value){
 const b=bench;if(!b||!benchmarkMounted()||b.run.done)return;
 accrueBenchmark(Date.now());
 if(action==='retry'||benchTime(b.run)==='0:00'){finishBenchmark();return}
 if(b.d.sealed)return;
 if(action==='submit'){if(confirm('Nộp bài và chốt các đáp án đã chọn?'))finishBenchmark();return}
 const d=b.d,q=b.run.items[d.index];
 if(action==='choice'||action==='unsure'){
  const r=Object.hasOwn(d.responses,q.q_id)?d.responses[q.q_id]:{choice:null,unsure:false,changes:0};
  if(action==='choice'){if(r.choice!==null&&r.choice!==value)r.changes++;r.choice=value}else r.unsure=value;
  Object.defineProperty(d.responses,q.q_id,{value:r,enumerable:true,writable:true,configurable:true})
 }else if(action==='passage'||action==='question')d.tab=action;
 else {d.index=action==='index'?value:d.index+(action==='next'?1:-1);d.tab='question'}
 saveBenchmark();redrawBenchmark()
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-bench]');if(!button)return;
 if(button.dataset.bench.startsWith('local-')){localBenchmarkAction(button);return}
 benchmarkInput(button.dataset.bench,Number(button.dataset.choice))
});
document.addEventListener('change',e=>{
 if(e.target.id==='benchLayout'||e.target.id==='benchTheme'){
  localStorage.setItem(e.target.id==='benchLayout'?'mastery-reader-layout':'mastery-reader-theme',e.target.value);
  const id=e.target.id;redrawBenchmark();document.getElementById(id)?.focus();return
 }
 if(e.target.id==='benchIndex')benchmarkInput('index',Number(e.target.value));
 if(e.target.id==='benchUnsure')benchmarkInput('unsure',e.target.checked)
});
function tickBenchmark(){
 if(!bench||bench.run.done)return;
 const mounted=benchmarkMounted();
 accrueBenchmark(Date.now());
 if(!mounted)return;
 if(!bench.d.sealed){saveBenchmark();const clock=$('#benchClock');if(clock)clock.textContent=benchTime(bench.run)}
 if((bench.d.sealed||benchTime(bench.run)==='0:00')&&Date.now()>=bench.retry)finishBenchmark()
}
setInterval(tickBenchmark,1000);
window.addEventListener('online',()=>{if(benchmarkMounted()&&bench.d.sealed)finishBenchmark()});
document.addEventListener('visibilitychange',()=>{
 if(!benchmarkMounted()||bench.d.sealed)return;
 if(document.hidden)bench.d.switches++;
 tickBenchmark()
});
window.addEventListener('pagehide',()=>{if(benchmarkMounted()&&!bench.run.done){accrueBenchmark(Date.now());saveBenchmark()}});

const localBenchKey=()=>benchKey('profile:'+pid);
function localBenchRecords(){return JSON.parse(localStorage.getItem(localBenchKey())||'[]')}
function localBenchmarkPage(){
 const records=localBenchRecords(), id=route().id;
 if(id){
  const row=records.find(r=>r.run.id===id);
  if(row){if(!row.run.done&&bench?.run.id!==id)openBenchmark(row.run,null);return benchmarkPage(row.run)}
 }
 return head('Benchmark')+'<div class="panel"><div class="actions"><button class="btn primary" data-bench="local-sample">Làm đề mẫu đọc hiểu</button><button class="btn" data-bench="local-import">Nạp đề JSON</button></div>'+
 records.slice().reverse().map(r=>'<div class="listitem"><div><strong>'+esc(r.run.title)+'</strong><p>'+esc(r.run.done?benchmarkScore(r.run):'Đang làm')+'</p></div>'+
 (r.run.done?'<button class="btn" data-bench="local-report" data-id="'+esc(r.run.id)+'">Báo cáo gia sư</button>':'<button class="btn" data-bench="local-open" data-id="'+esc(r.run.id)+'">Tiếp tục</button>')+'</div>').join('')+'</div>'
}
function startLocalBenchmark(source){
 const {questions,benchmark}=parseClassExam(JSON.stringify(source));
 if(!benchmark)throw Error('Hãy chọn đề Benchmark có clusters.');
 const run={id:uid(),benchmark:true,title:source.title,started:new Date().toISOString(),duration:benchmark.duration_seconds,total:questions.length,items:questions,done:false};
 const records=localBenchRecords();records.push({run,exam:benchmark.exam_id});
 localStorage.setItem(localBenchKey(),JSON.stringify(records));go('benchmark',run.id)
}
function localBenchmarkAction(button){
 const op=button.dataset.bench;
 if(op==='local-list')go('benchmark');
 if(op==='local-open')go('benchmark',button.dataset.id);
 if(op==='local-sample')startLocalBenchmark(benchmarkSample);
 if(op==='local-report')gate(()=>{
  const report=localBenchRecords().find(r=>r.run.id===button.dataset.id).report;
  dialog('Báo cáo Benchmark','<div class="actions"><button class="btn" id="downloadLocalReport">Tải JSON</button><button class="btn" id="copyLocalReport">Copy JSON</button></div>');
  $('#downloadLocalReport').onclick=()=>exportBenchmark(report,'download-report');
  $('#copyLocalReport').onclick=()=>exportBenchmark(report,'copy-report').catch(e=>toast(e.message))
 });
 if(op==='local-import')gate(()=>{
  dialog('Nạp đề Benchmark','<input type="file" id="localExamFile" accept=".json,application/json">'+errBox);
  $('#localExamFile').onchange=async e=>{try{const file=e.target.files[0];if(file){startLocalBenchmark(JSON.parse(await file.text()));close()}}catch(err){errorMsg(err)}}
 })
}
function finishLocalBenchmark(b,data){
 const records=localBenchRecords(), row=records.find(r=>r.run.id===b.run.id);
 if(row.run.done){b.run=row.run;return}
 const groups=new Map(),tiers=new Map(),timed=new Set();
 const logs=row.run.items.map(q=>{
  const response=Object.hasOwn(data.responses,q.q_id)?data.responses[q.q_id]:{};
  const hit=response.choice===q.answer,unsure=!!response.unsure,time=data.times[q.cluster_id]||0;
  for(const [map,key] of [[groups,q.skill_tag],[tiers,q.tier]]){
   if(!map.has(key))map.set(key,{count:0,hits:0,unsure:0,time:0});
   const g=map.get(key);g.count++;g.hits+=Number(hit);g.unsure+=Number(unsure)
  }
  if(!timed.has(q.cluster_id)){groups.get(q.skill_tag).time+=time;timed.add(q.cluster_id)}
  return {q_id:q.q_id,tier:q.tier,skill_tag:q.skill_tag,selected:'ABCD'[response.choice]||null,correct_answer:'ABCD'[q.answer],is_correct:hit,is_unsure:unsure,answer_changes:response.changes||0,cluster_time_sec:time}
 });
 const correct=logs.filter(l=>l.is_correct).length,score=Number((10*correct/logs.length).toFixed(2));
 row.report={student_name:profile().name,exam_id:row.exam,submitted_at:new Date().toISOString(),
  overview:{score_10:score,correct:correct+'/'+logs.length,total_time_sec:data.elapsed,tab_switches:data.switches},
  by_tier:Array.from(tiers,([tier,g])=>({tier,correct:g.hits+'/'+g.count,unsure:g.unsure})),
  by_skill:Array.from(groups,([skill_tag,g])=>({skill_tag,correct:g.hits+'/'+g.count,time_spent_sec:g.time,unsure_count:g.unsure})),question_logs:logs};
 row.run={id:b.run.id,benchmark:true,done:true,total:logs.length,title:b.run.title,score,correct};
 localStorage.setItem(localBenchKey(),JSON.stringify(records));b.run=row.run
}
