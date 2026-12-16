'use strict';
const $=s=>document.querySelector(s);
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const I=(name,size=19)=>`<svg aria-hidden="true" height="${size}" width="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths[name]||paths.Wrench}</svg>`;
const pill=s=>`<span class="pill ${colors[s]}">${s}</span>`;
const colors={'Open':'blue','In progress':'amber','Awaiting review':'violet','Verified':'green'};
const states=Object.keys(colors);
const logo=`<div class="logo"><svg width="38" height="38" viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="12" fill="#6047df"/><path d="M30 15A11 11 0 1 0 30 25M30 9v6h-6m-9 5 4 4 7-7" stroke="white" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/></svg>FixAgain <strong>AI</strong></div>`;
const quick=typeof demoApi!=='undefined',modal=$('#modal'),app=$('#app');
let S,admin=false,tab='home',period=7,filter='',place='',query='',timer,draft={},scan,recording,signup=false;
const btn=(text,act,icon='',cls='btn')=>`<button type="button" class="${cls}" data-act="${act}">${icon?I(icon):''}${text}</button>`;
const options=(list,v)=>list.map(x=>`<option ${x===v?'selected':''}>${e(x)}</option>`).join('');
const fullDate=t=>new Date(t*1000).toLocaleString('en-IN',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const age=t=>{let x=Math.max(0,Date.now()/1000-t);return x<60?'Just now':x<3600?Math.floor(x/60)+'m ago':x<86400?Math.floor(x/3600)+'h ago':Math.floor(x/86400)+'d ago'};
const plural=(n,s)=>n+' '+s+(n===1?'':'s');
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',4100)}
async function api(op,d={}){
 if(quick)return demoApi(op,d);
 let response=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...d,op})});
 let data=await response.json();if(!response.ok)throw Error(data.error||'Unable to save changes.');
 return data
}
function fail(error){
 let zone=modal.open?$('#modal .error'):$('#app .error');
 if(zone){zone.textContent=error.message;zone.scrollIntoView({block:'nearest'})}else toast(error.message)
}
function popup(title,body){
 if(recording){recording.abort();recording=null}
 modal.innerHTML=`<div class="modalHead spread"><h2 id="modal-title">${title}</h2><button type="button" class="icon" data-act="close" aria-label="Close">${I('X',22)}</button></div><div class="inside stack">${body}<div class="error" role="alert"></div></div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0
}
modal.onclose=()=>{if(recording){recording.abort();recording=null}};
function empty(title,desc){return `<div class="empty"><span class="square">${I('Inbox',24)}</span><h3>${title}</h3><p>${desc}</p></div>`}
function authPage(){
 app.innerHTML=`<main class="wrap"><div class="auth stack">${logo}<h1>${signup?'Create student account':'Sign in'}</h1>
 <form id="login" class="stack">${signup?'<label>Full name<input required name="name" autocomplete="name" minlength="2" maxlength="60"></label>':''}
 <label>Email<input name="email" autocomplete="email" type="email" required maxlength="120"></label>
 <label>Password<input name="password" type="password" autocomplete="${signup?'new-password':'current-password'}" required minlength="8" maxlength="128" placeholder="8 or more characters"></label>
 <button class="btn">${signup?'Create account':'Sign in'}</button></form>
 <div class="error" role="alert"></div>
 ${btn(signup?'Already registered? Sign in':'Create student account','signup','','text')}
 ${S.demo?`<div class="rule stack"><h3>Try sample accounts</h3><div class="two">${btn('Student','demo:1','GraduationCap','btn secondary')}${btn('Admin','demo:4','Wrench','btn secondary')}</div></div>`:''}
 </div></main>`
}
function header(){
 let roleSwitch=S.demo&&S.user.id<=4;
 return `<header><div class="wrap bar">${logo}<nav class="tabs" aria-label="Main">${[['home','Overview','LayoutDashboard'],['list',admin?'Work orders':'My reports','ClipboardList'],['insights','Insights','ChartNoAxesCombined']].map(([v,l,i])=>btn(l,'tab:'+v,i,tab===v?'active':'')).join('')}</nav>
 <div class="tools">${roleSwitch?`<div class="role" aria-label="Demo role">${btn('Student','demo:1','',!admin?'active':'')}${btn('Admin','demo:4','',admin?'active':'')}</div>`:`<b class="small">${admin?'Admin':'Student'}</b>`}
 <button class="icon" data-act="help" aria-label="Help">${I('CircleHelp',22)}</button>
 <button class="avatar" aria-label="Account" data-act="account">${e(S.user.name.split(/\s+/).map(x=>x[0]).filter(Boolean).filter((_,i,a)=>!i||i===a.length-1).join('').toUpperCase())}</button></div></div></header>`
}
function square(asset){
 let color=({'Water cooler':'blue','Wi-Fi':'violet','Fan':'green','Light':'amber','Air conditioner':'blue','Tap / pipe':'blue','Door / window':'amber','Furniture':'red'})[asset]||'violet';
 return `<span class="square ${color}">${I(config.assets[asset],22)}</span>`
}
function list(rows,wide=false){
 return rows.map(r=>`<button class="row" data-act="detail:${r.id}"><div class="rowTitle">${square(r.asset)}<div><b>${e(r.title)}</b><small class="cut">${wide?'#'+r.id+' · ':''}${e(r.block)} · ${e(r.room)}${r.following?' · Joined':''}</small></div></div>
 ${wide?`<span class="category cut">${e(r.asset)}</span>`:''}${pill(r.status)}<time title="${fullDate(r.created)}">${age(r.created)}</time></button>`).join('')
}
function metrics(){
 return `<section class="metrics">${[['Total reports','ClipboardList','violet',''],['In progress','Wrench','blue','In progress'],['To verify','Clock3','amber','Awaiting review'],['Verified','CircleCheckBig','green','Verified']].map(([name,icon,color,status])=>`<button class="metric" data-act="filter:${status}"><span class="square ${color}">${I(icon,25)}</span><span><small>${name}</small><b>${S.rows.filter(r=>!status||r.status===status).length}</b></span></button>`).join('')}</section>`
}
function plot(){
 const days=Array.from({length:period},(_,i)=>{let d=new Date();d.setDate(d.getDate()-period+1+i);return d});
 const ns=days.map(d=>S.stats.filter(r=>new Date(r.created*1000).toDateString()===d.toDateString()).length);
 const max=Math.max(4,...ns),step=Math.ceil(max/4),w=292,x=i=>24+(w-29)*i/(period-1),y=n=>115-104*n/(4*step);
 let path='M '+x(0)+' '+y(ns[0]);
 ns.slice(1).forEach((n,i)=>{let mid=(x(i)+x(i+1))/2;path+=` C${mid} ${y(ns[i])} ${mid} ${y(n)} ${x(i+1)} ${y(n)}`});
 const title=days.map((d,i)=>d.toDateString()+', '+ns[i]).join('. ');
 return `<div class="spread"><h2>Campus activity</h2><select aria-label="Activity period" id="period"><option value="7">Last 7 days</option><option value="14" ${period===14?'selected':''}>Last 14 days</option></select></div>
 <span class="big">${ns.reduce((p,x)=>p+x,0)}</span><small>reports filed</small>
 <figure><svg aria-label="${title}" role="img" viewBox="0 0 300 143"><defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#8c75ff" stop-opacity=".32"/><stop offset="100%" stop-color="#8871ff" stop-opacity=".025"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<path d="M22 ${y(i*step)}H292" stroke="#e4e5ed" stroke-dasharray="3 4"/><text x="1" y="${y(i*step)+4}" fill="#757a8e" font-size="11">${i*step}</text>`).join('')}
 <path d="${path} V115H24Z" fill="url(#fade)"/><path d="${path}" stroke="#7053e4" fill="none" stroke-width="2.9"/>
 ${ns.map((n,i)=>`<circle cx="${x(i)}" cy="${y(n)}" r="3.4" fill="white" stroke="#7053e4" stroke-width="2"><title>${days[i].toDateString()} · ${plural(n,'report')}</title></circle>${period===7||i%2===1?`<text x="${x(i)}" y="137" text-anchor="middle" font-size="11.5" fill="#626981">${days[i].toLocaleDateString('en-GB',{weekday:'short'})}</text>`:''}`).join('')}</svg></figure>`
}
function repeats(){
 let rows=S.rows.filter(r=>r.prior);
 return `<section class="panel pad"><div class="spread"><h2 class="flex">${I('Repeat2',21)}Recurring issues</h2>${btn('View all','filter:Recurring','','text')}</div>${rows.slice(0,3).map(r=>`<button class="item" data-act="detail:${r.id}">${square(r.asset)}<div><b>${e(r.asset)} · ${e(r.block)}</b><small>Linked to #${r.prior} after repair</small></div></button>`).join('')||'<p class="sub">No repeat reports in this account.</p>'}</section>`
}
function overview(){
 let name=e(S.user.name.split(' ')[0]),review=S.rows.filter(r=>r.status==='Awaiting review'&&r.owner===S.user.id),open=S.rows.filter(r=>r.status==='Open');
 let subtitle=admin?plural(open.length,'open report')+' across campus.':review.length?'You have '+plural(review.length,'repair')+' to verify.':'Report a problem and track your repairs.';
 let subset=S.rows.slice(0,5);
 return `<section class="hero"><div><h1>${admin?'Campus overview':'Welcome back, '+name+'!'}</h1>
 <p>${subtitle}</p><div class="actions">${admin?btn('Review open reports','filter:Open','ClipboardList'):btn('Report an issue','new','Plus')}</div></div></section>
 ${metrics()}<div class="layout"><section class="panel"><div class="heading spread"><h2>Recent reports</h2>${btn('View all','tab:list','','text')}</div>
 ${list(subset)||empty('No reports yet','Use “Report an issue” to get started.')}</section>
 <aside class="sidebar"><section class="panel pad chart">${plot()}</section>${repeats()}</aside></div>`
}
function results(){
 let rows=S.rows.filter(r=>(!filter||(filter==='Recurring'?r.prior:r.status===filter))&&(!place||place===r.block)&&
   [r.title,r.room,r.block,r.label,r.asset,'#'+r.id,r.description].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
 return list(rows,true)||empty('No matching reports','Try a different search or clear the filters.')+`<div class="flex" style="justify-content:center;margin-bottom:22px">${btn('Clear filters','tab:list','','text')}</div>`
}
function reports(){
 return `<div class="spread titlebar"><div><h1>${admin?'Work orders':'My reports'}</h1><p>${admin?'Update a repair and request student verification.':'Track your complaints and verify repairs.'}</p></div>${admin?btn('Export CSV','csv','Download','btn secondary'):btn('Report an issue','new','Plus')}</div>
 <section class="panel wide"><div class="filters"><div class="search">${I('Search')}<input type="search" id="search" aria-label="Search reports" placeholder="Search reports, rooms or IDs" value="${e(query)}"></div>
 <select id="place" aria-label="Filter building"><option value="">All buildings</option>${options(config.blocks,place)}</select>
 <select id="filter" aria-label="Filter status"><option value="">All statuses</option>${options([...states,'Recurring'],filter)}</select></div>
 <div id="results">${results()}</div></section>`
}
function insights(){
 let counts=config.blocks.map(block=>[block,S.stats.filter(r=>r.block===block)]);
 let total=S.stats.length,repeat=S.stats.filter(r=>r.prior).length;
 let peak=Math.max(1,...counts.flatMap(([,rs])=>states.map(s=>rs.filter(r=>r.status===s).length)));
 let groups=Object.keys(config.assets).map(asset=>[asset,S.stats.filter(r=>r.asset===asset).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
 return `<div class="spread titlebar"><div><h1>Campus insights</h1><p>All buildings · ${plural(total,'report')} · ${repeat} repeat${repeat===1?'':'s'} after verified repairs</p></div>
 ${admin?btn('Export CSV','csv','Download','btn secondary'):''}</div>
 <div class="layout"><div class="sidebar" style="grid-template-columns:1fr"><section class="panel pad"><h2>Reports by building</h2><p class="sub">Darker cells show more reports at each stage.</p>
 <div class="heat"><table><thead><tr><th></th><th>Open</th><th>In progress</th><th>To verify</th><th>Verified</th></tr></thead><tbody>
 ${counts.map(([block,rs])=>`<tr><th>${e(block)}</th>${states.map(s=>{let n=rs.filter(r=>r.status===s).length;return `<td style="background:rgba(87,63,208,${.045+.92*n/peak});color:${n/peak>=.62?'white':'#382485'}">${n}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></section>
 <section class="panel pad"><h2>Reports by equipment</h2><p class="sub" style="margin-bottom:18px">Share of all campus reports</p>${groups.map(([g,n])=>`<div class="spread small"><span>${e(g)}</span><b>${n}</b></div><div class="linebar"><div style="width:${100*n/total}%"></div></div>`).join('')||'<p>No equipment reported yet.</p>'}</section></div>
 <aside class="sidebar"><section class="panel pad chart">${plot()}</section>${repeats()}<div class="panel pad"><h2>What counts as a repeat?</h2><p class="sub">A new report for the same building, unit, equipment and issue category within 30 days of verification. A repeat is a reason to inspect the repair.</p></div></aside></div>`
}
function paint(){
 if(!S.user){helper.install();return authPage()}
 admin=S.user.role==='admin';
 const warning=quick?(S.volatile?'Temporary demo · Changes last until you close this page':'Practice data · Saved in this browser only'):S.demo?'Demo workspace · Local SQLite database':'Local workspace · SQLite';
 app.innerHTML=header()+`<main class="wrap">${({home:overview,list:reports,insights})[tab]()}<footer><span>${warning}</span>${btn('How it works','help','CircleHelp','')}</footer></main>`;helper.install()
}
async function refresh(){S=await api('state');paint()}
function navigate(v,f=''){tab=v;filter=f;place=query='';modal.close();paint();window.scrollTo(0,0)}
function account(){
 popup('Account',`<div class="flex"><span class="avatar">${I(admin?'Wrench':'GraduationCap')}</span><div><b>${e(S.user.name)}</b><p>${admin?'Facilities admin':'Student'}</p></div></div>
 ${S.demo?`<div class="rule stack"><h3>Practice accounts</h3><p>Switch roles to try both sides of the repair process.</p>
 <div class="two">${['Aman','Riya','Kabir','Admin'].map((s,i)=>btn(s,'demo:'+(i+1),i===3?'Wrench':'UserRound','btn '+(S.user.id===i+1?'':'secondary'))).join('')}</div></div>`:''}
 ${quick?`<p class="small">This private practice copy uses browser storage. Use sample details only.</p>${btn('Restore sample data','confirmReset','RotateCcw','btn secondary')}`:btn('Sign out','logout','LogOut','btn secondary')}`)
}
function help(){
 popup('How it works',`<div class="stack help">
 <div><h3>1. Report a problem</h3><p>Choose Student, then Report an issue. Enter the exact room or unit. Describe the issue in English, Hinglish or Hindi.</p></div>
 <div><h3>2. Check for another report</h3><p>Try Hostel A, Ground floor, Water cooler and “thanda paani nahi aa raha”. The example matches #1022. Join the report from Riya’s account, or file separately if the fault is different.</p></div>
 <div><h3>3. Record the repair</h3><p>In Admin, open #1022, start work, add a repair note and send it to the student.</p></div>
 <div><h3>4. Verify or reopen</h3><p>As Aman, open the report and confirm the repair or explain what still needs attention. Report the same fault after verification to test repeat detection.</p></div>
 <div class="notice">The model compares text with 108 labelled examples. You can change its suggestion. Sample records are fictional. ${quick?'Changes stay in this browser.':'Local demo accounts share one database.'}</div></div>`)
}
function editor(){
 let d=draft;
 popup('Report an issue',`<form class="stack" id="issue">
 <label>Short title<input required maxlength="80" minlength="3" name="title" value="${e(d.title)}" placeholder="e.g. Water cooler not cooling"></label>
 <div class="two"><label>Building<select name="block" required>${d.block===""?'<option value="">Select building</option>':""}${options(config.blocks,d.block)}</select></label>
 <label>Floor, room or unit<input name="room" required maxlength="60" value="${e(d.room)}" placeholder="Ground floor"></label></div>
 <label>Equipment<select name="asset">${options(Object.keys(config.assets),d.asset)}</select></label>
 <label>What happened?<textarea id="desc" name="description" required minlength="4" maxlength="800" placeholder="Describe the problem in English, Hindi or Hinglish.">${e(d.description)}</textarea></label>
 <div class="spread" style="margin-top:-10px"><button class="text" type="button" data-act="mic" id="mic">${I('Mic',17)}Dictate</button>
 <select id="voice" aria-label="Dictation language" style="width:auto;font-size:.85rem;min-height:32px;padding-top:4px;padding-bottom:4px"><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option></select></div>
 <div class="meta" id="micNote" hidden></div>
 <div id="photoBox">${photoField()}</div><small>Use a photo of the equipment only. Avoid faces and personal details.</small>
 <button class="btn" id="scanBtn">${I('ScanLine')}Check for matches</button></form>`)
}
function photoField(){
 return draft.photo?`<div class="spread"><img alt="Attachment" class="photo" style="height:85px" src="${draft.photo}">${btn('Remove photo','remove','','text')}</div>`:`<label class="filepick">${I('ImagePlus')}Add a photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" id="file"></label>`
}
async function photo(file){
 if(!file)return;
 if(file.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP file under 12 MB.');
 const img=new Image(),src=URL.createObjectURL(file);
 try{
  img.src=src;await img.decode();const canvas=document.createElement('canvas');
  const scale=Math.min(1,1000/Math.max(img.width,img.height));
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  let data=canvas.toDataURL('image/jpeg',.76);
  if(data.length>=600000)data=canvas.toDataURL('image/jpeg',.45);
  if(data.length>=600000)throw Error('Choose a smaller photo.');
  draft.photo=data;$('#photoBox').innerHTML=photoField()
 }finally{URL.revokeObjectURL(src)}
}
function mic(){
 let target=$('#micNote');target.hidden=false;
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){target.textContent='Speech recognition is unavailable in this browser. Type your description instead.';return}
 if(recording){recording.stop();return}
 if(!confirm('Your browser may send voice audio to its speech service. Start dictation?'))return;
 let r=new Speech();recording=r;r.lang=$('#voice').value;
 r.onresult=ev=>{let el=$('#desc');if(el)el.value=(el.value+' '+ev.results[0][0].transcript).trim().slice(0,800);target.textContent='Review your text before submitting.'};
 r.onerror=()=>target.textContent='Dictation unavailable. Check microphone access and internet, or type the description.';
 r.onend=()=>{if(recording===r){recording=null;if($('#mic'))$('#mic').innerHTML=I('Mic')+'Dictate'}};
 target.textContent='Listening…';$('#mic').innerHTML=I('Mic')+'Stop';r.start()
}
async function checkMatch(){
 const {photo,...body}=draft;
 scan=await api('scan',body);
 const {current:c,prior:p}=scan;
 popup('Review your report',`
 <div><h3>${e(draft.title)}</h3><p class="sub">${e(draft.asset)} · ${e(draft.block)} · ${e(draft.room)}</p></div>
 <label>Issue category<select id="category">${options(config.labels,scan.label)}</select><small>${scan.predicted==='Unclassified'?'No strong match. Choose the closest category.':'Model suggestion: '+e(scan.predicted)+' · '+Math.round(scan.score*100)+'% text similarity'}</small></label>
 ${c?`<div class="notice warn"><b>Possible duplicate · #${c.id}</b><p>Same unit, equipment and issue category. Status: ${c.status}. ${c.owned?'You already reported this.':'Join to follow its progress. Your draft and photo will be discarded.'}</p></div>`:''}
 ${p?`<div class="notice"><b>Repeat after repair · #${p.id}</b><p>A similar fault was verified on ${fullDate(p.updated)}. A new report will link to that repair.</p></div>`:''}
 ${!p&&!c?`<div class="notice good">${scan.label==='Unclassified'?'No automatic comparison for an unclassified issue.':'No active match or recent verified repair found for this unit.'}</div>`:''}
 ${c?`<div class="stack">${btn(c.owned?'View my report':'Join existing report',c.owned?'detail:'+c.id:'join','Link2')}${btn('Different fault · submit separately','create','','btn secondary')}</div>`:btn('Submit report','create','Send')}
 ${btn('Edit details','edit','','text')}`)
}
function detail(id,reason=false){
 let r=S.rows.find(x=>x.id===id);
 if(!r)throw Error('This report is not in your account.');
 const owner=r.owner===S.user.id;
 const followUp=admin&&r.status==='In progress',verify=owner&&r.status==='Awaiting review';
 let actions='';
 if(admin&&r.status==='Open')actions=btn('Start work','start:'+id,'Wrench');
 if(followUp||(verify&&reason)){
  actions=`<form class="stack rule" data-id="${id}" id="${followUp?'repair':'reopen'}"><label>${followUp?'Repair note':'What is still wrong?'}<textarea name="note" minlength="3" maxlength="500" required placeholder="${followUp?'What did you repair or replace?':'Describe the remaining issue.'}"></textarea></label>
  <button class="btn">${I(followUp?'Send':'RotateCcw')}${followUp?'Send for verification':'Reopen report'}</button></form>`
 }else if(verify){
  actions=`<div class="notice"><b>Is the problem fixed?</b><p>Check the equipment before confirming.</p></div>
  <div class="actions">${btn('Still broken','reason:'+id,'RotateCcw','btn secondary')}${btn('Verify repair','verify:'+id,'Check')}</div>`
 }else if(admin&&r.status==='Awaiting review')actions='<div class="notice">Waiting for the original student to verify the repair.</div>';
 popup('Report #'+id,`
 <div class="spread">${pill(r.status)}<small>${r.supporters?plural(r.supporters,'follower'):e(r.asset)}</small></div>
 <div><h3>${e(r.title)}</h3><p class="sub">${e(r.block)} · ${e(r.room)} · ${e(r.asset)}</p></div>
 <p style="white-space:pre-wrap">${e(r.description)}</p>
 ${r.photo?`<div id="attachment">${btn('View photo','photo:'+id,'Camera','text')}</div>`:''}
 <div class="notice"><div class="flex">${I('Sparkles')}<b>${e(r.label)}</b><span class="meta">${r.score===-1?'Student selection':r.label==='Unclassified'?'Below threshold':Math.round(r.score*100)+'% text similarity'}</span></div>
 ${r.prior?`<p>Repeat within 30 days of repair #${r.prior}.</p>${S.rows.some(x=>x.id===r.prior)?btn('View previous report','detail:'+r.prior,'History','text'):''}`:''}</div>
 <div class="rule">${r.events.map(x=>`<div class="timeLine">${I(x.action==='Verified'?'CircleCheckBig':'CircleDot',17)}<div><b>${e(x.action)}</b> <small> · ${fullDate(x.at)}</small>${x.note?`<p>${e(x.note)}</p>`:''}</div></div>`).join('')}</div>${actions}`)
}
async function update(op,d){
 let out=await api(op,d);modal.close();await refresh();
 if(['join','create'].includes(op)){draft={};navigate('list')}
 if(['join','create','start'].includes(op))detail(out.id);
 else toast(({repair:'Repair sent to student',verify:'Repair verified',reopen:'Report reopened'})[op])
}
function exportCsv(){
 const keys=['id','block','room','asset','label','status','prior','supporters','created','updated'];
 let quote=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 let lines=[keys.join(','),...S.rows.map(r=>keys.map(k=>quote(['created','updated'].includes(k)?new Date(r[k]*1000).toISOString():r[k])).join(','))];
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='FixAgain-reports.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function action(act){
 let [op,v]=act.split(':'),id=Number(v);
 switch(op){
 case 'close':modal.close();break;
 case 'tab':case 'filter':S=await api('state');return navigate(op==='tab'?v:'list',op==='tab'?'':v);
 case 'demo':case 'logout':case 'reset':S=await api(op,{id});signup=false;return navigate('home');
 case 'confirmReset':return popup('Restore sample data?',`<p>Your changes to this browser demo will be erased. Your Python database is separate.</p><div class="actions">${btn('Cancel','close','','btn secondary')}${btn('Restore samples','reset','','btn danger')}</div>`);
 case 'signup':signup=!signup;return authPage();
 case 'help':return help();
 case 'account':return account();
 case 'new':draft={};return editor();
 case 'edit':return editor();
 case 'remove':delete draft.photo;$('#photoBox').innerHTML=photoField();break;
 case 'mic':return mic();
 case 'join':return update('join',{...draft,photo:null,id:scan.current.id});
 case 'create':return update('create',{...draft,separate:scan.current?.id});
 case 'photo':{let {photo}=await api('photo',{id});if(photo&&$('#attachment')){let img=new Image();img.alt='Equipment photo';img.className='photo';img.src=photo;$('#attachment').replaceChildren(img)}break}
 case 'detail':return detail(id);
 case 'reason':return detail(id,true);
 case 'start':case 'verify':return update(op,{id});
 case 'csv':return exportCsv()
 }
}
async function guard(node,fn){
 if(node?.disabled)return;
 if(node)node.disabled=true;
 try{await fn()}catch(err){fail(err)}finally{if(node)node.disabled=false}
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-act]');if(b)guard(b,()=>action(b.dataset.act))
});
document.addEventListener('submit',ev=>{
 ev.preventDefault();let form=ev.target,d=Object.fromEntries(new FormData(form));
 for(let k in d)if(k!=='password')d[k]=d[k].trim();
 guard(ev.submitter,async()=>{
   if(form.id==='login'){S=await api(signup?'signup':'login',d);signup=false;return navigate('home')}
   if(form.id==='issue'){
     if(d.title.length<3||!d.room||d.description.length<4)throw Error('Add a title, a unit and a short description.');
     draft={photo:draft.photo,...d};return checkMatch()
   }
   return update(form.id,{...d,id:+form.dataset.id})
 })
});
document.addEventListener('input',ev=>{if(ev.target.id==='search'){query=ev.target.value;$('#results').innerHTML=results()}});
document.addEventListener('change',async ev=>{
 let t=ev.target;
 try{
  if(t.id==='period'){period=Number(t.value);$('.chart').innerHTML=plot()}
  if(t.id==='filter'||t.id==='place'){filter=$('#filter').value;place=$('#place').value;$('#results').innerHTML=results()}
  if(t.id==='file'){let b=$('#scanBtn');b.disabled=true;try{await photo(t.files[0])}finally{b.disabled=false}}
  if(t.id==='category'){draft.category=t.value;await checkMatch()}
 }catch(err){fail(err)}
});
async function boot(){
 try{S=await api('state');paint()}catch(err){app.innerHTML='<div class="loading">Unable to load FixAgain. Refresh once or reopen the launcher.</div>';fail(err)}
}
boot()
