'use strict';
function inScope(c,t){
  return readyDocs(c).filter(d=>!t?.scope?.doc||d.id===t.scope.doc);
}
function scopeSelector(c,t){
  const selected=t?.scope?.doc||'';
  const docs=[['','全部就绪资料'],...readyDocs(c).map(d=>[d.id,d.title])];
  if(selected&&!docs.some(([id])=>id===selected))docs.push([selected,'原选资料已不可用']);
  const pending=visibleDocs(c).filter(d=>!d.active);
  const hint=pending.length?'<p class="hint">尚未就绪 · '+pending.map(d=>esc(d.title)).join('、')+'</p>':'';
  return '<details class="item"><summary>资料范围　'+esc(docs.find(([id])=>id===selected)[1])+'</summary>'+
    form('scope',select('资料','doc',docs,selected)+hint,'应用范围')+'</details>';
}
function targetDay(text){
 const explicit=text.match(/\d{4}-\d{2}-\d{2}/);if(explicit)return explicit[0];
 const target=text.split(/改到|改期到|推迟到/).at(-1),weekday=target.match(/周([日一二三四五六天])/);
 if(weekday){const desired='日一二三四五六'.indexOf(weekday[1].replace('天','日')),today=new Date(localDay()+'T00:00:00Z').getUTCDay();return localDay((desired-today+7)%7||7);}
 return target.includes('后天')?localDay(2):target.includes('明天')?localDay(1):null;
}
function quizItem(point,serial,ref){
 const bank=conceptBank[point];
 if(serial<bank.length){
   const [stem,opts,key,why]=bank[serial];return {id:uid(),point,stem,opts:[...opts],key,why,ref};
 }
 const n=serial-bank.length,price=100+13*n,quantity=2+n;
 const scenarios={
  '不可重复读':['订单 '+(201+n)+' 在同一事务中按主键读取两次，总价先为 '+price+' 元，后为 '+(price+20)+' 元。两次读取之间另一事务已提交调价，属于哪种现象？','不可重复读','同一行的已提交值发生了变化。'],
  '幻读':['某事务两次查找库存低于 '+(10+n)+' 的商品。另一事务插入符合条件的商品并提交，命中数从 '+quantity+' 增至 '+(quantity+1)+'。这属于哪种现象？','幻读','相同条件匹配到的记录集合发生变化。'],
  '脏读':['买家看到商品价格为 '+price+' 元，此时卖家的调价事务尚未提交，随后回滚。这次读取属于哪种现象？','脏读','读取发生在调价事务提交之前。']
 };
 const [stem,answer,why]=scenarios[point],opts=['幻读','脏读','不可重复读'];for(let i=0;i<n%3;i++)opts.push(opts.shift());
 return {id:uid(),point,stem,opts,key:opts.indexOf(answer),why,ref};
}
function makeQuiz(c,point,count,preferred=null){
 const ref=preferred||findSource(c,point);if(!ref||!c.points.includes(point)||!Object.hasOwn(conceptBank,point))throw Error('该知识点缺少可用课件或本地演示题目。');
 if(!Number.isInteger(count)||count<1||count>3)throw Error('题数应在 1 到 3 之间。');
 const previous=c.quizzes.filter(q=>q.point===point).reduce((n,q)=>n+q.items.length,0);
 const q={id:uid(),title:point+' · 自测 '+(c.quizzes.length+1),point,at:Date.now(),submitted:null,items:Array.from({length:count},(_,i)=>quizItem(point,previous+i,ref))};c.quizzes.push(q);return q;
}
function minutesOn(c,day,except){return c.tasks.filter(t=>t.id!==except&&t.day===day&&['已接受','已完成'].includes(t.state)).reduce((n,t)=>n+t.minutes,0);}
function canSchedule(c,t,day){const limit=activeTarget(c);return day&&day>=localDay()&&(!limit||day<=limit);}
function suggest(c,p){
 const m=mastery(c,p);if(!m.n)return;
 let t=c.tasks.find(t=>t.point===p&&['已接受','建议中'].includes(t.state));
 if(t?.state==='已接受')return;
 const twoWrong=m.rows.slice(0,2).filter(r=>r.i.key!==r.i.chosen).length===2;
 const delay=twoWrong||m.label==='薄弱'?1:m.label==='较稳定'?7:m.label==='巩固中'?3:1;
 const need=twoWrong?2:1,rows=m.rows.slice(0,need);
 if(!t){t={id:uid(),point:p,state:'建议中'};c.tasks.push(t);}
 t.minutes=10;t.itemIds=rows.map(r=>r.i.id);t.basis=rows.map(r=>r.q.id);t.day='';
 t.reason=twoWrong?'最近两道题连续答错，重读引用原文，完成一道辨析题。':m.label==='薄弱'?'掌握度偏低，回看错题和出处。':m.n<3?(rows[0].i.chosen===rows[0].i.key?'样本尚少，建议再做一道不同题。':'首次作答出现错误，重读对应课件后补测。'):'根据近期作答安排间隔复习，复述概念并用新题检验。';
 const day=localDay(delay);
 if(canSchedule(c,t,day))t.day=day;
}
function newThread(c){const t={id:uid(),title:'新对话',messages:[]};c.threads.unshift(t);profile().thread=t.id;return t;}
function planPreview(courses,question){
  const limit=question.match(/(\d+(?:\.\d+)?)\s*(分钟|小时)/);
  const minutes=question.includes('半小时')?30:limit?Number(limit[1])*(limit[2]==='小时'?60:1):null;
  let left=minutes??Infinity;
  const rows=courses.flatMap(c=>c.tasks.filter(t=>['建议中','已接受'].includes(t.state)).map(t=>({c,t})));
  rows.sort((a,b)=>(a.t.day||'9999').localeCompare(b.t.day||'9999'));
  const chosen=[],rest=[];
  for(const {c,t} of rows){
    const item=courseLabel(c)+' · '+t.point+'（约 '+t.minutes+' 分钟）';
    if(t.minutes<=left){chosen.push(item);left-=t.minutes;}else rest.push(item);
  }
  if(!rows.length)return '暂无待复习项目。完成自测后可在这里查看安排。';
  return [minutes===null?'各项复习安排':'本次可用 '+minutes+' 分钟',...chosen,
    rest.length?'本次未排入：'+rest.join('、'):'','以上仅供预览，原任务日期保持不变。'].filter(Boolean).join('\n');
}
// 离线样例只匹配已有课程名称、知识点和示例题库。
function globalQuiz(m,text,chosen){
  const names=myCourses().filter(c=>text.includes(c.name));
  const options=chosen?[chosen]:names.length?names:myCourses().filter(c=>c.points.some(p=>text.includes(p)));
  if(options.length!==1){
    m.text=options.length?'有多门匹配的课程，请选择要出题的课程。':'请补充课程名和要练习的知识点。';
    m.courseChoices=options.map(c=>c.id);
    m.original=text;
    return;
  }
  const c=options[0],point=c.points.find(p=>text.includes(p));
  m.sources=[c.id];
  if(!point||!findSource(c,point)||!Object.hasOwn(conceptBank,point)){
    m.text='《'+courseLabel(c)+'》需要可定位的课件和对应的示例知识点，请补充资料或明确知识点。';
    return;
  }
  const q=makeQuiz(c,point,1);
  m.text='已为《'+courseLabel(c)+'》生成一道「'+point+'」示例题。';
  m.quizCourse=c.id;
  m.quiz=q.id;
}
function globalReply(text,chosen){
  const p=profile(), t=activeThread(p)||newThread(p);
  const courses=myCourses();
  const m={role:'assistant',sources:[],text:''};
  if(!t.messages.length)t.title=text.slice(0,24);
  t.at=Date.now();
  t.messages.push({role:'user',text:chosen?'选择课程 · '+courseLabel(chosen):text});
  if(!courses.length)m.text='先创建一门课程，再上传学习资料。';
  else if(/薄弱|最差|掌握/.test(text)){
    const points=weakPoints(courses);
    m.sources=points.map(({c})=>c.id);
    m.text=points.map(({c,point})=>courseLabel(c)+' · '+point+'（最近 '+mastery(c,point).n+' 题）').join('\n')||'还没有达到薄弱判定条件的知识点。';
  }else if(/考我|出题|出.{0,5}题|自测|练习题/.test(text)){
    globalQuiz(m,text,chosen);
  }else if(/改到|改期|笔记对照/.test(text)){
    m.text='请先选择要操作的课程，再继续提问。';
  }else if(/安排|复习|分钟|小时/.test(text)){
    m.text=planPreview(courses,text);
    m.sources=courses.filter(c=>c.tasks.some(t=>['已接受','建议中'].includes(t.state))).map(c=>c.id);
  }
  else{
    const hits=courses.flatMap(c=>c.points.filter(point=>text.includes(point)).map(point=>({c,ref:findSource(c,point)||findSource(c,point,'笔记')}))).filter(x=>x.ref);
    m.text=hits.map(({c,ref})=>courseLabel(c)+' · '+ref.title+' · '+(ref.kind==='笔记'?'段':'页')+ref.page+'\n'+ref.quote).join('\n')||'请指出知识点，或选择一门课程查看资料。';
    m.sources=hits.map(({c})=>c.id);
    m.links=hits.map(({c,ref})=>({courseId:c.id,doc:ref.doc,no:ref.no,page:ref.page}));
  }
  t.messages.push(m);
}
function chatReply(c,text){
 if(!c)return globalReply(text);
 const t=activeThread(c)||newThread(c),previous=t.messages.filter(m=>m.role==='assistant').at(-1),m={role:'assistant',text:'',refs:[]};
 t.at=Date.now();if(!t.messages.length)t.title=text.slice(0,24);t.messages.push({role:'user',text});
 const documents=inScope(c,t),scopedSource=(p,kind='课件')=>{for(const d of documents.filter(d=>d.kind===kind)){const b=d.versions.find(v=>v.no===d.active).blocks.find(b=>b.point===p);if(b)return evidence(d,b);}return null;};
 const aimsCompare=/对照|检查笔记|课件和笔记/.test(text),aimsQuiz=/考我|自测|出题|练习题/.test(text);
 const prevPoint=previous?.refs?.map(r=>{const d=scoped(r.doc,c.docs);return d&&!d.deleted&&d.versions.find(v=>v.no===r.no)?.blocks.find(b=>b.page===r.page)?.point;}).find(Boolean);
 const point=c.points.find(p=>text.includes(p))||(/它|刚才|这个|上面|为什么/.test(text)?prevPoint:null)||(aimsCompare?'不可重复读':null);
 if(/分钟|小时/.test(text)){m.text=planPreview([c],text);}
 else if(/复习|改期|周五/.test(text)){
   const pending=c.tasks.filter(t=>['建议中','已接受'].includes(t.state)&&(!/明天的/.test(text)||t.day===localDay(1)));m.tasks=pending.map(t=>t.id);
   m.text=pending.length?'当前有 '+pending.length+' 项安排。打开对应任务可核对日期、预计用时并确认调整。':'当前没有待确认或待完成任务。';m.trace='读取当前课程计划 → 展示可操作任务';
   if(/改到|改期|推迟/.test(text)&&pending.length===1){const day=targetDay(text);if(day){m.preview={task:pending[0].id,day};m.text='拟将「'+pending[0].point+'」从 '+(pending[0].day||'待安排')+' 调整到 '+day+'，占用 '+pending[0].minutes+' 分钟。请查看预览并确认。';}}
 }else if(!point||!(scopedSource(point)||(!aimsQuiz&&!aimsCompare&&scopedSource(point,'笔记')))){ 
   m.text='当前范围没有足够的可定位依据。请指定一个已有知识点，或先到资料库补充相关课件。';m.trace='确认范围 → 检查证据 → 请求补充';if(!point){m.choices=c.points.filter(p=>scopedSource(p));m.original=text;}
 }else{
   const ref=scopedSource(point)||scopedSource(point,'笔记');m.refs.push(ref);m.text=ref.quote+' [1]';
   if(aimsCompare){const n=scopedSource(point,'笔记');if(n){m.refs.push(n);m.text+='\n个人笔记写道：“'+n.quote+'” [2]。请对照课件核对判断对象。';if(point==='不可重复读'&&n.quote.includes('行数'))m.text+=' 同一行的值变化对应不可重复读；同一条件下匹配的行集合变化，应考虑幻读。';}else m.text+='\n当前笔记中缺少这一知识点的对应段落。';}
   if(aimsQuiz&&Object.hasOwn(conceptBank,point)){const q=makeQuiz(c,point,1,ref);m.quiz=q.id;m.text+='\n已根据当前课件生成一道辨析题。';}
   m.trace='识别意图 → 检索当前课程'+(aimsCompare?'课件及笔记':'课件')+' → '+(aimsQuiz?'讲解与出题':'生成讲解')+' → 核对出处';
 }
 t.messages.push(m);
}
function queueVersion(d,outcome,blocks,filename){
 const no=(d.versions.at(-1)?.no||0)+1;
 const v={no,state:'QUEUED',outcome,blocks:copy(blocks),filename,at:Date.now()};d.versions.push(v);return v;
}
function advanceJobs(){
 let changed=false;
 for(const p of Object.values(state.users))for(const c of myCourses(p))for(const d of visibleDocs(c))for(const v of d.versions){
   if(!['QUEUED','PARSING','INDEXING'].includes(v.state))continue;
   const age=Date.now()-v.at,next=age>=2700?v.outcome:age>=1650&&v.outcome==='READY'?'INDEXING':age>=700?'PARSING':'QUEUED';
   if(next===v.state)continue;v.state=next;changed=true;
   if(next==='READY'&&v===d.versions.at(-1)){d.active=v.no;refreshPoints(c);}
 }
 if(changed){save();if(!modal.open&&state.session&&['library','doc','home','overview','courses','chat','mastery'].includes(route()[0])&&!document.activeElement?.closest('form'))render();}
}
