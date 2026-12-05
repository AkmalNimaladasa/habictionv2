const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const source = readFileSync(new URL('file://' + __dirname + '/../js/google.js'), 'utf8');
const CLIENT = '1234567890-demo.apps.googleusercontent.com';
function fixture() {
  const set = new Map();
  const requests = [], prompts = [], auth = [];
  const bag = {
    window: {google:{accounts:{oauth2:{initTokenClient(config) {
      prompts.push(config.scope);
      return {requestAccessToken(options) {
        auth.push(options.prompt);
        queueMicrotask(() => config.callback({access_token: 'private-test-token', scope: config.scope, expires_in: '3600'}));
      }};
    }}}}},
    setTimeout, clearTimeout, URLSearchParams,
    localStorage: {getItem:k=>set.get(k),setItem:(k,v)=>set.set(k,v),removeItem:k=>set.delete(k)},
    fetch: async (url, opts) => {
      requests.push({url, opts});
      if (bag.force401) return {ok:false,status:401};
      if (url.includes('openidconnect')) return response({sub:'1',email:'user@example.test',email_verified:true,name:'Sample'});
      if (opts.method === 'POST') {
        const sent = JSON.parse(opts.body);
        return response({id:'ownEvent',summary:sent.summary,start:sent.start,htmlLink:'https://calendar.google.com/'});
      }
      return response({items:[
        {id:'1',summary:'Private plan',start:{date:'2027-01-01'},end:{date:'2027-01-02'}},
        {id:'2',status:'cancelled',start:{date:'2027-01-01'}}
      ]});
    }
  };
  vm.createContext(bag);
  vm.runInContext(source, bag);
  return {set, requests, prompts, auth, bag, google:bag.window.HabGoogle};
}
const response = data => ({ok:true,status:200,json:async ()=>data});
test('a public OAuth client ID is required and tokens stay out of persistence', async () => {
  const {google,set,prompts,auth}=fixture();
  assert.equal(google.getStatus().configured,false);
  await assert.rejects(google.signIn(),/Web client ID/);
  assert.throws(()=>google.setClientId('secret'),/Web client ID/);
  assert.equal(google.setClientId(CLIENT),CLIENT);
  const result = await google.signIn();
  assert.equal(result.profile.email,'user@example.test');
  assert.equal(result.connected,true);
  assert.deepEqual([...set.values()],[CLIENT]);
  assert.deepEqual(prompts,['openid email profile']);
  assert.deepEqual(auth,['select_account']);
  google.signOut();
  assert.equal(google.getStatus().profile,null);
});
test('listing obtains read scope; publishing obtains separate write scope and exposes no personal titles', async () => {
  const {google,requests,prompts}=fixture();
  google.setClientId(CLIENT);
  await google.signIn();
  const results = await google.listUpcoming();
  assert.equal(results.length,1);
  assert.equal(results[0].allDay,true);
  assert.match(prompts[1],/calendar\.events\.readonly$/);
  const start = new Date(Date.now()+7200000).toISOString();
  const event = await google.addReminder({start,minutes:5,title:'this title is deliberately ignored'});
  assert.equal(event.id,'ownEvent');
  assert.match(prompts[2],/calendar\.events\.owned$/);
  const payload = JSON.parse(requests.at(-1).opts.body);
  assert.equal(payload.summary,'Personal check-in');
  assert.equal(payload.visibility,'private');
  assert.equal(payload.reminders.overrides[0].minutes,5);
  assert.equal(requests.at(-1).opts.cache,'no-store');
  assert.equal(requests.filter(r=>r.opts.method==='POST').length,1);
  assert.ok(requests.at(-1).url.includes('sendUpdates=none'));
});
test('rejects past reminders before requesting OAuth; authenticating errors clear expired session', async () => {
  const {google,bag,prompts}=fixture();
  google.setClientId(CLIENT);
  await assert.rejects(google.addReminder({start:new Date(Date.now()-2000).toISOString()}),/future/);
  assert.equal(prompts.length,0);
  await google.listUpcoming();
  bag.force401=true;
  await assert.rejects(google.listUpcoming(),/expired/);
  assert.equal(google.getStatus().connected,false);
});
