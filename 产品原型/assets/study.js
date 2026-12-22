'use strict';
function quizForm(c,point){
 const points=c.points.filter(p=>Object.hasOwn(conceptBank,p)&&findSource(c,p));
 if(point&&!points.includes(point))return empty('该知识点缺少可用的演示题或就绪课件。');
 if(!points.length)return empty('当前课程还没有带演示题目的知识点。可上传示例课件，在课程中添加对应知识点。');
 return form('newquiz',select('知识点','point',points.map(p=>[p,p]),point)+input('题数','count','number',1,'min="1" max="3" required')+'<p class="hint">每次可选 1 至 3 题，来源为当前就绪课件。</p>','生成测验');
}
views.quizzes=c=>heading('个人自测','选择知识点开始练习，已交卷的测验可回看首次作答。',btn('＋ 生成测验','exercise','','primary'))+
 '<section class="box"><h2>我的测验</h2>'+([...c.quizzes].reverse().map(q=>'<div class="listline"><div class="grow"><strong>'+esc(q.title)+'</strong><div class="hint">'+dateText(q.at)+' · '+q.items.length+' 题</div></div>'+badge(q.submitted?'已交卷':'待作答')+link(q.submitted?'查看结果':'开始作答',q.submitted?'result':'quiz',q.id,'small')+'</div>').join('')||empty('还没有测验。'))+'</section>';
views.quiz=(c,id)=>{
 const q=scoped(id,c.quizzes);if(!q)return empty('测验不存在。');if(q.submitted)return views.result(c,id);
 const questions=q.items.map((i,k)=>'<fieldset class="box"><legend>第 '+(k+1)+' 题</legend><h3>'+esc(i.stem)+'</h3>'+i.opts.map((op,j)=>'<label class="opt"><input type="radio" name="q'+k+'" value="'+j+'" required> '+esc(op)+'</label>').join('')+'</fieldset>').join('');
 return heading(q.title,'单项选择 · 交卷后可看解析和引用。')+form('grade','<input type="hidden" name="id" value="'+q.id+'">'+questions,'正式交卷');
};
views.result=(c,id)=>{
 const q=scoped(id,c.quizzes);if(!q)return empty('测验不存在。');if(!q.submitted)return views.quiz(c,id);
 const ok=q.items.filter(i=>i.key===i.chosen).length;
 return heading('作答结果',q.title,btn('同知识点复测','exercise',q.point,'primary'))+'<section class="cover"><div><span class="micro">首次正式成绩</span><h2>'+ok+' / '+q.items.length+'</h2></div><div class="rings"></div></section>'+q.items.map((i,k)=>'<section class="box"><div class="bar"><h2>第 '+(k+1)+' 题</h2>'+badge(i.chosen===i.key?'正确':'答错')+'</div><h3 class="gap">'+esc(i.stem)+'</h3><p>你的选择　'+esc(i.opts[i.chosen])+'<br>正确选项　'+esc(i.opts[i.key])+'</p><p class="note">'+esc(i.why)+'</p>'+refCard(c,i.ref)+'<div class="actions">'+link('查看掌握依据','point',i.point,'quiet small')+'</div></section>').join('')+link('查看复习建议','plan','','primary');
};
views.mastery=c=>heading('知识点掌握','查看最近作答反映出的掌握程度。')+'<section class="box"><h2>课程知识点 '+mark(1)+'</h2>'+(c.points.map(p=>pointRow(c,p)).join('')||empty('当前课程尚未整理知识点。'))+'</section>';
views.point=(c,p)=>{
 if(!c.points.includes(p))return empty('知识点不存在。');
 const m=mastery(c,p);return heading(p,'知识点掌握依据',btn('针对练习','exercise',p,'primary'))+'<section class="box"><div class="bar"><h2>'+esc(p)+'</h2>'+badge(m.label)+'</div><p>'+ (m.n?'掌握估计 '+Math.round(m.m*100)+'% · 最近 '+m.n+' 题，正确 '+m.ok+' 题。':'还没有正式作答。')+'</p><p class="hint">计算方式　(1 + 正确题数) ÷ (2 + 样本数)，最多取 5 题。</p></section><section class="box"><h2>样本依据</h2>'+(m.rows.map(r=>'<div class="listline"><div class="grow"><strong>'+esc(r.q.title)+'</strong><div class="hint">第 '+(r.k+1)+' 题 · '+dateText(r.q.submitted)+'</div></div>'+badge(r.i.chosen===r.i.key?'正确':'答错')+link('看作答','result',r.q.id,'small')+'</div>').join('')||empty('交卷后会显示对应题目。'))+'</section>';
};
function taskLine(t){return '<div class="listline"><div class="grow"><strong>'+esc(t.point)+'</strong><div class="hint">'+esc(t.day||'目标日前无法排入')+' · '+t.minutes+' 分钟</div></div>'+badge(t.state)+link('查看','task',t.id,'small')+'</div>';}
views.plan=c=>heading('复习计划','每日预算 '+c.budget+' 分钟'+(c.target?' · 目标日 '+c.target:''))+
 '<section class="box"><h2>未来七天</h2><div class="week">'+Array.from({length:7},(_,i)=>{const day=localDay(i),used=minutesOn(c,day);return '<div class="day '+(used?'on':'')+'"><small>'+day.slice(5)+'</small><b>'+used+'</b><small>分钟</small></div>';}).join('')+'</div></section><section class="box"><h2>待确认建议 '+mark(1)+'</h2>'+(c.tasks.filter(t=>t.state==='建议中').map(taskLine).join('')||empty('暂时没有待确认建议。'))+'</section><section class="box"><h2>已排入日程</h2>'+(c.tasks.filter(t=>t.state==='已接受').sort((a,b)=>a.day.localeCompare(b.day)).map(taskLine).join('')||empty('接受一条建议后，会出现在这里。'))+'</section><section class="box"><h2>历史任务</h2>'+(c.tasks.filter(t=>['已完成','已忽略'].includes(t.state)).map(taskLine).join('')||empty('尚无已完成或已忽略任务。'))+'</section>';
