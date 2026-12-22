'use strict';
function courseForm(c){
 return form(c?'editcourse':'newcourse',input('课程名称','name','text',c?.name||'','required maxlength="100"')+input('每天学习预算（分钟）','budget','number',c?.budget||30,'required min="1" max="1440"')+input('目标日期（可选）','target','date',c?.target||''),'保存课程');
}
function pointRow(c,p){
 const m=mastery(c,p);return `<div class="listline"><div class="grow"><strong>${esc(p)}</strong><div class="hint">最近 ${m.n} 道正式作答</div></div>${badge(m.label)}${link('查看依据','point',p,'small quiet')}</div>`;
}
views.home=c=>{
 const ds=visibleDocs(c),ts=c.tasks.filter(t=>['建议中','已接受'].includes(t.state)),unsubmitted=c.quizzes.filter(q=>!q.submitted);
 return heading('课程首页',new Intl.DateTimeFormat('zh-CN',{dateStyle:'full',timeZone:'Asia/Shanghai'}).format(new Date()))+
 `<div class="cover"><div><span class="micro">当前课程</span><h2>${esc(c.name)}</h2><p>每日 ${c.budget} 分钟　·　${c.target?'目标日 '+esc(c.target):'尚未设置目标日'}</p></div><div class="rings"></div></div>
 <div class="grid three">${[['就绪资料',readyDocs(c).length,'library'],['待做自测',unsubmitted.length,'quizzes'],['今日任务',ts.filter(t=>t.day===localDay()&&t.state==='已接受').length,'plan']].map(([n,i,v])=>`<a class="card line-stat" href="#${v}"><div class="bar"><span>${n}</span><span>↗</span></div><strong class="stat">${i}</strong></a>`).join('')}</div>
 <div class="grid split"><section class="box"><div class="bar"><h2>学习资料 ${mark(1)}</h2>${link('查看全部','library','','quiet small')}</div>${ds.slice(0,3).map(docRow).join('')||empty('课程里还没有资料。')}${link('上传资料','upload','','small')}</section><section class="box"><h2>继续学习</h2><p class="muted">从课程资料开始提问，或完成一组自测。</p><div class="stack gap">${link('打开学习对话　→','chat','','primary')}${link('进入个人自测','quizzes')}</div></section></div>
 <section class="box gap"><div class="bar"><h2>知识点掌握 ${mark(2)}</h2>${link('掌握总览','mastery','','quiet small')}</div>${c.points.map(p=>pointRow(c,p)).join('')||empty('可在课程与章节中添加知识点。')}</section>`;
};
views.courses=(c)=>{
 const p=profile();
 return heading('课程与章节','管理个人课程、章节目录和学习预算。',btn('＋ 新建课程','course-new','','primary'))+
 `<div class="grid two">${p.courses.map(x=>`<div class="card"><div class="bar"><h2>${esc(x.name)}</h2>${x===c?badge('当前课程'):''}</div><p class="hint gap">${x.sections.length} 个章节 · 每日 ${x.budget} 分钟</p><div class="actions">${btn(x===c?'打开首页':'进入课程','switch',x.id,'small')}</div></div>`).join('')}</div>`+
 (c?`<div class="grid two gap"><div class="box"><div class="bar"><h2>章节目录 ${mark(2)}</h2>${btn('添加章节','addsection','','small')}</div>${c.sections.map((s,i)=>`<div class="listline"><span class="micro">${String(i+1).padStart(2,'0')}</span>${esc(s)}<span class="grow"></span>${i?btn('上移','section-up',String(i),'quiet small'):''}</div>`).join('')||empty('还没有章节。')}</div><div class="box"><div class="bar"><h2>课程设置</h2>${btn('编辑','editcourse','','small')}</div><p class="gap">目标日　${esc(c.target||'未设置')}<br>每日预算　${c.budget} 分钟</p><div class="item gap"><div class="bar"><strong>课程知识点</strong>${btn('添加','addpoint','','small')}</div><div class="row gap">${c.points.map(p=>badge(p)).join('')||'尚未添加'}</div></div></div></div>`:empty('你的课程空间还是空的，点击「新建课程」开始。'));
};
function docRow(d){
 const last=d.versions.at(-1);return `<div class="listline"><span class="fileicon ${d.kind==='笔记'?'noteicon':''}">${esc(d.title.split('.').pop().slice(0,4).toUpperCase())}</span><div class="grow"><strong>${esc(d.title)}</strong><div class="hint">${esc(d.section||'未分类')} · ${d.kind} · V${last.no}</div></div>${badge(stateLabels[last.state])}${link('查看','doc',d.id,'quiet small')}</div>`;
}
views.library=c=>{
 const docs=visibleDocs(c).filter(d=>(fileMode==='全部'||d.kind===fileMode)&&d.title.includes(searchTerm));
 return heading('资料库','管理课件、笔记与解析版本。',link('＋ 上传资料','upload','','primary'))+
 `<section class="box"><div class="bar"><div class="tabbar">${['全部','课件','笔记'].map(x=>`<button data-act="filemode" data-key="${x}" class="tab ${fileMode===x?'active':''}">${x}</button>`).join('')}</div><form data-form="search" class="row"><input class="search" style="width:175px" name="search" value="${attr(searchTerm)}" aria-label="资料名称" placeholder="按名称查找"><button class="btn small">查找</button></form></div><div class="gap">${docs.map(docRow).join('')||empty('没有符合条件的资料。')}</div></section>`;
};
views.upload=c=>heading('上传资料','可以选择本机文件，也可以直接载入示例。')+uploadFields(c);
function uploadFields(c,d=null){
 const body=`<p class="note hint">离线原型使用预置解析内容。所选文件仅提供名称，原件不会上传。</p><label class="field">本机文件（可选）<input type="file" name="file" accept=".pptx,.pdf,.md,.txt,.jpg,.jpeg,.png"></label>`+
 input('示例文件名','title','text',d?.title||'事务与并发控制.pptx','required maxlength="120"')+
 (d?'':select('资料来源','kind',[['课件','课件'],['笔记','个人笔记']],'课件')+select('所属章节','section',[['','未分类'],...c.sections.map(x=>[x,x])],''))+
 select('模拟处理结果','outcome',[['READY','提取成功'],['REVIEW','含截图，等待 OCR 校对'],['FAILED','解析失败，支持重试']],'READY')+input('替换对象','replace','hidden',d?.id||'').replace(/<label class="field">替换对象/,'<label hidden>') ;
 return `<section class="box">${form('upload',body,'开始解析')}</section>`;
}
views.doc=(c,id,ver,pg)=>{
 const d=scoped(id,c.docs);
 if(!d||d.deleted)return heading('资料已删除')+empty('原文不可访问。历史回答与已展示的摘录仍保留。')+link('返回资料库','library');
 const v=ver?d.versions.find(x=>x.no===Number(ver)):d.versions.at(-1);
 if(!v)return empty('找不到该版本。');
 const b=v.blocks.find(x=>x.page===Number(pg))||v.blocks[0];
 return heading(d.title,`${d.kind}　/　${d.section||'未分类'}`,link('返回资料库','library','','quiet small'))+
 `<div class="grid split"><section class="box"><div class="bar"><h2>版本预览 ${mark(1)}</h2>${badge(stateLabels[v.state])}</div><p class="hint gap">V${v.no} · ${esc(v.filename)}　｜　示例解析内容</p>
 ${(v.state==='READY'||v.state==='REVIEW')&&b?`<div class="slide gap"><span class="micro">${d.kind==='笔记'?'段落':'课件页'} ${b.page} / V${v.no}</span><h3>${esc(b.title)}</h3><p>${esc(b.text)}</p></div><div class="actions">${v.blocks.map(x=>`<a href="#doc/${d.id}/${v.no}/${x.page}" class="tab ${b===x?'active':''}">${d.kind==='笔记'?'段':'页'} ${x.page}</a>`).join('')}</div>`:empty(v.state==='FAILED'?'模拟解析器未能读取文件内容。可重新解析此版本。':v.state==='READY'?'此版本的内容均已跳过，暂无可检索文字。':'后台正在处理，请稍候。')}
 ${v.skipped?.length?`<div class="item"><strong>覆盖报告</strong>${v.skipped.map(s=>`<p class="hint">位置 ${s.page} 已跳过 · ${esc(s.reason)}</p>`).join('')}</div>`:''}${v.state==='REVIEW'&&v===d.versions.at(-1)?`<div class="gap">${form('correct',input('资料','doc','hidden',id).replace(/<label class="field">资料/,'<label hidden>')+`<input type="hidden" name="no" value="${v.no}"><input type="hidden" name="page" value="${b.page}">`+area('校订文字', 'text',b.text),'保存校订并发布新版')}${btn('跳过此区域','skip',d.id+'|'+v.no+'|'+b.page,'quiet small')}</div>`:''}
 ${v.state==='FAILED'&&v===d.versions.at(-1)?btn('重新解析','retry',d.id,'primary'):''}</section>
 <section class="box"><h2>版本记录</h2>${[...d.versions].reverse().map(x=>`<div class="item bar"><a href="#doc/${id}/${x.no}">V${x.no} · ${stateLabels[x.state]}</a>${x.no===d.active?badge('当前检索版'):''}</div>`).join('')}<div class="actions">${btn('替换文件','replace',id,'small')}${btn('删除资料','delete-doc',id,'small danger')}${mark(2)}</div></section></div>`;
};
views.chat=c=>{
 const t=activeThread(c);
 return heading('学习对话','围绕当前课程的课件和笔记提问。',btn('＋ 新对话','newthread','','primary'))+
 `<div class="chatlayout"><aside class="box"><h3>对话记录 ${mark(1)}</h3>${c.threads.map(x=>`<button class="thread ${x===t?'on':''}" data-act="thread" data-key="${x.id}">${esc(x.title)}</button>`).join('')||'<p class="hint">尚无历史对话</p>'}</aside><section class="box"><h2>${esc(t?.title||'新对话')}</h2>${scopeSelector(c,t)}<div id="messages">${(t?.messages||[]).map(m=>`<article class="bubble ${m.role}"><small>${m.role==='user'?'你':'知页 · 课程助教'}</small>${esc(m.text)}${m.refs?.length?`<div class="actions">${m.refs.map((r,i)=>refCard(c,r,i+1)).join('')}</div>`:''}${m.choices?.length&&m===t.messages.at(-1)?`<div class="actions">${m.choices.map(p=>btn(p,'clarify',p,'small')).join('')}</div>`:''}${m.preview?btn('查看改期预览','chat-date',m.preview.task+'|'+m.preview.day,'small'):''}${m.tasks?.length?`<div class="actions">${m.tasks.map(id=>{const task=scoped(id,c.tasks);return task?link(task.point+' · '+(task.day||'待安排'),'task',id,'small'):'';}).join('')}</div>`:''}${m.quiz?`<div class="gap">${link('打开这份测验','quiz',m.quiz,'small')}</div>`:''}${m.trace?`<details class="hint gap"><summary>执行过程</summary>${esc(m.trace)}</details>`:''}</article>`).join('')||empty('选择下方示例问题开始。')}</div>
 <div class="tabbar gap">${['对照课件和笔记讲解不可重复读，再考我一道','解释不可重复读','对照课件检查笔记','考我一道不可重复读','查看复习安排'].map(s=>`<button class="tab" data-act="prompt" data-key="${s}">${s}</button>`).join('')}</div>
 <div class="stickyform gap">${form('chat',area('你的问题','text'),'发送')}${mark(2)}<span class="hint">本地示例回答 · 支持上面的学习场景</span></div></section></div>`;
};
function coverageGaps(c,d,n){
 const rows=[d,n].flatMap(doc=>(doc.versions.find(v=>v.no===doc.active).skipped||[]).map(s=>'<div class="item">'+badge('待确认')+'　'+esc(doc.title)+' · 位置 '+s.page+'<p class="hint">已跳过区域，原因：'+esc(s.reason)+'</p></div>'));
 for(const doc of visibleDocs(c).filter(x=>x.section===d.section&&x.versions.at(-1).state==='REVIEW')){
   rows.push('<div class="item">'+badge('待确认')+'　同章节另有待校对资料 · '+esc(doc.title)+'<div class="actions">'+link('前往校对','doc',doc.id,'small')+'</div></div>');
 }
 return rows.join('');
}
function compareRows(c,d,n){
 const deck=d.versions.find(v=>v.no===d.active),note=n.versions.find(v=>v.no===n.active);
 return deck.blocks.map(b=>{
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
 const section=compareChoice?.[2]||'',included=!section||(a.section===section&&b.section===section);return heading('笔记对照','核对所选课件与个人笔记中的同一知识点。')+`<section class="box">${form('compare','<div class="grid two">'+select('课件','d',d.map(x=>[x.id,x.title]),a.id)+select('个人笔记','n',n.map(x=>[x.id,x.title]),b.id)+select('章节范围','section',[['','全课程'],...c.sections.map(s=>[s,s])],section)+'</div>','对照所选资料')}</section><section class="box"><h2>对照结果 ${mark(1)}</h2><p class="hint">示例范围：课件 V${a.active} 的已解析块，与笔记 V${b.active} 的全部已解析段落。</p>${included?compareRows(c,a,b)+coverageGaps(c,a,b):empty('所选资料不同时属于该章节，请重新选择范围。')}</section>`;
};
