'use strict';
const SEED_USER = 'lin';
const DEMO_PASS = 'study2026';
const STORE = 'zhiye.prototype.1';
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
function localDay(offset = 0) {
  const value = new Date(Date.now() + 8*3600000 + offset*86400000);
  return value.toISOString().slice(0, 10);
}
function activeTarget(c){
  return c.target && c.target>=localDay() ? c.target : '';
}
function targetText(c){
  if(!c.target)return '尚未设置目标日';
  return '目标日 '+c.target+(activeTarget(c)?'':' · 已过期，建议更新。仍可继续学习和安排复习。');
}
function courseLabel(c){
  const peers=myCourses().filter(x=>x.name===c.name);
  if(peers.length<2)return c.name;
  const day=x=>x.createdAt?new Date(x.createdAt+8*3600000).toISOString().slice(0,10):'';
  const date=day(c);
  let label=c.name+(date?' · '+date+' 创建':'');
  const same=peers.filter(x=>day(x)===date);
  if(!date||same.length>1){
    let n=6;
    while(n<c.id.length && same.some(x=>x.id!==c.id&&x.id.slice(-n)===c.id.slice(-n)))n++;
    label+=' · #'+c.id.slice(-n);
  }
  return label;
}
const conceptBank = {
  '不可重复读': [
    ['事务 A 两次读取同一行余额，中途事务 B 修改该行并提交。A 两次读到不同余额，这是什么现象？',['脏读','不可重复读','幻读'],1,'同一行的值因另一事务已提交的修改而变化。'],
    ['两次按相同主键读取记录，第二次看到已经提交的新值。判断的关键是什么？',['匹配记录的数量增加','读取了未提交的数据','同一行的值发生变化'],2,'比较对象是同一行，且修改已提交。'],
    ['重读同一行时值不同，一定说明读到了未提交的数据吗？',['是','否'],1,'不可重复读也可能读到另一个事务已经提交的修改。']],
  '幻读': [
    ['同一事务两次执行相同的范围查询，中途另一事务插入并提交一条符合条件的记录。应重点观察什么？',['结果集合新增记录','某行余额被修改','是否读取了回滚的值'],0,'幻读关注满足同一查询条件的记录集合变化。'],
    ['两次范围查询得到不同的匹配行集合，这更符合哪一概念？',['不可重复读','幻读','脏读'],1,'关注集合成员变化，而非某个固定行的值。']],
  '脏读': [
    ['事务 A 读取事务 B 尚未提交的余额，随后 B 回滚。A 遇到了什么？',['幻读','脏读','不可重复读'],1,'脏读指读取其他事务尚未提交的数据。'],
    ['判断脏读时，最重要的条件是什么？',['两次查询间隔','表中行数','读取时对方是否已提交'],2,'读到的是尚未提交的修改。']]
};
const pages = [
  {page:11,point:'脏读',title:'脏读',text:'如果一个事务读取了另一个事务尚未提交的数据，就可能发生脏读。若写入方回滚，此次读取的值便失去依据。'},
  {page:12,point:'不可重复读',title:'不可重复读',text:'同一事务再次读取同一行时，看到另一事务已提交的修改。判断时要区分同一行的值变化与查询结果集合变化。'},
  {page:13,point:'幻读',title:'幻读',text:'同一事务重复执行相同的范围查询，另一事务插入并提交符合条件的记录，前后匹配的记录集合发生变化。'}
];
const noteBlocks = [
  {page:1,point:'脏读',title:'课后笔记',text:'脏读是读到其他事务还没提交的数据。'},
  {page:3,point:'不可重复读',title:'我的疑问',text:'两次查出的行数不一样，就是不可重复读。'}
];
const copy = value => JSON.parse(JSON.stringify(value));
function blankCourse(name,target='') {
  return {id:uid(),name,target,createdAt:Date.now(),deletedAt:null,points:[],docs:[],threads:[],quizzes:[],tasks:[]};
}
function makeDoc(title,kind,blocks,state='READY') {
  return {id:uid(),title,kind,active:state==='READY'?1:0,deleted:false,versions:[
    {no:1,state,blocks:copy(blocks),at:Date.now(),filename:title}
  ]};
}
function evidence(doc,block,no=doc.active) {
  return {doc:doc.id,no,page:block.page,kind:doc.kind,title:doc.title,quote:block.text};
}
function sampleCourse() {
  const c=blankCourse('数据库原理',localDay(35));
  c.points=Object.keys(conceptBank);
  const deck=makeDoc('事务与并发控制.pptx','课件',pages,'READY');
  const notes=makeDoc('第三章 · 课堂笔记.md','笔记',noteBlocks,'READY');
  const scan=makeDoc('事务隔离 · 课件截图.png','课件',[{...pages[1],page:1,text:'同一事物再次读取同一行时，看到另一事务已提交的修改。'}],'REVIEW');
  c.docs.push(deck,notes,scan);
  const ref=evidence(deck,pages[1]);
  const thread={id:uid(),title:'不可重复读的判断依据',messages:[
    {role:'user',text:'如何判断不可重复读？'},
    {role:'assistant',text:'先固定读取对象：两次查询的是同一行。再看第二次读之前，其他事务是否已经提交了对该行的修改。[1]',refs:[ref]}
  ]};c.threads.push(thread);
  const q=conceptBank['不可重复读'][0];
  c.quizzes.push({id:uid(),title:'事务辨析 · 课后自测',point:'不可重复读',at:Date.now()-86400000,submitted:Date.now()-86400000,
    items:[{id:uid(),point:'不可重复读',stem:q[0],opts:q[1],key:q[2],why:q[3],chosen:0,ref}]});
  c.tasks.push({id:uid(),point:'不可重复读',state:'建议中',day:localDay(1),minutes:10,reason:'首次自测混淆了脏读和不可重复读，建议重读第 12 页。',basis:[c.quizzes[0].id]});
  return c;
}
function account(courses=[]) { return {courses,current:'',thread:'',threads:[],verifier:null}; }
function fresh() {
  const os = blankCourse('操作系统',localDay(12));
  const source = makeDoc('进程管理.pdf','课件',[
    {page:6,point:'死锁',title:'死锁',text:'多个进程相互等待对方持有的资源，导致进程无法继续执行。'}
  ]);
  os.docs.push(source);
  os.points.push('死锁');
  const questions = ['循环等待是否属于死锁的必要条件？','限制资源申请顺序能否破坏循环等待？','死锁发生时所有相关进程能否继续执行？'];
  const quiz = {id:uid(),title:'进程管理小测',point:'死锁',at:Date.now()-7200000,submitted:Date.now()-3600000,
    items:questions.map((stem,i)=>({point:'死锁',id:uid(),stem,opts:['是','否'],key:i===2?1:0,chosen:1,why:'循环等待是必要条件，可以通过有序申请资源破坏这一条件。',ref:evidence(source,source.versions[0].blocks[0])}))};
  os.quizzes.push(quiz);
  os.tasks.push({id:uid(),point:'死锁',state:'已接受',day:localDay(),minutes:15,reason:'回看循环等待与死锁预防。',basis:[quiz.id]});
  return {users:{[SEED_USER]:account([sampleCourse(),os])},session:null};
}
function myCourses(p=profile()){return p.courses.filter(c=>!c.deletedAt);}
function documentPoints(doc){
  const version=doc.versions.find(v=>v.no===doc.active);
  return [...new Set((version?.blocks||[]).map(b=>b.point).filter(Boolean))];
}
function refreshPoints(c){
  c.points=[...new Set([...readyDocs(c).flatMap(documentPoints),...c.quizzes.flatMap(q=>q.items.map(i=>i.point)),...c.tasks.map(t=>t.point)])];
}
function readState() {
  try {const data=JSON.parse(localStorage.getItem(STORE));if(data?.users?.[SEED_USER]){
    for(const p of Object.values(data.users)){
      p.threads ??= [];
      for(const c of p.courses)refreshPoints(c);
      if(!myCourses(p).some(c=>c.id===p.current))p.current='';
    }
    return data;
  }} catch {}
  return fresh();
}
let state=readState();
let storageFailed=false;
function save(){try{localStorage.setItem(STORE,JSON.stringify(state));}catch{storageFailed=true;}}
function profile(){return state.users[state.session?.name];}
function course(){const p=profile();return p?.courses.find(c=>!c.deletedAt&&c.id===p.current);}
function samples(c,point) {
  return c.quizzes.filter(q=>q.submitted).flatMap(q=>q.items.map((i,k)=>({q,i,k})))
    .filter(r=>r.i.point===point).sort((a,b)=>b.q.submitted-a.q.submitted||b.k-a.k).slice(0,5);
}
function mastery(c,point) {
  const rows=samples(c,point),n=rows.length,ok=rows.filter(r=>r.i.chosen===r.i.key).length,m=(1+ok)/(2+n);
  return {rows,n,ok,m,label:n===0?'未测':n<3?'采样中':m<.5?'薄弱':m<.75?'巩固中':'较稳定'};
}
function visibleDocs(c){return c.docs.filter(d=>!d.deleted);}
function readyDocs(c){return visibleDocs(c).filter(d=>d.active>0);}
function findSource(c,point,kind='课件'){
  for(const d of readyDocs(c).filter(x=>x.kind===kind)){
    const v=d.versions.find(v=>v.no===d.active),b=v.blocks.find(b=>b.point===point);
    if(b)return evidence(d,b);
  }
  return null;
}
function pendingBlocks(kind){return copy(kind==='笔记'?noteBlocks:pages);}
