(()=>{
'use strict';
const AREAS={
 job:{label:'Job',icon:'💻',color:'#6955da',rep:'Ship one work deliverable',cue:'Pick a concrete output for one focus block.',prompt:'Help me choose a 25-minute work deliverable.'},
 business:{label:'Business',icon:'🚀',color:'#e57838',rep:'Follow up with one warm lead',cue:'Make the next step easy to answer.',prompt:'Help me pick the best next move for my client pipeline.'},
 marriage:{label:'Marriage',icon:'💛',color:'#d35881',rep:'Make time for a real check-in',cue:'Ask one thoughtful question and listen.',prompt:'Suggest one small, thoughtful action for my marriage today.'},
 finances:{label:'Finances',icon:'💰',color:'#37a679',rep:'Check today’s spending',cue:'Record one transaction or review your weekly plan.',prompt:'Help me make a 10-minute budget check-in.'},
 habits:{label:'Habits',icon:'🌱',color:'#4b92d7',rep:'Move for ten minutes',cue:'A short walk counts.',prompt:'Make my next habit easier to start.'}
};
const OUTFITS={
 original:{name:'Trailgreen',icon:'✦',cost:0},
 ember:{name:'Ember',icon:'☀',cost:25},
 aurora:{name:'Aurora',icon:'☾',cost:60},
 royal:{name:'Royal',icon:'♛',cost:100}
};
const MILESTONES=[
 {id:'first',name:'First Steps',icon:'✦',description:'Complete your first rep',coins:10,ready:()=>activeSet().size>0},
 {id:'level',name:'Trailblazer',icon:'⚑',description:'Reach level 2',coins:20,ready:()=>level()>=2},
 {id:'streak',name:'Steady Flame',icon:'🔥',description:'Build a 3-day streak',coins:30,ready:()=>streak()>=3},
 {id:'areas',name:'Well Rounded',icon:'◈',description:'Complete a rep in all five life areas',coins:40,ready:()=>Object.keys(AREAS).every(area=>S.history.some(entry=>entry.area===area))}
];
const $=s=>document.querySelector(s), esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateShift=(n,d=new Date())=>{let x=new Date(d);x.setDate(x.getDate()+n);return x;};
const clock=d=>new Date(d).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const DAY=()=>dateKey(), GUEST='habiction-state-v2';
const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const starter=()=>Object.keys(AREAS).map((area,i)=>({id:'starter-'+area,area,name:AREAS[area].rep,meta:AREAS[area].cue,xp:20+(i===0?5:0),done:false,frequency:'daily',minutes:area==='job'?25:10}));
const hello={who:'bot',text:'As-salamu alaykum. Pick what you want to work on, or tell me where you’re stuck.'};
const base=()=>({version:3,date:DAY(),name:'Akmal',tasks:starter(),xp:0,history:[],claimed:false,journal:[],ledger:[],messages:[hello],sound:false,haptics:false,notify:false,reminderTime:'08:00',reminderDays:[0,1,2,3,4,5,6],reminderStamp:'',goal:3,focus:{},rewards:{},outfits:['original'],outfit:'original'});
function storageRead(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function normal(raw){
 const b=base();if(!raw||typeof raw!=='object')return b;
 const t=Object.assign(b,raw);delete t.key;delete t.calendar;delete t.memory;
 t.tasks=(Array.isArray(raw.tasks)?raw.tasks:starter()).filter(x=>x&&typeof x.name==='string').map(x=>({...x,id:String(x.id||id()),area:AREAS[x.area]?x.area:({deep:'job',reset:'job'}[x.id]||'habits'),xp:Math.max(5,Math.min(100,Number(x.xp)||20)),frequency:['daily','weekdays','weekends'].includes(x.frequency)?x.frequency:'daily'}));
 if(!raw.version){for(const n of starter())if(!t.tasks.some(x=>x.area===n.area)&&!t.tasks.some(x=>x.id===n.id))t.tasks.push(n);t.version=3;}
 for(const k of ['history','journal','ledger','messages','reminderDays'])if(!Array.isArray(t[k]))t[k]=base()[k];
 for(const k of ['history','journal','ledger','messages'])t[k]=t[k].filter(x=>x&&typeof x==='object');
 if(!t.focus||typeof t.focus!=='object')t.focus={};
 if(!Number.isFinite(t.xp)||t.xp<0)t.xp=0;
 if(![1,2,3,4,5].includes(t.goal))t.goal=3;
 if(!t.rewards||typeof t.rewards!=='object'||Array.isArray(t.rewards))t.rewards={};
 t.outfits=['original',...Object.keys(OUTFITS).filter(id=>id!=='original'&&Array.isArray(t.outfits)&&t.outfits.includes(id))];
 if(!t.outfits.includes(t.outfit))t.outfit='original';
 resetDay(t);
 return t;
}
function resetDay(s){const d=DAY();if(s.date===d)return false;s.date=d;s.claimed=false;s.tasks.forEach(t=>t.done=false);return true;}
let key=GUEST,S=normal(storageRead(key)),view='today',filter='all',coachArea='habits',apiKey='',remoteAI=false,busy=false,events=[],calNote='',calLoading=false,audio;
let dialog;
function save(){try{localStorage.setItem(key,JSON.stringify(S));return true}catch{announce('Couldn’t save on this device. Check available storage.');return false}}
save();
function due(t){const day=new Date().getDay(),weekend=day===0||day===6;return t.frequency==='weekdays'?!weekend:t.frequency==='weekends'?weekend:true;}
const dueTasks=()=>S.tasks.filter(due);
const wins=()=>dueTasks().filter(t=>t.done).length;
const target=()=>Math.min(S.goal,dueTasks().length);
const level=()=>Math.floor(Math.sqrt(S.xp/100))+1;
const ranks=['First Steps','Trailblazer','Builder','Pathfinder','Steady Flame','Momentum Master'];
const rank=()=>ranks[Math.min(level()-1,ranks.length-1)];
const trail=ranks.map((name,index)=>({at:index**2*100,name:index===0?'Start the trail':name}));
const levelBar=()=>{let l=level(),a=(l-1)**2*100,b=l**2*100;return Math.min(100,Math.round((S.xp-a)/(b-a)*100))};
const activeSet=()=>new Set(S.history.filter(x=>x?.date&&x.kind!=='chest').map(x=>x.date));
function streak(){let seen=activeSet(),n=seen.has(DAY())?0:1,count=0;while(seen.has(dateKey(dateShift(-n)))){n++;count++;}return count;}
const points=()=>S.history.filter(x=>x?.date===DAY()).reduce((a,x)=>a+(Number(x.xp)||0),0);
const hasReward=id=>Object.hasOwn(S.rewards,id);
const coins=()=>Object.values(S.rewards).reduce((total,value)=>total+(Number.isSafeInteger(value)&&value>0?value:0),0)
 -S.outfits.reduce((total,id)=>total+OUTFITS[id].cost,0);
function weeklyQuest(){
 const today=new Date(),monday=dateShift(-((today.getDay()+6)%7),today);
 const days=Array.from({length:7},(_,i)=>dateKey(dateShift(i,monday)));
 const active=activeSet();
 return {id:'week-'+days[0],count:days.filter(day=>active.has(day)&&day<=DAY()).length};
}
function earnReward(id,amount){
 if(hasReward(id))return false;
 S.rewards[id]=amount;
 return true;
}
function claimReward(id){
 if(resetDay(S)){save();render();}
 const week=weeklyQuest(),badge=MILESTONES.find(item=>item.id===id);
 const amount=id===week.id&&week.count>=4?30:badge?.ready()?badge.coins:0;
 if(!amount||!earnReward(id,amount))return;
 save();render();feedback();announce(`+${amount} coins`);
}
function equipOutfit(id){
 if(!Object.hasOwn(OUTFITS,id)||S.outfit===id)return;
 const outfit=OUTFITS[id],owned=S.outfits.includes(id);
 if(!owned&&coins()<outfit.cost)return;
 if(!owned)S.outfits.push(id);
 S.outfit=id;
 save();render();announce(`${outfit.name} equipped`);
}
function pip(outfit=S.outfit){
 return `<div class="pip-scene" aria-hidden="true"><span class="pip-spark">✦</span><div class="mascot pip-${outfit}"><span class="pip-face"></span><span class="pip-mark">${OUTFITS[outfit].icon}</span></div></div>`;
}
function btn(label,action,cls=''){return `<button type="button" class="btn ${cls}" data-act="${esc(action)}">${esc(label)}</button>`;}
function bar(n,label){return `<div class="bar" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="100"><span style="width:${n}%"></span></div>`;}
function lead(title,sub,tag='Your next move'){return `<header class="lead"><div class="eyebrow">${tag}</div><h1>${title}</h1><p class="muted">${sub}</p></header>`;}
function announce(message){const n=document.createElement('div');n.className='toast';n.setAttribute('role','status');n.textContent=message;document.body.append(n);setTimeout(()=>n.remove(),2400);}
function feedback(){
 if(S.haptics)navigator.vibrate?.(35);
 if(S.sound){try{audio=audio||new AudioContext(); audio.resume().catch(()=>{});for(const [i,hz] of [523,659,784].entries()){let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.075;o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.075,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.17)}}catch{}}
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){for(let i=0;i<10;i++){let n=document.createElement('span');n.className='spark';n.textContent=i%2?'✦':'●';n.setAttribute('aria-hidden','true');n.style.setProperty('--sx',Math.cos(i*.7)*100+'px');n.style.setProperty('--sy',Math.sin(i*.7)*95+'px');document.body.append(n);setTimeout(()=>n.remove(),800);}}
}
function toggle(tid){
 if(resetDay(S))save();
 const t=S.tasks.find(t=>t.id===tid);
 if(!t||!due(t))return;
 if(!t.done){let old=level();t.done=true;S.xp+=t.xp;S.history.push({id:t.id,date:DAY(),xp:t.xp,area:t.area,stamp:Date.now()});save();feedback();announce(level()>old?`Level ${level()} unlocked! +${t.xp} XP`:`+${t.xp} XP · ${wins()} rep${wins()===1?'':'s'} today`);}
 else {const k=S.history.findLastIndex(x=>x.id===t.id&&x.date===DAY());if(k>=0)S.xp=Math.max(0,S.xp-(S.history.splice(k,1)[0].xp||0));t.done=false;
  if(S.claimed&&wins()<target()){S.claimed=false;const c=S.history.findLastIndex(x=>x.kind==='chest'&&x.date===DAY());if(c>=0)S.xp=Math.max(0,S.xp-S.history.splice(c,1)[0].xp);}
  save();announce('Completion undone');}
 render();
}
function claim(){
 if(resetDay(S)){save();render();}
 if(!target()||wins()<target()||S.claimed)return;
 S.claimed=true;S.xp+=40;
 S.history.push({id:'chest-'+DAY(),date:DAY(),xp:40,kind:'chest'});
 const bonus=earnReward('chest-'+DAY(),15);
 save();render();feedback();announce(bonus?'Chest opened · +40 XP · +15 coins':'Chest opened · +40 XP');
}
function openDialog(title,content){dialog?.close();dialog?.remove();dialog=document.createElement('dialog');dialog.className='dialog';dialog.setAttribute('aria-labelledby','dialog-title');dialog.innerHTML=`<div class="row"><h2 id="dialog-title">${title}</h2><button class="iconbtn" type="button" data-act="close" aria-label="Close dialog">×</button></div>${content}`;document.body.append(dialog);dialog.showModal();}
const status=(note='',warn=false)=>`<p class="status tiny ${warn?'warning':'muted'}" role="status">${esc(note)}</p>`;
function shell(content){
 const g=window.HabGoogle?.getStatus();
 $('main')?.removeAttribute('aria-busy');
 $('#app').innerHTML=`<main class="shell" id="main"><header class="top row"><div class="brand"><i aria-hidden="true">✦</i> Habiction</div><div class="wrap"><span class="pill" aria-label="${streak()} day streak">🔥 ${streak()}</span><span class="pill hud-xp">${S.xp.toLocaleString()} XP</span><button class="pill hud-coins" data-act="nav:rewards" aria-label="Rewards, ${coins()} coins">● ${coins()}</button><button class="iconbtn" type="button" data-act="settings" aria-label="Account and settings">${g?.connected?'●':'⚙'}</button></div></header>${content}</main><nav class="nav" aria-label="Main navigation">${[['today','Today','⌂'],['areas','Life','◈'],['path','Map','⚑'],['rewards','Rewards','★'],['coach','Coach','✦'],['plan','Plan','▦']].map(([k,name,s])=>`<button data-act="nav:${k}" ${view===k?'aria-current="page"':''}><span aria-hidden="true">${s}</span>${name}</button>`).join('')}</nav>`;
}
function taskLine(t){return `<div class="rep"><button type="button" class="complete" data-act="tick:${esc(t.id)}" aria-pressed="${!!t.done}"><span class="badge" aria-hidden="true">${t.done?'✓':AREAS[t.area].icon}</span><span><span class="name">${esc(t.name)}</span><small>${esc(t.meta||AREAS[t.area].label)}${t.minutes?' · '+esc(t.minutes)+' min':''}</small></span><span class="points">+${t.xp}</span></button><button type="button" class="iconbtn" data-act="edit:${esc(t.id)}" aria-label="Edit ${esc(t.name)}">✎</button></div>`;}
function todayView(){
 const week=weeklyQuest();
 const d=dueTasks(),goal=target(),pct=goal?Math.min(100,Math.round(wins()/goal*100)):0, visible=d.filter(t=>filter==='all'||filter===t.area);const next=d.find(t=>!t.done);
 return `<section class="hero"><div><div class="eyebrow">${new Date().toLocaleDateString('en-LK',{weekday:'long',day:'numeric',month:'short'})} · Level ${level()}</div><h1>Let’s go, ${esc(S.name)}</h1><p>${next?'One useful move beats a perfect plan.':'A good day to rest or plan the next move.'}</p><div class="hero-xp"><div class="row"><span>${rank()}</span><span>${points()} XP today</span></div>${bar(levelBar(),'Level progress')}</div></div>${pip()}</section>
 <div class="quick" aria-label="Quest shortcuts"><button data-act="nav:path"><span aria-hidden="true">⚑</span>Level map</button><button data-act="nav:rewards"><span aria-hidden="true">★</span>Pip’s clubhouse</button><button data-act="reps"><span aria-hidden="true">✓</span>Today’s reps</button></div>
 <section class="card quest" aria-label="Daily quest"><div class="row"><div><div class="eyebrow">Daily quest</div><h2>${S.claimed?'Chest opened!':goal?'Win '+goal+' small rep'+(goal===1?'':'s'):'A lighter day'}</h2></div><div class="quest-number" aria-label="${Math.min(wins(),goal)} of ${goal} reps completed">🎁 ${Math.min(wins(),goal)} / ${goal}</div></div>${bar(pct,'Daily quest progress')}<div class="row"><p class="muted tiny">${S.claimed?'Daily reward collected.':'Open the chest for +40 XP and +15 coins once per day.'}</p>${!S.claimed&&goal&&pct===100?btn('Open chest','claim'):''}</div></section>
 <section class="card weekly"><div class="row"><div><div class="eyebrow">Weekly challenge</div><h2>Show up on 4 days</h2></div><span class="pill">${Math.min(week.count,4)} / 4 days</span></div>${bar(Math.min(week.count/4,1)*100,'Weekly challenge progress')}<div class="row"><p class="muted tiny">Resets Monday · 30 coins</p>${hasReward(week.id)?'<span class="pill earned">Claimed</span>':week.count>=4?btn('Claim','reward:'+week.id,'gold'):''}</div></section>
 <div class="category-scroll" aria-label="Filter today’s quests">${[['all','All'],...Object.entries(AREAS).map(([k,a])=>[k,a.icon+' '+a.label])].map(([k,n])=>`<button class="chip ${k===filter?'on':''}" aria-pressed="${k===filter}" data-act="filter:${k}">${n}</button>`).join('')}</div>
 <section class="card" id="today-reps"><div class="row"><h2>Today’s reps</h2>${btn('+ Add','add','alt')}</div><div class="list">${visible.length?visible.map(taskLine).join(''):'<p class="muted">No reps scheduled in this area today.</p>'}</div></section>`;
}
function money(n){return new Intl.NumberFormat('en-LK',{style:'currency',currency:'LKR',maximumFractionDigits:2}).format(Number(n)||0);}
function areasView(){const month=DAY().slice(0,7),entries=S.ledger.filter(x=>x.date?.startsWith(month));const income=entries.filter(x=>x.type==='income').reduce((s,x)=>s+x.amount,0);const out=entries.filter(x=>x.type==='expense').reduce((s,x)=>s+x.amount,0);
 return lead('Your life board','Give each part of life its own next move. Your entries stay in this browser.','Five areas')+`<div class="cards">${Object.entries(AREAS).map(([k,a])=>{const list=S.tasks.filter(t=>t.area===k);const count=list.filter(t=>t.done&&due(t)).length;return `<article class="card area" style="--area:${a.color}"><div class="row"><h2>${a.icon} ${a.label}</h2></div><span class="metric tiny">${count} / ${list.filter(due).length} today</span><p class="muted">${esc(S.focus[k]||a.cue)}</p><div class="wrap">${btn('Open reps','area:'+k,'alt')}${btn('Set focus','focus:'+k,'soft')}</div></article>`;}).join('')}</div><section class="card quest"><div class="row"><div><div class="eyebrow">LKR · THIS MONTH</div><h2>Money log</h2></div>${btn('+ Entry','ledger','alt')}</div><div class="wrap"><span class="pill">In ${money(income)}</span><span class="pill">Out ${money(out)}</span><span class="pill">Net ${money(income-out)}</span></div><p class="muted tiny">Stored on this browser, not linked to your bank. Avoid account numbers or sensitive details.</p>${S.ledger.slice(-5).reverse().map(x=>`<div class="event row"><span>${esc(x.label)} <small class="muted">${esc(x.date)}</small></span><strong>${x.type==='income'?'+':'−'}${money(x.amount)}</strong></div>`).join('')}</section>`;
}
function pathView(){
 const week=Array.from({length:7},(_,i)=>dateShift(i-6)),used=activeSet();
 const next=trail.find(n=>n.at>S.xp);
 return lead('Your trail','Build a rhythm you can return to. A missed day doesn’t take away earned XP.','Progress')+
 `<div class="stack"><section class="card"><div class="row"><h2>Last 7 days</h2><span class="pill">${week.filter(d=>used.has(dateKey(d))).length} active</span></div><div class="wrap" style="margin-top:13px">${week.map(d=>`<span class="pill" title="${dateKey(d)}">${d.toLocaleDateString('en',{weekday:'short'})} ${used.has(dateKey(d))?'✓':'·'}</span>`).join('')}</div></section><section class="card"><div class="row"><h2>Level trail</h2><span class="pill">${next?next.at-S.xp+' XP to next':'Trail cleared'}</span></div><ol class="timeline">${trail.map(n=>{
 const done=n.at<=S.xp,current=next===n;
 return `<li class="node ${done?'done':current?'next':''}" ${current?'aria-current="step"':''}><button class="node-button" data-act="checkpoint:${n.at}"><span class="node-medal" aria-hidden="true">${done?'✓':current?'⚑':'◇'}</span><span class="node-copy"><strong>${n.name}</strong><span>${n.at.toLocaleString()} XP · ${done?'Reached':current?'Up next':'Locked'}</span></span></button></li>`;
 }).join('')}</ol></section><section class="card"><div class="eyebrow">A gentle anchor</div><h2>Small deeds, done regularly</h2><p class="muted">XP only tracks your reps. It does not measure iman, worship, or your worth.</p><a href="https://sunnah.com/bukhari:6464" target="_blank" rel="noopener noreferrer">Sahih al-Bukhari 6464</a></section><section class="card stack"><div class="row"><h2>Private journal</h2>${btn('+ Entry','journal','alt')}</div>${S.journal.slice(-4).reverse().map(j=>`<div class="event"><strong>${esc(j.title)}</strong> <small class="muted">${esc(j.date)}</small><p>${esc(j.text)}</p></div>`).join('')||'<p class="muted">A few honest sentences are enough.</p>'}</section></div>`;
}
function rewardsView(){
 return `<section class="hero reward-hero"><div><div class="eyebrow">Rewards</div><h1>Pip’s clubhouse</h1><p>Level ${level()} · ${coins()} coins</p></div>${pip()}</section>
 <div class="stack reward-sections"><section class="card stack"><h2>Outfit shop</h2><p class="muted">Earn coins from quests and badges to dress up Pip.</p><div class="cards shop-grid">${Object.entries(OUTFITS).map(([id,outfit])=>{
  const equipped=S.outfit===id,owned=S.outfits.includes(id);
  return `<article class="shop-item">${pip(id)}<h3>${outfit.name}</h3><button class="btn ${owned?'alt':'gold'}" data-act="equip:${id}" aria-label="${equipped?outfit.name+' equipped':owned?'Equip '+outfit.name:'Buy '+outfit.name+' for '+outfit.cost+' coins'}" ${equipped||(!owned&&coins()<outfit.cost)?'disabled':''}>${equipped?'Equipped':owned?'Equip':outfit.cost+' coins'}</button></article>`;
 }).join('')}</div></section>
 <section class="card stack"><h2>Achievement badges</h2><div class="stack">${MILESTONES.map(badge=>`<article class="achievement"><span class="badge" aria-hidden="true">${badge.icon}</span><div><h3>${badge.name}</h3><p class="muted tiny">${badge.description} · ${badge.coins} coins</p></div>${hasReward(badge.id)?'<span class="pill earned">Claimed</span>':badge.ready()?btn('Claim '+badge.coins+' coins','reward:'+badge.id,'gold'):'<span class="pill">Locked</span>'}</article>`).join('')}</div></section></div>`;
}
function coachView(){return lead('Coach','Think it through, then walk away with one clear next move.','A useful conversation')+`<div class="stack"><section class="card"><div class="row"><h2>What’s on your mind?</h2><span class="pill">${remoteAI&&apiKey?'Groq enabled':'Local coach'}</span></div><div class="category-scroll" aria-label="Coach topic">${Object.entries(AREAS).map(([k,a])=>`<button class="chip ${coachArea===k?'on':''}" aria-pressed="${coachArea===k}" data-act="coacharea:${k}">${a.label}</button>`).join('')}</div><div class="chat" role="log" aria-label="Coach conversation">${S.messages.slice(-18).map(m=>`<div class="bubble ${m.who==='me'?'me':''}">${esc(m.text)}${m.mode&&m.who!=='me'?`<small class="muted" style="display:block;margin-top:5px">${m.mode==='ai'?'Groq AI':m.mode==='offline'?'Local · provider unavailable':'Local'}</small>`:''}</div>`).join('')}${busy?'<div class="bubble">Thinking…</div>':''}</div><form class="chat-form" data-form="chat"><input id="chatmsg" name="question" aria-label="Message to your coach" placeholder="Tell me what feels stuck" maxlength="1500" required autocomplete="off"><button class="btn" ${busy?'disabled':''}>Send</button></form></section><section class="card stack"><h2>Try a prompt</h2><div class="wrap">${btn(AREAS[coachArea].prompt,'suggest','alt')}${btn('Make it a 5-minute move','short','soft')}</div><p class="muted tiny">Without Groq this is a rules-based coach. Optional Groq sends your typed message and eligible recent chat turns, never your journal, calendar, finances, or task list.</p></section></div>`;}
function planView(){
 const g=window.HabGoogle?.getStatus();const dat=new Date();dat.setMinutes(Math.ceil((dat.getMinutes()+30)/15)*15,0,0);const formDate=dateKey(dat)+'T'+String(dat.getHours()).padStart(2,'0')+':'+String(dat.getMinutes()).padStart(2,'0');
 const cal=g?.connected?`<p class="muted tiny">Signed in to Google. Events are read from your primary calendar and aren’t saved here.</p>${btn(calLoading?'Loading…':'Refresh my next 7 days','refresh','alt')}`:`<p class="muted">${g?.configured?'Sign in to see your upcoming events. Calendar permission is separate from login.':'Google needs a public OAuth client ID before you can sign in.'}</p>${btn(g?.configured?'Sign in with Google':'Open Google setup',g?.configured?'signin':'settings','alt')}`;
 return lead('Make time for it','Set a gentle cue, or use your real calendar to protect time for what matters.','Plan & reminders')+`<div class="stack"><section class="card stack"><h2>Daily check-in</h2><form class="form" data-form="reminder"><label>Time on this device<input type="time" name="time" value="${esc(S.reminderTime)}" required></label><label class="inlinecheck"><input type="checkbox" name="enabled" ${S.notify?'checked':''}>Enable browser reminders</label><div class="wrap"><button class="btn">Save reminder</button>${btn('Send test','testnotify','soft')}</div></form><p class="muted tiny">Browser reminders run while Habiction is open. For an alert when it’s closed, add a Google Calendar reminder below and enable Calendar notifications on your phone.</p></section><section class="card stack"><h2>Google Calendar</h2><div>${cal}</div>${status(calNote)}${g?.connected?events.map(e=>`<div class="event"><strong>${esc(e.title)}</strong><p class="muted tiny">${esc(e.allDay?e.start:new Date(e.start).toLocaleString())}</p></div>`).join(''):''}</section><section class="card stack"><h2>Protect a focus block</h2><form class="form" data-form="calendar"><label>Start time on this device<input type="datetime-local" data-keep name="start" required value="${formDate}"></label><label>Remind me before<select name="minutes"><option value="5">5 minutes</option><option value="10" selected>10 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option></select></label><label class="inlinecheck"><input type="checkbox" name="repeat">Repeat daily in my calendar</label><div class="wrap"><button class="btn" ${g?.connected?'':'disabled'}>Add to Google Calendar</button><button type="submit" class="btn soft" name="download" value="1" formnovalidate>Download .ics</button></div></form><p class="muted tiny">Creates a private 15-minute event called “Personal check-in.” No habit names or private notes go to Google. Check your calendar’s notification settings after importing an .ics file.</p></section></div>`;
}
function settings(){
 const g=window.HabGoogle?.getStatus();const cfg=window.HabGoogle?.getClientId()||'';
 openDialog('Settings',`<form class="form" data-form="settings"><label>Display name<input name="name" value="${esc(S.name)}" maxlength="32" required></label><label>Daily quest goal<select name="goal">${[1,2,3,4,5].map(n=>`<option ${n===S.goal?'selected':''}>${n}</option>`).join('')}</select></label><div class="pair"><label class="inlinecheck"><input type="checkbox" name="sound" ${S.sound?'checked':''}>Reward sounds</label><label class="inlinecheck"><input type="checkbox" name="haptics" ${S.haptics?'checked':''}>Haptics</label></div><label>Google OAuth Web client ID<input name="client" inputmode="url" placeholder="…apps.googleusercontent.com" autocomplete="off" value="${esc(cfg)}"></label><p class="muted tiny">A public client ID, not a password or secret. Set up the exact GitHub Pages origin in your Google Cloud project.</p><label>Groq API key for this session only<input type="password" name="groq" autocomplete="off" placeholder="gsk_…" value="${esc(apiKey)}"></label><label class="inlinecheck"><input type="checkbox" name="remote" ${remoteAI?'checked':''}>Enable Groq for messages I send</label><p class="muted tiny">Groq receives the messages you send while enabled, including recent AI chat turns for continuity. Never include details you don’t want to share.</p><button class="btn">Save settings</button><p class="status tiny warning" role="status"></p></form><div class="card quest"><h3>${key!==GUEST?'Google profile':'Guest mode'}</h3><p class="muted tiny">${key!==GUEST?esc(g?.profile?.email||'Session expired. Reconnect to use Calendar.'):'Sign in to authorize Google Calendar. Guest and Google profiles have separate progress on this browser.'} Progress does not sync across devices and is not encrypted by the app.</p><div class="wrap">${!g?.connected?btn('Sign in with Google','signin','alt'):''}${key!==GUEST?btn('Sign out','signout','soft'):''}</div><p class="status tiny" role="status" id="google-settings-note"></p></div>`);
}
function editor(t){
 const cat=t?.area||(filter==='all'?'habits':filter);
 openDialog(t?'Edit rep':'Add a rep',`<form class="form" data-form="task"><input type="hidden" name="id" value="${esc(t?.id||'')}"><label>Name<input name="name" maxlength="64" required value="${esc(t?.name||'')}" placeholder="Make the action specific"></label><label>When or how?<input name="meta" maxlength="96" value="${esc(t?.meta||'')}" placeholder="After lunch, when I open my laptop…"></label><label>Area<select name="area">${Object.entries(AREAS).map(([k,a])=>`<option value="${k}" ${k===cat?'selected':''}>${a.label}</option>`).join('')}</select></label><div class="pair"><label>Frequency<select name="frequency">${['daily','weekdays','weekends'].map(x=>`<option ${x===t?.frequency?'selected':''}>${x}</option>`).join('')}</select></label><label>Minutes<input name="minutes" type="number" min="1" max="180" value="${esc(t?.minutes||10)}" required></label></div><label>XP<input type="number" name="xp" min="5" max="100" value="${esc(t?.xp||20)}" required></label><div class="wrap"><button class="btn">Save rep</button>${t?btn('Remove rep','delete:'+t.id,'danger'):''}</div></form>`);
}
function simpleForm(type){
 if(type==='ledger')openDialog('Add a money entry',`<form class="form" data-form="ledger"><label>Label<input name="label" maxlength="64" required placeholder="e.g. Client deposit"></label><div class="pair"><label>Type<select name="type"><option value="expense">Expense</option><option value="income">Income</option></select></label><label>Amount (LKR)<input name="amount" type="number" min=".01" max="999999999" step=".01" required></label></div><label>Date<input type="date" name="date" required value="${DAY()}"></label><button class="btn">Save entry</button></form>`);
 if(type==='journal')openDialog('Private journal entry',`<form class="form" data-form="journal"><label>Title<input name="title" maxlength="80" required></label><label>Your reflection<textarea name="text" rows="5" maxlength="3000" required></textarea></label><button class="btn">Save locally</button></form>`);
}
function go(next){view=next;render();window.scrollTo(0,0);}
function render(){const was=document.activeElement?.closest('[data-act]')?.dataset.act;shell(({today:todayView,areas:areasView,path:pathView,rewards:rewardsView,coach:coachView,plan:planView}[view]||todayView)());if(was&&document.activeElement===document.body)[...$('#app').querySelectorAll('[data-act]')].find(el=>el.dataset.act===was)?.focus({preventScroll:true});let chat=$('.chat');if(chat)chat.scrollTop=chat.scrollHeight;}
async function ask(q){
 q=String(q||'').trim();if(!q||busy)return;const openingKey=key,history=S.messages.slice();let shareWithAI=!!(remoteAI&&apiKey);busy=true;S.messages.push({who:'me',text:q,shareWithAI});S.messages=S.messages.slice(-60);save();render();
 let result;
 try{result=await window.HabCoach.reply({question:q,history,tasks:S.tasks.filter(due),area:coachArea,apiKey:shareWithAI?apiKey:'',level:level(),wins:wins()});}
 catch{result={text:'The coach couldn’t answer right now. Try narrowing it to one decision or next step.',mode:'local'};}
 busy=false;if(key!==openingKey){render();return;}S.messages.push({who:'bot',text:result.text,mode:result.mode});save();render();$('#chatmsg')?.focus();
}
let signing=false;
async function signIn(){
 if(signing)return;
 if(!window.HabGoogle?.getStatus().configured){settings();$('#google-settings-note').textContent='Set your OAuth client ID and save, then try sign-in.';return;}
 signing=true;let oldKey=key;calNote='Waiting for Google sign-in…';
 try{
  const p=await window.HabGoogle.signIn();
  if(oldKey!==key)return;
  const profile=p?.id?p:window.HabGoogle.getStatus().profile;if(!profile?.id)throw Error('Google did not return an account.');
  key='habiction-profile-v3:'+profile.id;S=normal(storageRead(key)||{name:profile.name?.split(/\s/)[0]||'Akmal'});save();apiKey='';remoteAI=false;events=[];calNote='Google account connected. Refresh to allow Calendar read access.';dialog?.close();render();announce('Google sign-in complete');
 }catch(e){calNote=e.message||'Couldn’t sign in.';const n=$('#google-settings-note');if(n)n.textContent=calNote;else render();announce(calNote);}
 finally{signing=false;}
}
function signOut(){window.HabGoogle?.signOut();key=GUEST;S=normal(storageRead(key));apiKey='';remoteAI=false;events=[];calNote='';dialog?.close();render();announce('Signed out · guest board shown');}
async function refreshCalendar(){
 if(calLoading)return;
 calLoading=true;const k=key;calNote='Loading the next 7 days…';render();
 try{const all=await window.HabGoogle.listUpcoming();if(k!==key)return;events=all;calNote=events.length?'Showing upcoming events.':'No events in your primary calendar in the next seven days.';}
 catch(e){events=[];calNote=e.message||'Calendar couldn’t load.';}
 finally{calLoading=false;render();}
}
async function notify(test=false,askPermission=false){
 const notice='Ready for one small rep?';
 if(!('Notification' in window)){if(test||askPermission)announce('This browser does not support system alerts. Try a Calendar reminder.');return false;}
 let permission=Notification.permission;if(permission==='default'&&askPermission){try{permission=await Notification.requestPermission();}catch{}}
 if(permission!=='granted'){if(test||askPermission)announce('Browser alerts aren’t allowed. You can still use Google Calendar.');return false;}
 if(!test)return true;
 try{const registration=await navigator.serviceWorker?.getRegistration();if(registration?.active)await registration.showNotification('Habiction',{body:notice,tag:'habiction-checkin',icon:'./icons/icon.svg'});else new Notification('Habiction',{body:notice,tag:'habiction-checkin'});return true;}
 catch{announce(notice);return false;}
}
async function checkReminder(){
 if(resetDay(S)){save();render();}
 if(!S.notify||S.reminderStamp===DAY()||!S.reminderDays.includes(new Date().getDay()))return;
 const [h,m]=String(S.reminderTime).split(':').map(Number),n=new Date(),mins=n.getHours()*60+n.getMinutes()-h*60-m;
 if(!Number.isFinite(mins)||mins<0||mins>14)return;
 S.reminderStamp=DAY();save();if(!await notify(true,false)&&document.visibilityState==='visible')announce('Ready for one small rep?');
}
function ics(start,mins,repeat){const stamp=x=>x.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const payload=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Habiction//Personal check-in//EN','BEGIN:VEVENT','UID:'+id()+'@habiction.local','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),'DTEND:'+stamp(new Date(+start+15*60000)),'SUMMARY:Personal check-in','CLASS:PRIVATE',...(repeat?['RRULE:FREQ=DAILY']:[]),'BEGIN:VALARM','TRIGGER:-PT'+mins+'M','ACTION:DISPLAY','DESCRIPTION:Habiction reminder','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');const url=URL.createObjectURL(new Blob([payload],{type:'text/calendar'}));let a=document.createElement('a');a.href=url;a.download='habiction-check-in.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
const close=()=>dialog?.close();
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const [a,...v]=b.dataset.act.split(':');const x=v.join(':');
 if(a==='nav')go(x);
 if(a==='filter'){filter=x;render();}
 if(a==='area'){filter=x;go('today');}
 if(a==='tick')toggle(x);
 if(a==='claim')claim();
 if(a==='reward')claimReward(x);
 if(a==='equip')equipOutfit(x);
 if(a==='checkpoint'){
  const checkpoint=trail.find(node=>node.at===Number(x));
  if(checkpoint){
   const remaining=checkpoint.at-S.xp;
   const message=remaining>0?`${remaining.toLocaleString()} XP to reach this checkpoint. Complete reps and open daily chests to earn XP.`:`You reached this checkpoint at ${checkpoint.at.toLocaleString()} XP.`;
   openDialog(checkpoint.name,`<p class="muted">${message}</p><div class="wrap checkpoint-actions">${btn('Back to map','close','alt')}${remaining>0?btn('Today’s reps','reps'):''}</div>`);
  }
 }
 if(a==='reps'){close();if(view!=='today')go('today');$('#today-reps')?.scrollIntoView();}
 if(a==='add')editor();
 if(a==='edit')editor(S.tasks.find(t=>t.id===x));
 if(a==='delete'){openDialog('Remove this rep?',`<p class="muted">It won’t appear on future boards. XP already earned stays in your history.</p><div class="wrap" style="margin-top:15px">${btn('Keep it','close','soft')}${btn('Remove rep','confirmdelete:'+x,'danger')}</div>`);}
 if(a==='confirmdelete'){S.tasks=S.tasks.filter(t=>t.id!==x);save();close();render();announce('Rep removed');}
 if(a==='close')close();
 if(a==='settings')settings();
 if(a==='signin')signIn();
 if(a==='signout')signOut();
 if(a==='refresh')refreshCalendar();
 if(a==='testnotify')notify(true,true);
 if(a==='coacharea'){coachArea=x;render();}
 if(a==='suggest')ask(AREAS[coachArea].prompt);
 if(a==='short')ask('Can you make that a five-minute action?');
 if(a==='focus'&&AREAS[x])openDialog('Set a focus for '+AREAS[x].label,`<form class="form" data-form="focus"><input type="hidden" name="area" value="${x}"><label>What matters most right now?<textarea name="focus" rows="3" maxlength="180">${esc(S.focus[x]||'')}</textarea></label><button class="btn">Save focus</button></form>`);
 if(a==='ledger'||a==='journal')simpleForm(a);
});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!f.dataset?.form)return;e.preventDefault();const d=new FormData(f),get=(k)=>String(d.get(k)||'').trim();
 const err=(m)=>{const p=f.querySelector('.status');if(p)p.textContent=m;else announce(m);};
 switch(f.dataset.form){
  case 'task':{const tid=get('id'),t=S.tasks.find(x=>x.id===tid);if(!get('name'))return err('Give the rep a name.');const update={name:get('name'),meta:get('meta'),area:AREAS[get('area')]?get('area'):'habits',minutes:+get('minutes'),xp:+get('xp'),frequency:get('frequency')};if(t)Object.assign(t,update);else S.tasks.push({id:id(),done:false,...update});save();close();render();announce(t?'Rep updated':'Rep added');break;}
  case 'settings':{if(!get('name'))return err('Enter a display name.');if(d.has('remote')&&!get('groq'))return err('Add a Groq key or leave Groq disabled.');const g=window.HabGoogle;if(g&&g.getClientId()!==get('client')){try{if(key!==GUEST)throw Error('Sign out before changing your Google client ID.');g?.setClientId(get('client'));if(get('client'))g?.prepare().catch(()=>{});}catch(ex){return err(ex.message);}}S.name=get('name');S.goal=+get('goal');S.sound=d.has('sound');S.haptics=d.has('haptics');apiKey=get('groq');remoteAI=d.has('remote');save();close();render();announce('Settings saved');break;}
  case 'focus':{const a=get('area');if(AREAS[a])S.focus[a]=get('focus');save();close();render();break;}
  case 'ledger':{const amount=Number(get('amount'));if(!get('label')||!(amount>0)||!get('date'))return err('Enter an amount, label, and date.');S.ledger.push({id:id(),label:get('label'),type:get('type')==='income'?'income':'expense',amount,date:get('date')});save();close();render();announce('Saved on this device');break;}
  case 'journal':{if(!get('title')||!get('text'))return err('Add a title and a reflection.');S.journal.push({id:id(),title:get('title'),text:get('text'),date:DAY()});save();close();render();announce('Reflection saved locally');break;}
  case 'chat': await ask(get('question'));break;
  case 'reminder':{const k=key,ok=d.has('enabled')?await notify(false,true):false;if(k!==key)return;S.notify=ok;S.reminderTime=get('time');S.reminderStamp='';save();render();if(ok||!d.has('enabled'))announce(ok?'Daily reminder saved':'Browser reminder off');break;}
  case 'calendar':{
   const dt=new Date(get('start')),min=Number(get('minutes'));if(!Number.isFinite(+dt)||dt<=new Date()||!Number.isFinite(min))return err('Choose a future time.');
   if(+dt-min*60000<=Date.now())return err('Choose a time that leaves enough notice.');
   if(e.submitter?.name==='download'){if(d.has('repeat'))return err('For a recurring reminder in your local time zone, connect Google Calendar first.');ics(dt,min,false);announce('Calendar file downloaded');return;}
   if(!window.HabGoogle?.getStatus().connected)return err('Sign in with Google first.');
   if(f.dataset.saving)return;f.dataset.saving='yes';e.submitter.disabled=true;
   try{await window.HabGoogle.addReminder({start:dt.toISOString(),minutes:min,repeatDaily:d.has('repeat')});calNote=d.has('repeat')?'Daily private reminder added to Google Calendar.':'Private reminder added to Google Calendar.';announce(calNote);render();}
   catch(x){err(x.message||'Couldn’t add the reminder.');}
   finally{delete f.dataset.saving;e.submitter.disabled=false;}break;
  }
 }
});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkReminder();});
setInterval(checkReminder,30000);
render();checkReminder();
})();
