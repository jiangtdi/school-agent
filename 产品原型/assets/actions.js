'use strict';
function switchCourse(c){profile().current=c.id;profile().thread='';compareChoice=null;fileMode='全部';searchTerm='';save();go('home');}
function finish(message){save();if(modal.open)modal.close();render();if(message)notify(message);}
function sessionEnd(){state.session=null;accessUntil=0;save();go('login');}
function changeDate(c,t,day){
 if(!canSchedule(c,t,day))throw Error('请选择今天至课程目标日内、剩余预算足够的日期。');
 t.day=day;t.state='已接受';
}
const hidden=(name,value)=>'<input type="hidden" name="'+name+'" value="'+attr(value)+'">';
function clickAction(act,key){
 if(act==='dismiss'){modal.close();return;}
 if(act==='demo'){startSession(SEED_USER);return;}
 if(act==='notes'){showNotes=!showNotes;render();return;}
 if(act==='menu'){menuOpen=!menuOpen;render();return;}
 if(act==='note'){document.getElementById('note'+key)?.scrollIntoView({block:'center',behavior:'smooth'});return;}
 if(!guard()){go('login');return;}
 const c=course(),d=c&&scoped(key,c.docs),t=c&&scoped(key,c.tasks);
 switch(act){
 case 'switch':{const next=scoped(key,profile().courses);if(next)switchCourse(next);break;}
 case 'course-new':popup('新建课程',courseForm(null));break;
 case 'editcourse':popup('编辑课程',courseForm(c));break;
 case 'addsection':case 'addpoint':popup(act==='addsection'?'添加章节':'添加课程知识点',form(act,input('名称','name','text','','required maxlength="80"'),'添加'));break;
 case 'section-up':{const i=Number(key);if(i>0&&i<c.sections.length){[c.sections[i-1],c.sections[i]]=[c.sections[i],c.sections[i-1]];finish();}break;}
 case 'filemode':fileMode=key;render();break;
 case 'replace':if(d&&!d.deleted)popup('替换资料',uploadFields(c,d));break;
 case 'delete-doc':if(d&&!d.deleted)popup('删除这份课程资料？','<p>'+esc(d.title)+' 的原页将关闭，新回答将停止引用该资料。历史回答与已展示的摘录仍可阅读。</p>'+btn('确认删除','do-delete',key,'danger'));break;
 case 'do-delete':if(d){d.deleted=true;save();go('library');notify('资料已删除');}break;
 case 'skip':{const [id,no,page]=key.split('|');popup('跳过此问题区域',form('skip',hidden('id',id)+hidden('no',no)+hidden('page',page)+area('跳过原因','reason'),'记录原因并发布新版'));break;}
 case 'retry':if(d&&!d.deleted&&d.versions.at(-1).state==='FAILED'){const v=d.versions.at(-1);v.at=Date.now();v.outcome='READY';v.state='QUEUED';finish('已重新排队');}break;
 case 'newthread':newThread(c);finish();break;
 case 'thread':if(scoped(key,c.threads)){profile().thread=key;finish();}break;
 case 'clarify':{const m=activeThread(c)?.messages.at(-1);if(m?.choices?.includes(key)){chatReply(c,(m.original||'解释')+'（知识点：'+key+'）');finish();}break;}
 case 'prompt':{const box=document.querySelector('textarea[name="text"]');box.value=key;box.focus();break;}
 case 'citation':{const [docId,version,page]=key.split('|'),doc=scoped(docId,c.docs),v=doc&&!doc.deleted&&doc.versions.find(v=>v.no===Number(version)),b=v&&v.blocks.find(b=>b.page===Number(page));if(b){popup('引用原文','<p class="hint">'+esc(doc.title)+' · V'+v.no+' · '+(doc.kind==='笔记'?'段落 ':'页 ')+b.page+'</p><div class="slide gap"><h3>'+esc(b.title)+'</h3><p>'+esc(b.text)+'</p></div><a class="btn gap" href="#doc/'+doc.id+'/'+v.no+'/'+b.page+'">打开版本预览</a>');modal.classList.add('drawer');}break;}
 case 'chat-date':{const [taskId,day]=key.split('|'),task=scoped(taskId,c.tasks);if(task&&['已接受','建议中'].includes(task.state))popup('确认调整复习日期',form('reschedule',hidden('id',taskId)+input('复习日期','day','date',day,'required')+'<p>占用 '+task.minutes+' 分钟</p>','确认安排'));else notify('任务已处理');break;}
 case 'exercise':popup('生成个人测验',quizForm(c,key));break;
 case 'accept':if(t?.state==='建议中'){changeDate(c,t,t.day);finish('已加入日程');}break;
 case 'ignore':if(t?.state==='建议中'){t.state='已忽略';finish();}break;
 case 'complete':if(t?.state==='已接受'){t.state='已完成';finish('复习已完成');}break;
 case 'reschedule':if(t&&['已接受','建议中'].includes(t.state))popup('调整复习日期',form('reschedule',hidden('id',key)+input('复习日期','day','date',t.day||localDay(),'required min="'+localDay()+'" '+(c.target?'max="'+attr(c.target)+'"':''))+'<p class="hint">本次占用 '+t.minutes+' 分钟，每日预算 '+c.budget+' 分钟。</p>','确认安排'));break;
 case 'expire-at':accessUntil=0;notify('AT 已模拟到期，请点击「发起受保护请求」观察续期');break;
 case 'protected':authLog.unshift('受保护请求成功');finish();break;
 case 'expire-rt':state.session.rtUntil=Date.now()-1;save();guard();go('login');break;
 case 'revoke':state.session.revoked=true;save();guard();go('login');break;
 case 'logout':sessionEnd();notify('已退出当前账号');break;
 }
}
async function verifier(password,salt){
 const bytes=new TextEncoder(),base=await crypto.subtle.importKey('raw',bytes.encode(password),'PBKDF2',false,['deriveBits']);
 const hash=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes.encode(salt),iterations:100000},base,256);
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
async function submitForm(f){
 const kind=f.dataset.form,fd=new FormData(f),val=k=>String(fd.get(k)??'').trim();
 if(kind==='register'||kind==='login'){
   const name=val('username'),password=String(fd.get('password')),exists=Object.hasOwn(state.users,name);
   if(kind==='register'){
     if(exists||Object.hasOwn(Object.prototype,name))throw Error('该登录名已被使用，请更换。');
     if(password!==String(fd.get('confirm')))throw Error('两次输入的密码不同。');
     if(!crypto.subtle)throw Error('当前浏览器无法保存本地演示账号，请使用 Chrome 或 Edge 打开。');
     const salt=uid(),hash=await verifier(password,salt),p=account();p.verifier={salt,hash};state.users[name]=p;
   }else{
     const record=exists?state.users[name].verifier:null;
     if(!(name===SEED_USER&&password===DEMO_PASS)&&!(record&&await verifier(password,record.salt)===record.hash))throw Error('登录名或密码不正确。');
   }
   startSession(name);return;
 }
 if(!guard()){go('login');return;}
 const c=course();
 switch(kind){
 case 'newcourse':case 'editcourse':{
   const name=val('name'),budget=Number(val('budget')),target=val('target');
   if(!name)throw Error('请填写课程名称。');
   if(kind==='editcourse'&&c.tasks.some(t=>t.state==='已接受'&&(minutesOn(c,t.day)>budget||target&&target<t.day)))throw Error('已有任务与新日期或预算冲突，请先在复习计划调整。');
   if(kind==='newcourse'){const x=blankCourse(name,budget,target);profile().courses.push(x);switchCourse(x);}
   else{Object.assign(c,{name,budget,target});finish('课程已更新');}break;
 }
 case 'addsection':case 'addpoint':{
   const list=kind==='addsection'?c.sections:c.points,name=val('name');if(!name||list.includes(name))throw Error('请填写课程内未使用的名称。');list.push(name);finish();break;
 }
 case 'upload':{
   let d=scoped(val('replace'),c.docs);const filename=fd.get('file')?.name||val('title');
   if(!filename)throw Error('请填写文件名或选择文件。');
   if(!d){d={id:uid(),title:filename,kind:val('kind'),section:val('section'),active:0,deleted:false,versions:[]};c.docs.push(d);}
   const blocks=pendingBlocks(d.kind);if(val('outcome')==='REVIEW')blocks[0].text=blocks[0].text.replace('事务','事物');
   queueVersion(d,val('outcome'),blocks,filename);save();go('doc',d.id);break;
 }
 case 'skip':{
   const d=scoped(val('id'),c.docs),v=d?.versions.at(-1),page=Number(val('page')),reason=val('reason');
   if(!v||v.state!=='REVIEW'||v.no!==Number(val('no'))||!v.blocks.some(b=>b.page===page)||!reason)throw Error('请检查版本和跳过原因。');
   const next=queueVersion(d,'READY',v.blocks.filter(b=>b.page!==page),v.filename);
   next.skipped=[...(v.skipped||[]),{page,reason}];save();go('doc',d.id);break;
 }
 case 'correct':{
   const d=scoped(val('doc'),c.docs),v=d?.versions.at(-1);
   if(!v||v.state!=='REVIEW'||v.no!==Number(val('no')))throw Error('版本状态已改变，请打开最新版本。');
   const blocks=copy(v.blocks),b=blocks.find(x=>x.page===Number(val('page')));if(!b||!val('text'))throw Error('请填写校订文字。');
   b.text=val('text');queueVersion(d,'READY',blocks,v.filename);save();go('doc',d.id);break;
 }
 case 'search':searchTerm=val('search');render();break;
 case 'compare':compareChoice=[val('d'),val('n'),val('section')];render();break;
 case 'scope':{const t=activeThread(c)||newThread(c);t.scope={section:val('section'),doc:val('doc')};finish('对话范围已更新');break;}
 case 'chat':if(!val('text'))throw Error('请输入问题。');chatReply(c,val('text'));finish();document.querySelector('#messages article:last-child')?.scrollIntoView({block:'center'});break;
 case 'newquiz':{const q=makeQuiz(c,val('point'),Number(val('count')));save();go('quiz',q.id);break;}
 case 'grade':{
   const q=scoped(val('id'),c.quizzes);if(!q)throw Error('找不到测验。');
   if(!q.submitted){const answers=q.items.map((i,k)=>{const raw=fd.get('q'+k),choice=Number(raw);if(raw===null||!Number.isInteger(choice)||choice<0||choice>=i.opts.length)throw Error('请完成所有题目。');return choice;});
     q.items.forEach((i,k)=>i.chosen=answers[k]);q.submitted=Date.now();for(const p of new Set(q.items.map(i=>i.point)))suggest(c,p);save();}
   go('result',q.id);break;
 }
 case 'reschedule':{const t=scoped(val('id'),c.tasks);if(t&&['已接受','建议中'].includes(t.state)){changeDate(c,t,val('day'));finish('复习日期已确认');}break;}
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;try{clickAction(b.dataset.act,b.dataset.key);}catch(err){notify(err.message);}});
document.addEventListener('submit',async e=>{
 const f=e.target.closest('form[data-form]');if(!f)return;e.preventDefault();if(f.dataset.busy)return;
 f.dataset.busy='1';try{await submitForm(f);}catch(err){const box=f.querySelector('.err');if(box)box.textContent=err.message;else notify(err.message);}finally{delete f.dataset.busy;}
});
document.addEventListener('change',e=>{
 if(e.target.id==='switchCourse'){const c=scoped(e.target.value,profile()?.courses||[]);if(c&&guard())switchCourse(c);else render();}
 if(e.target.name==='file'&&e.target.files[0])e.target.form.elements.title.value=e.target.files[0].name;
});
window.addEventListener('hashchange',()=>{if(modal.open)modal.close();menuOpen=false;render();window.scrollTo(0,0);});
window.addEventListener('storage',e=>{if(e.key===STORE&&e.newValue){const old=state.session?.name;state=readState();if(old!==state.session?.name){authLog=[];accessUntil=0;if(modal.open)modal.close();}if(old!==state.session?.name||!document.activeElement?.closest('form'))render();}});
advanceJobs();render();setInterval(advanceJobs,350);
