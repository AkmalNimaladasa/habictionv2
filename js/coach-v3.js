(function(global){
'use strict';
const trim=(s,n=900)=>typeof s==='string'?s.trim().slice(0,n):'';
const textOf=m=>trim(m?.text??m?.content);
const roleOf=m=>m?.who==='me'||m?.role==='user'?'user':m?.who==='bot'||m?.role==='assistant'?'assistant':'';
const norm=s=>trim(s).normalize('NFKC').toLowerCase();
const terms=s=>norm(s).match(/[\p{L}\p{N}]{3,}/gu)||[];
const ignored=new Set('the this that have with will your what should could would please about from into much help when then where just only can now need want are for and'.split(' '));
const keys={job:/\b(?:job|work|manager|boss|ticket|internship|code|engineer\w*|deadline|meeting|project)\b/i,business:/\b(?:business|client\w*|lead\w*|prospect\w*|offer|website|portfolio|outreach|sales|freelanc\w*|demo\w*|invoic\w*)\b/i,marriage:/\b(?:marriage|wife|spouse|partner|relationship|argument|apolog\w*|couple)\b/i,finances:/\b(?:financ\w*|budget\w*|money|cash|sav(?:e|ing|ings)|debt|spend\w*|salary|bills?|rent|lkr|\brs)\b/i,habits:/\b(?:habit\w*|streak|routine|exercise|walk|gym|read\w*|sleep|consisten\w*)\b/i};
const areas={
  job:{label:'Work',actions:['write the one outcome you need to deliver','open one work item and write the next visible step','send a short update with what is done, what is next, and any blocker'],review:'Check what someone can actually review or use at the end of the block.'},
  business:{label:'Business',actions:['follow up with one person who already showed interest','choose one lead and write a message with one clear next step','list your three warmest leads and pick the one most likely to make a decision'],review:'Track replies or decisions, not how many hours you spent polishing.'},
  marriage:{label:'Marriage',actions:['set aside ten phone-free minutes and ask how her day went','pick one thing you appreciated today and tell her specifically','ask what would make her day a little easier, then listen before offering ideas'],review:'Let the conversation guide the next step rather than treating it as something to score.'},
  finances:{label:'Finances',actions:['list the bills due before your next payday','write down your current balance, next income date, and essential payments','open your latest transactions and mark one recurring expense to review'],review:'Work from actual amounts and dates. Keep account numbers and other sensitive details out of chat.'},
  habits:{label:'Habits',actions:['choose a habit you can start in under two minutes','attach your next habit to something you already do each day','write a smaller version of one habit for busy days'],review:'Note what made starting easier. Repeating that cue is more useful than adding another goal.'}
};
const hash=s=>[...s].reduce((n,c)=>((n*31)+c.codePointAt(0))>>>0,17);
const clipTask=t=>trim(t?.name??t?.title,100);
function recentUserMessages(history,question){
  const rows=Array.isArray(history)?history:[];
  const list=rows.filter(x=>roleOf(x)==='user').map(textOf).filter(Boolean);
  if(roleOf(rows.at(-1))==='user'&&list.at(-1)===question)list.pop();
  return list;
}
function detectArea(q,selected,prior){
  const order=['marriage','business','finances','job','habits'];
  const ranked=order.map((k,i)=>({k,i,score:(q.match(new RegExp(keys[k],'gi'))||[]).length})).sort((a,b)=>b.score-a.score||a.i-b.i);
  if(ranked[0].score) return ranked[0].k;
  if(/^(?:and |what about |why\b|how so\b|another\b|something else\b|give me another\b|that\b|same\b)/i.test(q)){
    const k=order.find(k=>keys[k].test(prior));if(k)return k;
  }
  return Object.hasOwn(areas,selected)?selected:'habits';
}
function detectIntent(q,prior){
  if(/^(?:hi|hello|hey|salaam|salam|assalamu alaikum)[!. ]*$/i.test(q))return 'greet';
  if(/(?:\b(?:another|alternative)\b|something else|too hard)/i.test(q))return 'alternative';
  if(/\b(?:overwhelm\w*|stress\w*|anxious|burnout|pressure|drained|exhausted)\b/i.test(q))return 'stress';
  if(/\b(?:analytics|pattern\w*|progress|score|how am i doing|track record)\b/i.test(q))return 'progress';
  if(/\b(?:tomorrow|week(?:ly)?|plan\w*|prioriti\w*|schedule)\b/i.test(q))return 'plan';
  if(/\b(?:missed|failed|fell off|restart|reset|recover|behind)\b/i.test(q))return 'reset';
  if(/\b(?:remind\w*|notification\w*|alarm)\b/i.test(q))return 'reminder';
  if(/\b(?:minutes?|hrs?|hours?)\b/i.test(q))return 'time';
  if(/\b(?:choose|which|decide|decision|between)\b/i.test(q))return 'decision';
  if(/^(?:why|how so)\b/i.test(q)&&prior)return 'why';
  return 'action';
}
function localReply({question,history,tasks,area,level,wins}){
  const q=trim(question), prev=recentUserMessages(history,q), prior=prev.at(-1)||'';
  const topic=detectArea(q,area,prior), cfg=areas[topic], mode=detectIntent(q,prior);
  const taskList=(Array.isArray(tasks)?tasks:[]).filter(t=>clipTask(t));
  const open=taskList.filter(t=>!t.done);
  const tks=new Set(terms(q).filter(t=>!ignored.has(t)));
  const ranked=open.map((t,i)=>({t,i,score:[...new Set(terms(clipTask(t)))].filter(w=>tks.has(w)).length*5+(t.area===topic||t.category===topic?3:0)}))
    .filter(x=>x.score>0||(topic==='habits'&&!open.some(y=>y.area||y.category))).sort((a,b)=>b.score-a.score||a.i-b.i);
  const hits=prev.filter(x=>norm(x)===norm(q)).length;
  const i=(hash(norm(q)+topic)+hits)%cfg.actions.length;
  const t=ranked[mode==='alternative'?1:Math.min(hits,Math.max(0,ranked.length-1))]?.t;
  const step=t?'start “'+clipTask(t)+'”':cfg.actions[i], alt=cfg.actions[(i+1)%cfg.actions.length];
  const cue=t?trim(t.cue??t.hint??t.meta,90):'';
  const win=Number.isFinite(wins)?Math.max(0,Math.floor(wins)):taskList.filter(t=>t.done).length;
  const timeMatch=q.match(/\b(\d{1,3})\s*(m(?:in(?:ute)?s?)?|h(?:ou)?rs?|hours?)\b/i);
  const minutes=timeMatch?Math.max(1,Math.min(240,Number(timeMatch[1])*(/^h/i.test(timeMatch[2])?60:1))):10;
  switch(mode){
    case 'greet': return 'Hi! Want to focus on '+cfg.label.toLowerCase()+'? '+(t?'You have “'+clipTask(t)+'” open. ':'')+'Tell me what you want to finish or what’s getting in the way.';
    case 'stress': return 'Take the pressure off the whole list. Pick a two-minute start: '+step+'. '+(cue?'Use this cue: “'+cue+'”. ':'Give yourself permission to stop after the first step. ')+'What can wait until tomorrow?';
    case 'plan': return 'For '+cfg.label.toLowerCase()+', plan one main action and one backup.\n1. First available block: '+step+'.\n2. If that block disappears: '+alt+'.\n3. '+cfg.review;
    case 'progress': return 'You have '+win+' win'+(win===1?'':'s')+(Number.isFinite(level)?' and you’re on level '+level:'')+'. '+(open.length?open.length+' task'+(open.length===1?' remains':'s remain')+' on your board. ':'')+cfg.review+' Try logging what happened after you '+step+'.';
    case 'reset': return 'You don’t need to make up missed days. Your restart is to '+step+'. '+(cue?'Use “'+cue+'” as the trigger. ':'Pick a moment today you can tie it to. ')+'Make the next rep smaller if the original plan keeps slipping.';
    case 'reminder': return 'Make the reminder specific: “'+step.charAt(0).toUpperCase()+step.slice(1)+'.” Pick a time when you can act. Set it in Calendar if you want a notification while Habiction is closed; I haven’t scheduled anything from this chat.';
    case 'time': return 'In '+minutes+' minute'+(minutes===1?'':'s')+', '+step+'. '+(minutes<=5?'Aim to begin, not finish.':'Use the last two minutes to write down where to pick up next.')+' Leave the rest off this block.';
    case 'decision': return 'Pick the option with the nearest real consequence or clearest payoff. For '+cfg.label.toLowerCase()+', I’d '+step+' first, then '+alt+'. If you share the two options and the deadline, I can help compare them.';
    case 'alternative': return 'Try a different route: '+step+'. '+(t?'Start with the first visible action, not the full task.':'Make this a small experiment, not a new commitment.')+' If that still feels too big, what’s the constraint: time, energy, or not knowing how to begin?';
    case 'why': return 'The goal is to get new information without overcommitting. If you '+step+', '+cfg.review.charAt(0).toLowerCase()+cfg.review.slice(1)+' If it doesn’t help, you can change the plan after one small attempt.';
    default: return (hits?'A different way into this is to ':'A concrete step for '+cfg.label.toLowerCase()+': ')+step+'. '+(cue?'Your cue: “'+cue+'”.':cfg.review);
  }
}
async function reply(input={}){
  const question=trim(input.question,1800);
  if(!question)return {text:'What would you like to work on?',mode:'local'};
  const local=()=>localReply({...input,question});
  const key=trim(input.apiKey,240);
  if(!key)return {text:local(),mode:'local'};
  // No journal, task names, calendar, metrics, local answers, or old unconsented chat are sent.
  const rows=(Array.isArray(input.history)?input.history:[]).filter(m=>{
    const role=roleOf(m);
    return textOf(m)&&((role==='user'&&(m.shareWithAI===true||m.mode==='ai'))||(role==='assistant'&&m.mode==='ai'));
  }).map(m=>({role:roleOf(m),content:textOf(m)}));
  if(roleOf(input.history?.at(-1))==='user'&&rows.at(-1)?.role==='user'&&rows.at(-1)?.content===question)rows.pop();
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),11000);
  try{
    const res=await global.fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST',credentials:'omit',cache:'no-store',signal:controller.signal,
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
      body:JSON.stringify({model:'openai/gpt-oss-120b',temperature:0.7,max_completion_tokens:600,reasoning_effort:'low',
        messages:[{role:'system',content:'You are Habiction, a thoughtful productivity coach. Read the latest question and prior turns. Answer the actual question with one concrete next step, a short rationale, and at most one clarifying question if genuinely helpful. If returning to the same topic, build on or offer a genuinely different option from the previous answer. Do not pretend to remember facts outside this conversation or claim to access or change calendar or app data. Use supportive language. For relationship questions, encourage respectful communication, not pressure or manipulation. For money questions, focus on budgets, planning, and objective comparisons; avoid guarantees or regulated advice. Do not provide religious rulings. Keep replies under 135 words.'},...rows.slice(-8),{role:'user',content:question}]})
    });
    if(!res.ok)throw Error('Provider unavailable');
    const output=trim((await res.json()).choices?.[0]?.message?.content,1600);
    if(!output)throw Error('Empty provider response');
    return {text:output,mode:'ai'};
  }catch{return {text:local(),mode:'offline'};}
  finally{clearTimeout(timer);}
}
const api={reply};global.HabCoach=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
