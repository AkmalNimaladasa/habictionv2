const test=require('node:test');
const assert=require('node:assert/strict');
const {reply}=require('../js/coach-v3.js');

test('local coach uses question category and relevant unfinished task',async()=>{
  const tasks=[{name:'Morning walk',area:'habits'},{name:'Reply to Maya',area:'business',done:true},{name:'Send demo to Sam',area:'business',cue:'after lunch'}];
  const res=await reply({question:'What’s my next move on the demo?',tasks,area:'habits'});
  assert.equal(res.mode,'local');
  assert.match(res.text,/Send demo to Sam/);
  assert.match(res.text,/after lunch/);
  assert.doesNotMatch(res.text,/Morning walk|Reply to Maya/);
});
test('repeating a question rotates action, exact greeting only',async()=>{
  const question='I am behind on business';
  const a=await reply({question});
  const b=await reply({question,history:[{who:'me',text:question},{who:'bot',text:a.text},{who:'me',text:question}]});
  assert.notEqual(a.text,b.text);
  assert.match(a.text,/restart/);
  assert.doesNotMatch(a.text,/^Hi!/);
});
test('short follow-up keeps the prior topic',async()=>{
  const res=await reply({question:'Give me another idea',history:[{who:'me',text:'Help with marriage'},{who:'bot',text:'One idea.'}]});
  assert.match(res.text,/her/);
});
test('Groq receives opted-in chat only, excludes local answers and records',async()=>{
  const previous=global.fetch;
  try{
    global.fetch=async(url,opts)=>{
      assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
      assert.equal(opts.headers.Authorization,'Bearer temporary-key');
      assert.equal(opts.credentials,'omit');
      const payload=JSON.parse(opts.body);
      assert.equal(payload.model,'openai/gpt-oss-120b');
      assert.deepEqual(payload.messages.slice(1),[{role:'user',content:'Previously consented'},{role:'assistant',content:'Earlier AI answer'},{role:'user',content:'What else?'}]);
      assert.doesNotMatch(opts.body,/Private marriage task|Old journal content|Private event/);
      return {ok:true,json:async()=>({choices:[{message:{content:'Here is another option.'}}]})};
    };
    assert.deepEqual(await reply({question:'What else?',apiKey:'temporary-key',
      history:[{who:'bot',text:'Old journal content'},{who:'me',text:'Unconsented input'},{who:'me',text:'Previously consented',shareWithAI:true},{who:'bot',text:'Private marriage task',mode:'local'},{who:'bot',text:'Earlier AI answer',mode:'ai'}],
      tasks:[{name:'Private marriage task'}],calendar:[{title:'Private event'}]}),{text:'Here is another option.',mode:'ai'});
  }finally{global.fetch=previous;}
});
test('HTTP failure is labeled and uses local plan',async()=>{
  const previous=global.fetch;
  try{
    global.fetch=async()=>({ok:false,status:429});
    const res=await reply({question:'Help me plan my finances',apiKey:'temporary-key'});
    assert.equal(res.mode,'offline');
    assert.match(res.text,/finances/);
    assert.doesNotMatch(res.text,/429|temporary-key/);
  }finally{global.fetch=previous;}
});

test('identical planning questions vary on the real app history shape',async()=>{
 const question='Help me plan a client follow-up';
 const a=await reply({question});const b=await reply({question,history:[{who:'me',text:question},{who:'bot',text:a.text,mode:'local'}]});
 assert.notEqual(a.text,b.text);
});
