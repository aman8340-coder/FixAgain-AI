// A domain chatbot. It reads only the active user's visible reports.
// No generative API, no stored conversations and no submission from chat.
const helper=(()=>{
 let owner=null,lines=[],open=false,prepared=null;
 const botIcon='<svg viewBox="0 0 28 28" width="25" height="25" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M4 11Q4 7 8 7H20Q24 7 24 11V18Q24 22 20 22H12L6 26V22Q4 22 4 18Z"/><path d="M14 7V3" stroke-linecap="round"/><circle cx="14" cy="3" r="1"/><path d="M10 13V15M18 13V15" stroke-width="2.7" stroke-linecap="round"/></svg>';
 const lang=t=>/[\u0900-\u097f]/.test(t)?2:/\b(kya|hai|ka|ki|ke|mera|meri|mujhe|kr[oau]|karo|batao|btao|kaise|nahi|nhi|pani|paani|thanda|garam|kab|chahiye|khara[bv]|dikhao|bhai|chal|raha|aaya|karna|kro|band|pankha|kaam|awaz|toot|gaya|hua|h|rha|nhi|smjh)\b/.test(t)?1:0;
 function answer(input,user,rows){
   const q=input.toLowerCase().trim().replace(/[०-९]/g,n=>String(n.charCodeAt(0)-2406));
   const l=lang(q),say=(...s)=>s[l],staff=user.role==='admin';
   const offer=(msg,acts=[])=>({msg,acts});
   const one=(r)=>['#'+r.id+' · '+r.title,'detail:'+r.id];
   const status=r=>{
     const latest=r.events.at(-1);
     const next={
      'Open':staff?'Start work on this report.':say('Staff have not started work yet.','Abhi staff ne kaam shuru nahi kiya.','अभी काम शुरू नहीं हुआ है।'),
      'In progress':staff?'Add a repair note when finished.':say('The maintenance team is working on it.','Team is par kaam kar rahi hai.','टीम इस पर काम कर रही है।'),
      'Awaiting review':r.owner===user.id?say('Check the repair. Choose Verify repair or Still broken.','Check karo aur Verify repair ya Still broken chuno.','मरम्मत देखकर Verify repair या Still broken चुनें।'):say('The original reporter needs to verify the repair.','Original student ko repair verify karni hai.','रिपोर्ट करने वाले छात्र को मरम्मत जाँचनी है।'),
      'Verified':say('The reporter confirmed the repair.','Student ne repair confirm kar di hai.','छात्र ने मरम्मत की पुष्टि की है।')
     };
     return offer('#'+r.id+' · '+r.title+'\n'+r.block+' · '+r.room+'\n'+r.status+' · '+age(r.updated)+'\n'+next[r.status]+(latest.note?'\n'+latest.note:'')+(r.prior?'\n'+say('Previous repair','Pichhli repair','पिछली मरम्मत')+' #'+r.prior:''),[one(r)])
   };
   const id=q.match(/#\s*(\d+)|(?:report|complaint|ticket|शिकायत|रिपोर्ट)\s*(?:no\.?|id|number)?\s*(\d+)/)||q.match(/\b(\d{4,})\b/);
   if(id){
     let r=rows.find(r=>r.id===+(id[1]||id[2]));
     return r?status(r):offer(say('That ID is not in your visible reports. Check the number or switch to the correct account.','Is account mein ye report nahi mili. ID ya account check karo.','इस खाते में यह रिपोर्ट नहीं मिली। नंबर या खाता जाँचें।'),[['View reports','tab:list']])
   }
   if(/(repeat|recurr|dobara|baar baar|phir se|बार बार|दोबारा)/.test(q)){
     let rs=rows.filter(r=>r.prior);
     return offer(say('Repeat reports in this account: ','Is account mein repeat complaints: ','इस खाते में दोबारा आई शिकायतें: ')+rs.length+'. '+say('A similar fault returned within 30 days of verification.','Verification ke 30 din ke andar same unit par fault phir aaya.','मरम्मत के 30 दिन के अंदर वही दिक्कत फिर आई।'),rs.slice(0,3).map(one))
   }
   if(/(duplicate|join|डुप्लीकेट)/.test(q))return offer(say('Use the same building, room and equipment. Check for matches, then choose Join existing report if it is the same fault.','Same building, room aur equipment select karo. Check for matches ke baad Join existing report chuno.','वही जगह और उपकरण चुनें। Check for matches के बाद Join existing report चुनें।'),staff?[]:[['Report an issue','new']]);
   if(/(verif|reopen|still broken|फिर खोल|जाँच|मरम्मत)/.test(q)){
     const list=rows.filter(r=>r.status==='Awaiting review'&&(staff||r.owner===user.id));
     return offer((staff?'The original student verifies the repair. ':say('Check the repair before choosing Verify repair. If it failed, use Still broken and add a reason.','Theek hai to Verify repair dabao. Problem hai to Still broken dabakar reason likho.','ठीक हो गया है तो Verify repair दबाएँ। समस्या है तो Still broken चुनकर कारण लिखें।'))+'\n'+say('Awaiting review','Review pending','जाँच बाकी')+': '+list.length,list.slice(0,3).map(one))
   }
   const asset=[[/cooler|कूलर|dispenser/,'Water cooler'],[/wifi|wi-fi|internet|router|नेट|वाईफाई/,'Wi-Fi'],[/fan|pankha|पंखा/,'Fan'],[/\bac\b|conditioner|एसी/,'Air conditioner'],[/light|bulb|लाइट/,'Light'],[/tap|nal |pipe|नल|लीक/,'Tap / pipe'],[/chair|desk|kursi|कुर्सी|table/,'Furniture'],[/projector|प्रोजेक्टर/,'Projector'],[/toilet|washroom|bathroom|drain/,'Washroom'],[/door|window|दरवाजा/,'Door / window'],[/socket|switch/,'Power socket'],[/dustbin|clean|garbage|सफाई/,'Housekeeping'],[/paani|pani|water|पानी/,'Water cooler']].find(([rx])=>rx.test(q))?.[1];
   if(/(status|pending|my reports|my complaints|meri complaint|मेरी शिकायत|स्थिति|स्टेटस|track|open reports|queue|kitn|कितन)/.test(q)){
     let rs=rows.filter(r=>!asset||asset===r.asset);
     if(/pending|open reports|queue|बाकी/.test(q))rs=rs.filter(r=>r.status!=='Verified');
     if(rs.length===1)return status(rs[0]);
     return offer(say('Matching reports','Aapki matching reports','मिलती शिकायतें')+': '+rs.length+'. '+say('Type an ID like #1022 for details.','Details ke liye ID likho, jaise #1022.','जानकारी के लिए नंबर लिखें, जैसे #1022।'),[...rs.slice(0,3).map(one),['View reports','tab:list']])
   }
   if(staff&&/(repair|start|work|kaam|काम)/.test(q))return offer('Open a work order, select Start work and add the repair note. Send it to the student for verification.',[['Open work orders','filter:Open']]);
   if(/(photo|image|फोटो)/.test(q))return offer(say('Use Add a photo in the report form. Choose one JPG, PNG or WebP under 12 MB. Avoid faces.','Report form mein Add a photo chuno. 12 MB se chhoti JPG, PNG ya WebP lagao.','फॉर्म में Add a photo चुनें। 12 MB से छोटी JPG, PNG या WebP लगाएँ।'),staff?[]:[['Report an issue','new']]);
   if(asset||/(new report|file|raise|complaint|report an issue|issue|kharab|शिकायत|खराब|दिक्कत)/.test(q)){
     if(staff)return offer('Students file reports. As admin, you can search and update work orders.',[['Find a work order','tab:list']]);
     if(!asset)return offer(say('Describe the equipment and room, or open the form. Example: Hostel A room 205 fan making noise.','Equipment aur room batao, jaise Hostel A room 205 fan kharab hai.','कमरा और उपकरण लिखें, जैसे Hostel A room 205 में पंखा खराब है।'),[['Report an issue','new']]);
     let block=config.blocks.find(b=>q.includes(b.toLowerCase()))||(/hostel\s*a|हॉस्टल ए/.test(q)?'Hostel A':/hostel\s*b|हॉस्टल बी/.test(q)?'Hostel B':/library|लाइब्रेरी/.test(q)?'Library':/canteen|cafeteria|कैंटीन/.test(q)?'Cafeteria':'');
     let room=q.match(/(?:room|कमरा|रूम|कमरे)\s*[-:#]?\s*([a-z]?\d+[-a-z]?)/)?.[1];
     room=room?'Room '+room.toUpperCase():/ground floor|ग्राउंड फ्लोर/.test(q)?'Ground floor':'';
     const sample={title:input.slice(0,80),description:input.slice(0,800),asset,block,room};
     return {...offer(say('Draft ready. Check the building, unit and description before you submit.','Draft ready hai. Submit karne se pehle building, room aur details check karo.','ड्राफ्ट तैयार है। भेजने से पहले बिल्डिंग, कमरा और विवरण जाँचें।')+'\n'+[asset,block,room].filter(Boolean).join(' · '),[['Review draft','draft']]),draft:sample}
   }
   return offer(say('I can help with campus complaints. Try “status #1022” or describe a fault.','Main campus complaints mein help karta hoon. “Status #1022” ya apni problem likho.','मैं कैंपस की शिकायतों में मदद करता हूँ। “स्टेटस #1022” या अपनी समस्या लिखें।'),[[staff?'Work orders':'My reports','tab:list'],['How it works','help']])
 }
 function render(){
    let shell=$('#chat');if(!shell)return;
    shell.innerHTML=open?`<section class="chatbox" aria-label="FixAgain chatbot">
     <div class="chatHead spread"><div class="flex">${botIcon}<div><b>FixAgain Assistant</b><div>English · Hinglish · हिन्दी</div></div></div><button aria-label="Close chatbot" data-chat="close">${I('X',21)}</button></div>
     <div id="messages" role="log" aria-live="polite">${lines.map((m,i)=>`<div class="bubble ${m.me?'mine':''}">${e(m.msg)}</div>${(m.acts||[]).map(([name,act])=>`<button class="chatLink" data-line="${i}" data-next="${e(act)}">${e(name)}</button>`).join('')}`).join('')}</div>
     <div class="chatPrompts">${(admin?['Open reports','Repeat issues','How to repair?']:['My reports','New report','Verify repair']).map(t=>`<button data-say="${t}">${t}</button>`).join('')}</div>
     <form id="chatForm"><input id="question" aria-label="Message assistant" placeholder="Type here… / Yahan likho" required maxlength="500" autocomplete="off"><button aria-label="Send message">${I('Send',18)}</button></form>
     </section>`:`<button class="chatBtn" data-chat="open" aria-label="Open chatbot">${botIcon}<span>Ask FixAgain</span></button>`;
    if(open){$('#messages').scrollTop=$('#messages').scrollHeight;$('#question').focus({preventScroll:true})}
 }
 function install(){
   if(!S?.user){owner=null;lines=[];open=false;return}
   if(owner!==S.user.id){
    owner=S.user.id;open=false;
    lines=[{msg:'Hi '+S.user.name.split(' ')[0]+'! '+(admin?'Ask about open orders or check a repair by ID.':'Tell me what broke, or ask for your report status.')+'\n\nTry “#1022 ka status kya hai?”'}]
   }
   if(!$('#chat'))app.insertAdjacentHTML('beforeend','<div id="chat"></div>');
   render()
 }
 async function send(txt){
    txt=txt.trim();if(!txt)return;
    const from=owner;lines.push({msg:txt,me:true});render();
    try{
      const fresh=await api('state');
      if(from!==owner)return;
      if(fresh.user?.id!==from){S=fresh;paint();return}
      S=fresh;lines.push(answer(txt,S.user,S.rows))
    }catch{lines.push({msg:'Unable to load reports. Check the connection and try again.'})}
    if(lines.length>32)lines=lines.slice(-32);
    render()
 }
 document.addEventListener('click',ev=>{
   let b=ev.target.closest('#chat button');if(!b)return;
   if(b.dataset.chat){open=b.dataset.chat==='open';render()}
   if(b.dataset.say)send(b.dataset.say);
   if(b.dataset.next){
     let next=b.dataset.next,item=lines[+b.dataset.line];
     open=false;render();
     if(next==='draft'){draft={...item.draft};editor()}else guard(null,()=>action(next))
   }
 });
 document.addEventListener('submit',ev=>{
   if(ev.target.id!=='chatForm')return;ev.preventDefault();ev.stopImmediatePropagation();send($('#question').value)
 },true);
 document.addEventListener('keydown',ev=>{if(open&&ev.key==='Escape'){open=false;render()}});
 return {install,answer}
})();