views.task=(c,id)=>{
 const t=scoped(id,c.tasks);if(!t)return empty('任务不存在。');
 const controls=t.state==='建议中'?btn('接受建议','accept',id,'primary')+btn('改期并接受','reschedule',id)+btn('忽略','ignore',id,'quiet'):t.state==='已接受'?btn('标记完成','complete',id,'primary')+btn('调整日期','reschedule',id):'';
 return heading(t.point+' · 复习任务','当前课程　'+c.name,link('返回计划','plan','','quiet small'))+'<section class="box"><div class="bar"><h2>复习安排</h2>'+badge(t.state)+'</div><p>计划日　'+esc(t.day||'无法排入')+'　／　'+t.minutes+' 分钟</p><p class="note">'+esc(t.reason)+'</p><div class="actions">'+controls+'</div></section><section class="box"><h2>触发依据</h2>'+[...new Set(t.basis)].map(id=>{const q=scoped(id,c.quizzes);return q?'<div class="item">'+link(q.title+' · '+q.items.map((i,k)=>i.point===t.point&&(!t.itemIds||t.itemIds.includes(i.id))?'第 '+(k+1)+' 题':'').filter(Boolean).join('、'),'result',id,'quiet small')+'</div>':'';}).join('')+'</section>';
};
views.account=()=>heading('账号与登录','查看当前浏览器的模拟登录状态。',btn('退出登录','logout','','danger'))+
 '<section class="box"><div class="bar"><h2>'+esc(state.session.name)+'</h2>'+badge('已登录')+'</div><p>访问令牌（AT）　15 分钟有效<br>刷新令牌（RT）　7 天固定期限，续期时轮换<br>本次登录已轮换　'+state.session.rotation+' 次</p><p class="hint">此页演示登录状态变化。真实令牌由服务端签发，正式环境通过 HttpOnly Cookie 管理 RT。</p><div class="actions">'+btn('模拟 AT 到期','expire-at')+btn('发起受保护请求','protected')+btn('模拟 RT 到期','expire-rt')+btn('模拟会话撤销','revoke')+'</div></section><section class="box"><h2>本次演示记录</h2>'+(authLog.map(t=>'<div class="item">'+esc(t)+'</div>').join('')||empty('尚无新事件'))+'</section>';
