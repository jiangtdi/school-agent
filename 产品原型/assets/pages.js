'use strict';
function courseForm(c){
  return form(c?'editcourse':'newcourse',
    (c?hidden('courseId',c.id):'')+input('课程名称','name','text',c?.name||'','required maxlength="100"')+
    input('学习目标日期（可选）','target','date',c?.target||'')+'<p class="hint">日期可留空。目标日过后仍可学习，已有任务保留，新安排不再受该日期限制。</p>','保存课程');
}
function weakPoints(courses){
  return courses.flatMap(c=>c.points.filter(point=>mastery(c,point).label==='薄弱').map(point=>({c,point})));
}
function jump(c,page,key,label){
  return btn(label,'jump',[c?.id||'all',page,key||''].join('|'),'small quiet');
}
function courseCards(courses,manage){
  if(!courses.length)return empty('还没有课程，点击“新建课程”开始。');
  return '<div class="grid two gap">'+courses.map(c=>`<div class="card">
    <div class="bar"><h2>${esc(courseLabel(c))}</h2>${c===course()?badge('当前课程'):''}</div>
    <p class="hint gap">${visibleDocs(c).length} 份资料 · ${c.points.length} 个知识点</p>
    <p class="hint">${esc(targetText(c))}</p>
    <div class="actions">${btn('进入课程','switch',c.id,'small')}
    ${manage?btn('编辑','editcourse',c.id,'small quiet')+btn('删除','delete-course',c.id,'small danger'):''}</div>
    </div>`).join('')+'</div>';
}
views.overview=()=>{
  const courses=myCourses();
  const today=courses.flatMap(c=>c.tasks.filter(t=>t.state==='已接受'&&t.day===localDay()).map(t=>jump(c,'task',t.id,courseLabel(c)+' · '+t.point+' · '+t.minutes+' 分钟')));
  const tests=courses.flatMap(c=>c.quizzes.filter(q=>!q.submitted).map(q=>jump(c,'quiz',q.id,courseLabel(c)+' · '+q.title)));
  const goals=courses.filter(c=>activeTarget(c)).sort((a,b)=>a.target.localeCompare(b.target)).map(c=>jump(c,'home','',courseLabel(c)+' · '+c.target));
  const weak=weakPoints(courses).map(({c,point})=>jump(c,'point',point,courseLabel(c)+' · '+point));
  const recent=courses.flatMap(c=>visibleDocs(c).map(doc=>({at:doc.versions[0].at,action:jump(c,'doc',doc.id,courseLabel(c)+' · '+doc.title)})));
  for(const owner of [profile(),...courses]){
    for(const t of owner.threads.filter(t=>t.messages.length&&!t.messages.at(-1).sources?.some(id=>!scoped(id,courses)))){
      recent.push({at:t.at||0,action:jump(owner.id?owner:null,'chat',t.id,(owner.id?courseLabel(owner):'全部课程')+' · '+t.title)});
    }
  }
  const list=(items,emptyText)=>items.length?'<div class="stack gap">'+items.join('')+'</div>':empty(emptyText);
  const part=(title,items,none)=>'<div class="card"><h3>'+title+'</h3>'+list(items,none)+'</div>';
  return heading('个人学习总览',localDay()+'　·　'+state.session.name,link('打开学习助手 →','chat','all','primary'))+
    '<section class="box"><h2>今日学习 '+mark(1)+'</h2><div class="grid three gap">'+
    part('今日复习',today,'今天还没有复习任务')+part('待做自测',tests,'暂无待做自测')+part('即将到来的目标',goals,'暂无目标日期')+'</div></section>'+
    '<section class="box"><div class="bar"><h2>我的课程</h2><div class="row">'+link('管理课程','courses','','quiet small')+btn('＋ 新建课程','course-new','','small primary')+'</div></div>'+courseCards(courses,false)+'</section>'+
    '<div class="grid two gap">'+part('薄弱知识点',weak,'暂时没有薄弱项')+part('最近学习',recent.sort((a,b)=>b.at-a.at).slice(0,5).map(r=>r.action),'对话与资料会显示在这里')+'</div>';
};
function pointRow(c,p){
 const m=mastery(c,p);return `<div class="listline"><div class="grow"><strong>${esc(p)}</strong><div class="hint">最近 ${m.n} 道正式作答</div></div>${badge(m.label)}${link('查看依据','point',p,'small quiet')}</div>`;
}
views.home=c=>{
 const ds=visibleDocs(c),ts=c.tasks.filter(t=>['建议中','已接受'].includes(t.state)),unsubmitted=c.quizzes.filter(q=>!q.submitted);
 return heading('课程首页',new Intl.DateTimeFormat('zh-CN',{dateStyle:'full',timeZone:'Asia/Shanghai'}).format(new Date()))+
 `<div class="cover"><div><span class="micro">当前课程</span><h2>${esc(courseLabel(c))}</h2><p>${esc(targetText(c))}</p>${c.target&&!activeTarget(c)?btn('更新目标日','editcourse',c.id,'small'):''}</div><div class="rings"></div></div>
 <div class="grid three">${[['就绪资料',readyDocs(c).length,'library'],['待做自测',unsubmitted.length,'quizzes'],['今日任务',ts.filter(t=>t.day===localDay()&&t.state==='已接受').length,'plan']].map(([n,i,v])=>`<a class="card line-stat" href="#${v}"><div class="bar"><span>${n}</span><span>↗</span></div><strong class="stat">${i}</strong></a>`).join('')}</div>
 <div class="grid split"><section class="box"><div class="bar"><h2>学习资料 ${mark(1)}</h2>${link('查看全部','library','','quiet small')}</div>${ds.slice(0,3).map(docRow).join('')||empty('课程里还没有资料。')}${link('上传资料','upload','','small')}</section><section class="box"><h2>继续学习</h2><p class="muted">从课程资料开始提问，或完成一组自测。</p><div class="stack gap">${link('打开学习助手　→','chat',c.id,'primary')}${link('进入个人自测','quizzes')}</div></section></div>
 <section class="box gap"><div class="bar"><h2>知识点掌握 ${mark(2)}</h2>${link('掌握总览','mastery','','quiet small')}</div>${c.points.map(p=>pointRow(c,p)).join('')||empty('资料解析完成后，这里会自动显示识别出的知识点。')}</section>`;
};
views.courses=()=>heading('我的课程','管理课程名称和学习目标日期。',btn('＋ 新建课程','course-new','','primary'))+courseCards(myCourses(),true);
function docRow(d){
 const last=d.versions.at(-1);return `<div class="listline"><span class="fileicon ${d.kind==='笔记'?'noteicon':''}">${esc(d.title.split('.').pop().slice(0,4).toUpperCase())}</span><div class="grow"><strong>${esc(d.title)}</strong><div class="hint">${d.kind} · V${last.no}</div><div class="row">${documentPoints(d).map(p=>badge(p)).join('')}</div></div>${badge(stateLabels[last.state])}${link('查看','doc',d.id,'quiet small')}</div>`;
}
views.library=c=>{
 const docs=visibleDocs(c).filter(d=>(fileMode==='全部'||d.kind===fileMode)&&[d.title,...documentPoints(d)].some(value=>value.includes(searchTerm)));
 return heading('资料库','管理课件、笔记与解析版本。',link('＋ 上传资料','upload','','primary'))+
 `<section class="box"><div class="bar"><div class="tabbar">${['全部','课件','笔记'].map(x=>`<button data-act="filemode" data-key="${x}" class="tab ${fileMode===x?'active':''}">${x}</button>`).join('')}</div><form data-form="search" class="row"><input class="search" style="width:175px" name="search" value="${attr(searchTerm)}" aria-label="文件名或知识点" placeholder="文件名或知识点"><button class="btn small">查找</button></form></div><div class="gap">${docs.map(docRow).join('')||empty('没有符合条件的资料。')}</div></section>`;
};
views.upload=c=>heading('上传资料','可以选择本机文件，也可以直接载入示例。')+uploadFields(c);
function uploadFields(c,d=null){
 const body=`<p class="note hint">离线原型使用预置解析内容。所选文件仅提供名称，原件不会上传。</p><label class="field">本机文件（可选）<input type="file" name="file" accept=".pptx,.pdf,.md,.txt,.jpg,.jpeg,.png"></label>`+
 input('示例文件名','title','text',d?.title||'事务与并发控制.pptx','required maxlength="120"')+
 (d?'':select('资料来源','kind',[['课件','课件'],['笔记','个人笔记']],'课件'))+
 select('模拟处理结果','outcome',[['READY','提取成功'],['REVIEW','含截图，等待 OCR 校对'],['FAILED','解析失败，支持重试']],'READY')+input('替换对象','replace','hidden',d?.id||'').replace(/<label class="field">替换对象/,'<label hidden>') ;
 return `<section class="box">${form('upload',body,'开始解析')}</section>`;
}
views.doc=(c,id,ver,pg)=>{
 const d=scoped(id,c.docs);
 if(!d||d.deleted)return heading('资料已删除')+empty('原文不可访问。历史回答与已展示的摘录仍保留。')+link('返回资料库','library');
 const v=ver?d.versions.find(x=>x.no===Number(ver)):d.versions.at(-1);
 if(!v)return empty('找不到该版本。');
 const b=v.blocks.find(x=>x.page===Number(pg))||v.blocks[0];
 return heading(d.title,`${d.kind}　/　${documentPoints(d).join('、')}`,link('返回资料库','library','','quiet small'))+
 `<div class="grid split"><section class="box"><div class="bar"><h2>版本预览 ${mark(1)}</h2>${badge(stateLabels[v.state])}</div><p class="hint gap">V${v.no} · ${esc(v.filename)}　｜　示例解析内容</p>
 ${(v.state==='READY'||v.state==='REVIEW')&&b?`<div class="slide gap"><span class="micro">${d.kind==='笔记'?'段落':'课件页'} ${b.page} / V${v.no}</span><h3>${esc(b.title)}</h3><p>${esc(b.text)}</p></div><div class="actions">${v.blocks.map(x=>`<a href="#doc/${d.id}/${v.no}/${x.page}" class="tab ${b===x?'active':''}">${d.kind==='笔记'?'段':'页'} ${x.page}</a>`).join('')}</div>`:empty(v.state==='FAILED'?'模拟解析器未能读取文件内容。可重新解析此版本。':v.state==='READY'?'此版本的内容均已跳过，暂无可检索文字。':'后台正在处理，请稍候。')}
 ${v.skipped?.length?`<div class="item"><strong>覆盖报告</strong>${v.skipped.map(s=>`<p class="hint">位置 ${s.page} 已跳过 · ${esc(s.reason)}</p>`).join('')}</div>`:''}${v.state==='REVIEW'&&v===d.versions.at(-1)?`<div class="gap">${form('correct',input('资料','doc','hidden',id).replace(/<label class="field">资料/,'<label hidden>')+`<input type="hidden" name="no" value="${v.no}"><input type="hidden" name="page" value="${b.page}">`+area('校订文字', 'text',b.text),'保存校订并发布新版')}${btn('跳过此区域','skip',d.id+'|'+v.no+'|'+b.page,'quiet small')}</div>`:''}
 ${v.state==='FAILED'&&v===d.versions.at(-1)?btn('重新解析','retry',d.id,'primary'):''}</section>
 <section class="box"><h2>版本记录</h2>${[...d.versions].reverse().map(x=>`<div class="item bar"><a href="#doc/${id}/${x.no}">V${x.no} · ${stateLabels[x.state]}</a>${x.no===d.active?badge('当前检索版'):''}</div>`).join('')}<div class="actions">${btn('替换文件','replace',id,'small')}${btn('删除资料','delete-doc',id,'small danger')}${mark(2)}</div></section></div>`;
};
function chatBubble(c,t,m){
  if(m.sources?.some(id=>!scoped(id,myCourses())))return empty('原回答涉及已删除课程，内容不可用。');
  const parts=['<article class="bubble '+m.role+'"><small>'+(m.role==='user'?'你':'知页 · 学习助手')+'</small>'];
  const unavailable=m.links?.some(r=>!scoped(r.doc,visibleDocs(scoped(r.courseId,myCourses()))));
  parts.push(esc(m.text));
  if(unavailable)parts.push(badge('资料已删除'));
  else for(const r of m.links||[]){
    const owner=scoped(r.courseId,myCourses());
    parts.push(jump(owner,'doc',r.doc+'/'+r.no+'/'+r.page,'查看原文 · '+courseLabel(owner)));
  }
  if(m.refs?.length)parts.push('<div class="actions">'+m.refs.map((r,i)=>refCard(c,r,i+1)).join('')+'</div>');
  if(m.choices?.length&&m===t.messages.at(-1))parts.push('<div class="actions">'+m.choices.map(p=>btn(p,'clarify',p,'small')).join('')+'</div>');
  if(m.preview)parts.push(btn('查看改期预览','chat-date',m.preview.task+'|'+m.preview.day,'small'));
  for(const id of m.tasks||[]){
    const task=scoped(id,c.tasks);
    if(task)parts.push(link(task.point+' · '+(task.day||'待安排'),'task',id,'small'));
  }
  if(m.courseChoices?.length&&m===t.messages.at(-1)){
    const choices=myCourses().filter(x=>m.courseChoices.includes(x.id));
    parts.push('<div class="actions">'+choices.map(x=>btn(courseLabel(x),'quiz-course',x.id,'small')).join('')+'</div>');
  }
  if(m.quizCourse)parts.push(jump(scoped(m.quizCourse,myCourses()),'quiz',m.quiz,'打开这份测验'));
  else if(m.quiz)parts.push(link('打开这份测验','quiz',m.quiz,'small'));
  if(m.trace)parts.push('<details class="hint gap"><summary>执行过程</summary>'+esc(m.trace)+'</details>');
  return parts.join('')+'</article>';
}
views.chat=c=>{
  const owner=c||profile(),t=activeThread(owner);
  const options=[['all','全部课程'],...myCourses().map(x=>[x.id,courseLabel(x)])];
  const prompts=c?['查看复习安排',...c.points.slice(0,3).map(point=>'解释'+point),...(findSource(c,'不可重复读')?['对照课件和笔记讲解不可重复读，再考我一道']:[])]:['我今天只有半小时，帮我安排复习','我有哪些薄弱知识点？','解释不可重复读','用数据库原理的不可重复读考我一道'];
  return heading('学习助手','选择学习范围，继续该范围下的对话。',btn('＋ 新对话','newthread','','primary'))+
    select('学习范围','chatScope',options,c?.id||'all')+
    `<div class="chatlayout"><aside class="box"><h3>对话记录 ${mark(1)}</h3>
    ${owner.threads.map(x=>`<button class="thread ${x===t?'on':''}" data-act="thread" data-key="${x.id}">${esc(x.title)}</button>`).join('')||'<p class="hint">尚无历史对话</p>'}</aside>
    <section class="box"><h2>${esc(t?.title||'新对话')}</h2>${c?scopeSelector(c,t):''}
    <div id="messages">${(t?.messages||[]).map(m=>chatBubble(c,t,m)).join('')||empty('选择下方示例问题开始。')}</div>
    <div class="tabbar gap">${prompts.map(s=>btn(s,'prompt',s,'tab')).join('')}</div>
    <div class="stickyform gap">${form('chat',area('你的问题','text'),'发送')}${mark(2)}<span class="hint">本地示例回答 · 支持上面的学习场景</span></div></section></div>`;
};
function coverageGaps(c,d,n){
 const rows=[d,n].flatMap(doc=>(doc.versions.find(v=>v.no===doc.active).skipped||[]).map(s=>'<div class="item">'+badge('待确认')+'　'+esc(doc.title)+' · 位置 '+s.page+'<p class="hint">已跳过区域，原因：'+esc(s.reason)+'</p></div>'));
 return rows.join('');
}
function compareRows(c,d,n){
 const deck=d.versions.find(v=>v.no===d.active),note=n.versions.find(v=>v.no===n.active);
 return deck.blocks.filter(b=>!compareChoice?.[2]||b.point===compareChoice[2]).map(b=>{
   const match=note.blocks.find(x=>x.point===b.point);
   const flag=!match?(note.skipped?.length?'待确认':'疑似遗漏'):match.text.includes('吗')?'待确认':match.text===b.text||b.point==='脏读'&&match.text.includes('未')||b.point==='脏读'&&match.text.includes('没提交')?'已覆盖':'待确认';
   const conflict=b.point==='不可重复读'&&match&&/行数.*就是不可重复读[。！]/.test(match.text);
   return `<div class="item"><div class="bar"><strong>${esc(b.point)}</strong>${badge(conflict?'表述冲突':flag)}</div><div class="grid two gap"><div class="note"><p>${esc(b.text)}</p>${refCard(c,evidence(d,b))}</div><div class="note"><p>${esc(match?.text||(note.skipped?.length?'所选笔记存在跳过的区域，证据不足。':'已检查所选笔记的所有演示段落，未找到这一要点。'))}</p>${match?refCard(c,evidence(n,match),2):''}</div></div></div>`;
 }).join('');
}
views.compare=c=>{
 const d=readyDocs(c).filter(x=>x.kind==='课件'),n=readyDocs(c).filter(x=>x.kind==='笔记');
 if(!d.length||!n.length)return heading('笔记对照')+empty('需要至少一份就绪课件和一份就绪笔记。')+link('前往资料库','library');
 const a=d.find(x=>x.id===compareChoice?.[0])||d[0],b=n.find(x=>x.id===compareChoice?.[1])||n[0];
 const point=compareChoice?.[2]||'';
 const fields=select('课件','d',d.map(x=>[x.id,x.title]),a.id)+select('个人笔记','n',n.map(x=>[x.id,x.title]),b.id)+
   select('知识点','point',[['','全部知识点'],...c.points.map(s=>[s,s])],point);
 return heading('笔记对照','核对所选课件与个人笔记中的同一知识点。')+
   '<section class="box">'+form('compare',fields,'对照所选资料')+'</section><section class="box"><h2>对照结果 '+mark(1)+'</h2>'+
   (compareRows(c,a,b)||empty('课件中没有匹配的知识点。'))+coverageGaps(c,a,b)+'</section>';
};
