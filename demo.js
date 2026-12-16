// Self-contained, single-browser practice edition. No records are sent to a server.
const demoApi=(()=>{
 const examples=training;
 const tokens=text=>text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+/g)||[];
 const norm=text=>tokens(text).join('');
 function features(txt){
   let out=new Map();
   function add(k,n){out.set(k,(out.get(k)||0)+n)}
   for(let word of tokens(txt)){
     if('the is on from a to in hai aa hai raha rahi se me hai ka ki है आ रहा रही से के'.split(' ').includes(word))continue;
     add('w:'+word,2);word='^'+word+'$';
     for(let j=0;j<word.length-2;j++)add(word.slice(j,j+3),1)
   }
   return out
 }
 const df=new Map(),train=[];
 for(let [label,lines] of Object.entries(examples))for(let t of lines){
    let f=features(t);train.push([label,f]); for(let k of f.keys())df.set(k,(df.get(k)||0)+1)
 }
 function vector(f){
   let sq=0;
   for(let [k,x] of f){x*=df.has(k)?1+Math.log((train.length+1)/(df.get(k)+1)):4;sq+=x*x;f.set(k,x)}
   for(let [k,x] of f)f.set(k,x/Math.sqrt(sq));
   return f
 }
 train.forEach(([,f])=>vector(f))
 function predict(text){
   let label='',score=0,q=vector(features(text));
   for(let [l,f] of train){
     let s=0;for(let [k,x] of f)s+=x*(q.get(k)||0);
     if(s>score){label=l;score=s}
   }
   return {predicted:score>=.23?label:'Unclassified',score:+score.toFixed(4)}
 }
 const now=()=>Math.floor(Date.now()/1000);
 const people=['','Aman Singh','Riya Sharma','Kabir Das','Facilities'];
 function initial(){
   return config.seed.map((r,i)=>{
     let {predicted:label,score}=predict(r.description);
     let created=now()-r.age*3600,n=['Open','In progress','Awaiting review','Verified'].indexOf(r.status);
     let events=['Reported','Work started','Repair submitted','Verified'].slice(0,n+1)
       .map((action,j)=>({action,at:created+7200*j,note:j===2?r.fix:''}));
     return {...r,id:i+1001,label,score,created,updated:created+n*7200,events,followers:[]}
   }).reverse()
 }
 let uid=1,volatile=false;
 let local=initial(),storage;
 const ready=new Promise(resolve=>{
   try{
     let open=indexedDB.open('fixagain_class_v1',1);
     open.onupgradeneeded=()=>open.result.createObjectStore('practice');
     open.onerror=()=>{volatile=true;resolve()};
     open.onsuccess=()=>{storage=open.result;resolve()};
   }catch{volatile=true;resolve()}
 });
 function stored(put){
    if(volatile)return Promise.resolve(structuredClone(local));
    return new Promise((ok,fail)=>{
     let t=storage.transaction('practice',put?'readwrite':'readonly');
     let req=put?t.objectStore('practice').put(put,'data'):t.objectStore('practice').get('data');
     t.oncomplete=()=>ok(req.result);
     t.onabort=()=>fail(new Error('Browser storage unavailable. Free up space and try again.'))
    })
 }
 async function save(rows){if(volatile)local=rows;else await stored(rows)}
 function scan(rows,d){
   let {score,predicted}=predict(d.description),label=d.category||predicted;
   if(!norm(d.room))throw Error('Enter the room number or floor.');
   const matches=rows.filter(r=>label!=='Unclassified'&&r.label===label&&r.block===d.block&&norm(r.room)===norm(d.room)&&r.asset===d.asset);
   const summary=r=>r?{id:r.id,status:r.status,updated:r.updated,owned:r.owner===uid}:null;
   return {score,predicted,label,current:summary(matches.find(r=>r.status!=='Verified')),
     prior:summary(matches.filter(r=>r.status==='Verified'&&now()-r.updated<=2592000).sort((a,b)=>b.updated-a.updated)[0])}
 }
 async function execute(op,d={}){
   await ready;
   let rows=await stored();
   if(!rows){rows=local;await save(rows)}
   if(op==='demo')uid=d.id;
   if(op==='reset'){rows=initial();uid=1;await save(rows)}
   const admin=uid===4,user={id:uid,name:people[uid],role:admin?'admin':'student'};
   if(['demo','state','reset'].includes(op)){
     return {demo:true,user,volatile,stats:rows.map(({created,updated,block,asset,status,prior})=>({created,updated,block,asset,status,prior})),
      rows:rows.filter(r=>admin||r.owner===uid||r.followers.includes(uid)).map(r=>{
        let own=admin||r.owner===uid;
        return {...r,photo:own&&!!r.photo,supporters:r.followers.length,following:r.followers.includes(uid),
         description:own?r.description:'You joined this issue. Only the original reporter can verify the repair.'}
      })}
   }
   let r=rows.find(r=>r.id===d.id);
   if(op==='photo')return {photo:r.photo};
   if(['scan','join','create'].includes(op)){
     if(admin)throw Error('Use a student account.');
     let s=scan(rows,d);
     if(op==='scan')return s;
     if(op==='join'){
       if(s.current?.id!==d.id)throw Error('Match changed. Check again.');
       if(!s.current.owned&&!r.followers.includes(uid))r.followers.push(uid)
     }else{
       if(s.current&&s.current.id!==d.separate)throw Error('Check for matches again first.');
       let at=now();
       r={...d,owner:uid,id:(rows[0]?.id||1000)+1,label:s.label,score:s.label===s.predicted?s.score:-1,
         created:at,updated:at,prior:s.prior?.id||null,status:'Open',events:[{action:'Reported',at,note:''}],followers:[]};
       rows.unshift(r)
     }
   }else{
     let [role,from,to,action]=({start:[true,'Open','In progress','Work started'],repair:[true,'In progress','Awaiting review','Repair submitted'],
       verify:[false,'Awaiting review','Verified','Verified'],reopen:[false,'Awaiting review','Open','Reopened']})[op]||[];
     if(!r||r.status!==from||admin!==role||(!admin&&r.owner!==uid))throw Error('Report changed. Refresh and try again.');
     if(['reopen','repair'].includes(op)&&!(d.note?.trim().length>=3))throw Error('Please add a note.');
     r.updated=now();r.status=to;r.events.push({action,at:r.updated,note:d.note||''})
   }
   await save(rows);
   return {id:r.id}
 }
 return (op,d)=>navigator.locks?.request?navigator.locks.request('fixagain',()=>execute(op,d)):execute(op,d)
})();
