'use strict';
const app=document.querySelector('#app'), modal=document.querySelector('#modal');
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const attr=esc;
const navs=[['home','◈','课程首页'],['courses','▦','课程与章节'],['library','▤','资料库'],['chat','◌','学习对话'],['compare','⇄','笔记对照'],['quizzes','☑','个人自测'],['mastery','◒','知识点掌握'],['plan','▥','复习计划'],['account','◎','账号与登录']];
const detailNav={doc:'library',quiz:'quizzes',result:'quizzes',point:'mastery',task:'plan',upload:'library'};
const names=Object.fromEntries(navs.map(([k,g,n])=>[k,n]));
Object.assign(names,{doc:'资料预览',quiz:'完成自测',result:'作答结果',point:'知识点详情',task:'复习任务',upload:'上传资料',login:'登录',register:'注册'});
const annotations={
 login:['学生｜使用演示账号可体验预置的完整课程。','认证｜正式登录返回短期 AT；随机 RT 由同源 HttpOnly、Secure Cookie 承载。此处为本地状态模拟。'],
 register:['私人空间｜登录名兼作显示名，新账号从空课程开始。','演示边界｜这里只注册本地演示账号，请使用虚构的登录信息。'],
 courses:['课程归属｜切换账号只能看到当前学生自己的课程。','章节｜使用展示顺序组织目录。知识点跨章节复用。'],
 home:['总览｜就绪资料、正式作答和待复习任务从当前课程计算。','知识点｜未答过的概念显示未测。'],
 library:['版本｜替换期间继续使用已发布版。','删除｜停用新检索与原件访问，历史对话正文和已展示摘录保留。'],
 upload:['文件｜本地演示仅使用文件名和预设内容，不读取或上传文件字节。','状态｜可以模拟文字提取、OCR 校对或解析失败。'],
 doc:['定位｜引用保存资料、版本和块的位置。替换后旧引用仍指向旧版。','校对｜待核文字可修正或重试，发布新版后才参与检索。'],
 chat:['会话｜一门课程可开多个对话，每轮提问与回答分别保存。','依据｜回答中的编号打开历史版本原文。没有可用资料时提示补充。','编排｜检索、讲解与核验在正式系统由 LangGraph 处理；这里使用本地场景规则。'],
 compare:['双源｜选择同门课程的课件与笔记，对照各自的可定位证据。','覆盖｜只有在选定范围已完整检查时才展示疑似遗漏。'],
 quizzes:['自测｜根据已就绪资料，在当前课程选择知识点和题数。'],
 quiz:['首答｜所有题选完才可交卷。交卷前不展示答案、解析和原文证据。'],
 result:['定版｜同一份测验保留首次成绩。复测生成新卷，计入对应知识点。'],
 mastery:['掌握度｜用每个知识点最近五道不同题的首次作答计算。'],
 point:['计算依据｜M=(1+答对数)/(2+样本数)，未满三题为采样中。连续两错可以触发纠错建议。'],
 plan:['建议｜接受后直接成为任务；手动改期优先于系统刷新。','预算｜当天已接受任务加上本次用时不能超过课程日预算。'],
 task:['依据｜任务可回到触发它的作答。完成任务只改变计划进度。'],
 account:['会话｜AT 短期有效，RT 在当前登录期限内轮换；受保护操作最多续期重试一次。','模拟｜此页可以触发过期和撤销。真实签发、验签、Cookie 以及服务端会话校验由 Java 实现。']
};
let showNotes=false,menuOpen=false,accessUntil=0,authLog=[],timer=0;
let fileMode='全部',searchTerm='',compareChoice=null;
const route=()=>location.hash.slice(1).split('/').map(x=>{try{return decodeURIComponent(x);}catch{return '';}});
function go(view,...keys){if(modal.open)modal.close();menuOpen=false;const dest=[view,...keys].map(encodeURIComponent).join('/');if(location.hash==='#'+dest)render();else location.hash=dest;}
const btn=(label,act,key='',style='')=>`<button type="button" class="btn ${style}" data-act="${act}" data-key="${attr(key)}">${esc(label)}</button>`;
const link=(label,view,key='',style='')=>`<a class="btn ${style}" href="#${view}${key?'/'+encodeURIComponent(key):''}">${esc(label)}</a>`;
function badge(txt){const color=['就绪','已接受','已完成','较稳定','已覆盖'].includes(txt)?'green':['薄弱','需校对','失败','表述冲突','待确认'].includes(txt)?'amber':'indigo';return `<span class="tag ${color}">${esc(txt)}</span>`;}
const empty=t=>`<div class="empty">${esc(t)}</div>`;
const heading=(title,desc='',action='')=>`<header class="head"><div><h1>${esc(title)}</h1>${desc?`<p>${esc(desc)}</p>`:''}</div><div>${action}</div></header>`;
const input=(label,name,type='text',value='',extra='')=>`<label class="field">${esc(label)}<input name="${name}" type="${type}" value="${attr(value)}" ${extra}></label>`;
const select=(label,name,opts,chosen)=>`<label class="field">${esc(label)}<select name="${name}">${opts.map(([v,t])=>`<option value="${attr(v)}" ${v===chosen?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const area=(label,name,value='')=>`<label class="field">${esc(label)}<textarea required name="${name}">${esc(value)}</textarea></label>`;
const form=(id,body,submit)=>`<form data-form="${id}">${body}<div class="err" role="alert"></div><button class="btn primary" type="submit">${esc(submit)}</button></form>`;
const mark=n=>showNotes?`<button type="button" class="dotnote" data-act="note" data-key="${n}" aria-label="查看批注 ${n}">${n}</button>`:'';
function notify(t){clearTimeout(timer);document.querySelector('#status').textContent=t;timer=setTimeout(()=>document.querySelector('#status').textContent='',3200);}
function popup(title,body){modal.classList.remove('drawer');modal.innerHTML=`<div class="bar"><h2>${esc(title)}</h2>${btn('关闭','dismiss','','quiet small')}</div>${body}`;if(!modal.open)modal.showModal();}
function notes(view){return `<aside class="sidehint"><div class="bar"><h2>产品批注</h2>${btn('收起','notes','','quiet small')}</div>${(annotations[view]||[]).map((s,i)=>`<div id="note${i+1}" class="annotation"><b>${i+1}</b>${esc(s)}</div>`).join('')}</aside>`;}
const brand='<span class="brand"><span class="mark" aria-hidden="true"><i></i><i></i></span>知页</span>';
function authView(reg){
  const title=reg?'创建学习账号':'登录学习空间';
  const fields=input('登录名','username','text','',reg?'required minlength="3" maxlength="32" pattern="[a-z0-9_]{3,32}" placeholder="3–32 位小写字母、数字或下划线" autocomplete="off"':'required placeholder="输入演示登录名" autocomplete="off"')+input('密码','password','password','','required minlength="8" maxlength="72" placeholder="至少 8 个字符" autocomplete="off"')+(reg?input('确认密码','confirm','password','','required autocomplete="off"'):'');
  return `<main class="heroauth"><section class="bookside">${brand}<div class="authbody"><h1>课程学习<br>工作台</h1><p>对照课件和自己的笔记，定位原文、检验理解，安排下一次复习。</p><div class="sample"><span class="micro">数据库原理　/　第 12 页</span><p>同一行，再读一次。</p><small>事务与并发控制 · 不可重复读</small></div></div><div class="rings"></div><p class="authfoot">数据库原理　／　示例课程</p></section><section class="authform"><aside class="authnotes">${btn(showNotes?'收起批注':'显示批注','notes','','quiet small')}</aside><div><span class="micro">本地交互原型</span><h1>${title}</h1>${form(reg?'register':'login',fields,reg?'创建账号':'登录')}${reg?'':`<button class="btn wide" data-act="demo">进入示例课程　→</button>`}<p class="gap">${reg?'<a href="#login">已有账号，返回登录</a>':'<a href="#register">注册本地演示账号</a>'}</p><p class="hint gap">仅用于演示，请使用虚构账号。课程操作保存在当前浏览器中。</p>${showNotes?notes(reg?'register':'login'):''}</div></section></main>`;
}
function guard(){
  const s=state.session;
  if(!s)return false;
  if(s.rtUntil<=Date.now()||s.revoked){state.session=null;accessUntil=0;save();notify('登录已失效，请重新登录');return false;}
  if(accessUntil<=Date.now()){accessUntil=Math.min(Date.now()+15*60000,s.rtUntil);s.rotation++;authLog.unshift('续期成功 · 已轮换 RT，业务操作继续');save();}
  return true;
}
function startSession(name){state.session={name,rtUntil:Date.now()+7*86400000,rotation:0};accessUntil=Date.now()+15*60000;authLog=['登录成功 · 已建立独立演示会话'];compareChoice=null;searchTerm='';fileMode='全部';save();go(profile().courses.length?'home':'courses');}
function scoped(id,list){return list.find(x=>x.id===id);}
function render(){
 const [requested='home',id='',ver='',pg='']=route(),v=requested||'home';
 if(!state.session||!guard()){
   const isReg=v==='register';app.innerHTML=authView(isReg);document.title=(isReg?'注册':'登录')+' · 知页';return;
 }
 if(v==='login'||v==='register'){go('home');return;}
 const page=Object.hasOwn(views,v)?v:'home', c=course(), p=profile(), section=detailNav[page]||page;
 const content=(!c&&!['courses','account'].includes(page))?heading('我的学习空间')+empty('先创建一门课程，然后添加资料开始学习。')+link('创建课程','courses') : views[page](c,id,ver,pg);
 app.innerHTML=`<div class="shell ${menuOpen?'menus':''}"><aside class="side">${brand}<div class="sidecourse"><div class="micro">当前课程</div><select id="switchCourse" aria-label="切换课程">${p.courses.length?p.courses.map(x=>`<option value="${attr(x.id)}" ${x===c?'selected':''}>${esc(x.name)}</option>`).join(''):'<option>尚无课程</option>'}</select></div><nav class="nav">${navs.map(([key,g,label])=>`<a href="#${key}" class="${key===section?'on':''}" ${key===section?'aria-current="page"':''}><span class="glyph" aria-hidden="true">${g}</span>${label}</a>`).join('')}</nav><div class="sidebottom person"><span class="avatar">${esc(state.session.name[0].toUpperCase())}</span><div>${esc(state.session.name)}<div class="hint">个人学习空间</div></div></div></aside><div><header class="top"><span>${btn('菜单','menu','','mobilemenu quiet small')} 学习空间　/　${esc(names[page])}</span>${btn(showNotes?'收起批注':'显示批注','notes','','quiet small')}</header><div class="workspace ${showNotes?'withnotes':''}"><main class="main">${content}</main>${showNotes?notes(page):''}</div></div></div>`;
 document.title=names[page]+' · 知页';
}
function dateText(ms){return new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',timeZone:'Asia/Shanghai'}).format(new Date(ms));}
const stateLabels={READY:'就绪',REVIEW:'需校对',FAILED:'失败',QUEUED:'排队中',PARSING:'解析中',INDEXING:'建索引中'};
function refCard(c,r,index=1){
 const d=scoped(r.doc,c.docs);if(!d||d.deleted)return '<span class="note hint">['+index+'] 资料已删除 · '+esc(r.quote)+'</span>';
 return `<button type="button" class="ref" data-act="citation" data-key="${d.id}|${r.no}|${r.page}">[${index}] ${esc(r.title)} · V${r.no} · ${r.kind==='笔记'?'段落':'页'} ${r.page} ↗</button>`;
}
function activeThread(c){return scoped(profile().thread,c.threads)||c.threads[0];}
const views={};
