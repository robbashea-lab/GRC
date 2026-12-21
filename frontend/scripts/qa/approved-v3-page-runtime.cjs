'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM, VirtualConsole} = require('jsdom');

// The backend test passes the production-generated signed-in document over stdin.
// JS assets do not load from the network. Every record here is an in-memory copy.
const html = fs.readFileSync(0,'utf8');
const demoKey = 'governara.audit-report-preview.v1';
const storageCalls = [];
function browserFeatures(window) {
  window.scrollTo=()=>{};
  window.matchMedia=query=>({media:query,matches:false,addEventListener(){},removeEventListener(){}});
}
const dom = new JSDOM(html,{
  url:'https://governara.example.test/clients#client-brawndo-policies',
  runScripts:'dangerously',virtualConsole:new VirtualConsole(),
  beforeParse(window){
    browserFeatures(window);
    window.localStorage.setItem(demoKey,'retained offline work');
    window.localStorage.setItem('governara.appearance.v2',JSON.stringify({theme:'teal',mode:'dark'}));
    for(const method of ['getItem','setItem','removeItem']){
      const native=window.Storage.prototype[method];
      window.Storage.prototype[method]=function(key,...args){
        if(key===demoKey)storageCalls.push(method);
        return native.call(this,key,...args);
      };
    }
  },
});

const {window}=dom,{document,GoverNaraNativePage:page}=window;
const field=id=>document.getElementById(id);
const loadingRule=()=>field('native-workspace-loading')?.sheet.cssRules[0];
const click=(action,id)=>{
  const button=document.createElement('button');
  button.dataset.action=action;
  if(id)button.dataset.id=id;
  document.body.appendChild(button);button.click();button.remove();
};
const delay=()=>new Promise(resolve=>window.setTimeout(resolve,20));

async function check(){
  assert.equal(loadingRule()?.selectorText,'body');
  assert.equal(loadingRule()?.style.visibility,'hidden');
  const loading = field('native-workspace-status');
  assert.ok(loading, 'Authorized startup must show persistent loading feedback');
  const statusRule = field('native-workspace-loading').sheet.cssRules[1];
  assert.equal(statusRule.selectorText, '#native-workspace-status');
  assert.equal(statusRule.style.visibility, 'visible');
  assert.equal(loading.querySelector('[role="status"]').textContent, 'Loading saved workspace…');
  assert.equal(loading.querySelector('a[href="/existing"]').textContent, 'Open Existing records');
  assert.deepEqual(storageCalls,[]);
  // Load the same session/appearance script the native document references.
  window.eval(fs.readFileSync('public/staging-workspace.js','utf8'));
  assert.equal(document.documentElement.dataset.previewTheme,'glass07');
  click('connected-reset-confirm');
  assert.deepEqual(storageCalls,[]);
  assert.equal(loadingRule()?.style.visibility,'hidden');
  const state=page.snapshot();
  const actual={user_id:'real-writer',name:'Same name',email:'writer@example.test',role:'client_contributor'};
  state.users=[
    {id:'reference-exec',name:actual.name,email:'reference@example.test',status:'Reference only',
      role:'owner',referenceOnly:true,clients:'all'},
    {id:'different-admin',nativeUserId:'different-admin',name:actual.name,email:'other@example.test',
      role:'owner',status:'Active',clients:'all'},
  ];
  const captured=[];
  let pending=false;
  let awaitingApprovalSave=false;
  page.configure({busy:()=>pending,command:(name,args)=>{
    captured.push({name,args});
    if(name==='savePolicyApproval')awaitingApprovalSave=true;
  },persist:()=>{
    if(awaitingApprovalSave){pending=true;awaitingApprovalSave=false;}
    return true;
  }});
  page.apply(state);page.actor(actual,['brawndo']);
  assert.equal(loadingRule(),undefined);
  assert.equal(field('native-workspace-status'),null);
  assert.notEqual(document.body.style.visibility,'hidden');
  assert.equal(page.context().sourceId,'brawndo');
  // Source governance authorization must choose the signed-in ID even when a
  // reference executive and an actual administrator have the same display name.
  const policy=state.programs.brawndo.pols[0],delta='Verified supporting policy during the review.';
  click('pol-approve',policy.name);
  assert.match(field('toast').textContent,/permission/i);
  assert.equal(field('dlg-scrim').hidden,true);
  assert.ok(!captured.some(c=>c.name==='savePolicyApproval'));
  page.actor({...actual,role:'super_admin'},['brawndo']);
  const completePolicyForm=()=>{
    click('pol-approve',policy.name);
    const approver=field('f-policyApprover');
    assert.ok(approver.options[1]?.value,'The source shows an eligible client contact');
    approver.value=approver.options[1].value;
    field('f-policyWhy').value=delta;
  };
  completePolicyForm();
  click('dlg-run');
  assert.equal(pending,true);
  assert.equal(field('dlg-scrim').hidden,false);
  assert.equal(captured.filter(c=>c.name==='savePolicyApproval').length,1);
  // Reconciliation after a failed native save must retain the open form. A
  // subsequent confirmed native success may close it.
  page.apply(state);page.actor({...actual,role:'super_admin'},['brawndo']);
  page.finish(false,'The policy changed. Review the saved record.');
  assert.equal(field('dlg-scrim').hidden,false);
  assert.equal(field('f-policyWhy').value,delta);
  pending=false;
  click('dlg-close');
  completePolicyForm();
  click('dlg-run');
  assert.equal(pending,true);
  page.finish(true,'Policy approved.');pending=false;
  assert.equal(field('dlg-scrim').hidden,true);
  click('demo-storage');click('connected-reset');click('connected-reset-confirm');
  await delay();
  assert.deepEqual(storageCalls,[]);
  page.fail('Sign in again to verify your access.');
  assert.equal(document.body.style.visibility,'hidden');
  const recovery=document.body.lastElementChild;
  assert.equal(recovery.style.visibility,'visible');
  assert.equal(recovery.querySelector('a[href="/existing"]').textContent,'Open Existing records');
}

const open = href => new JSDOM(html, {
  url: 'https://governara.example.test' + href, runScripts: 'dangerously', virtualConsole: new VirtualConsole(),
  beforeParse:browserFeatures,
});

async function routeSettled(browser, check) {
  for(let attempt=0;attempt<25&&!check();attempt++)await new Promise(resolve=>browser.setTimeout(resolve,20));
}

async function checkPortfolioEntry() {
  const portfolio = open('/clients');
  try {
    const browser = portfolio.window;
    assert.equal(browser.location.hash, '#portfolio');
    assert.equal(browser.history.length, 1, 'The default hash must not add a blank Back destination');
    const page = browser.GoverNaraNativePage;
    page.apply(page.snapshot());
    assert.equal(browser.document.getElementById('v-portfolio').hidden, false);
    assert.match(browser.document.getElementById('v-portfolio').textContent, /Brawndo/);
  } finally {
    portfolio.window.close();
  }
}

async function checkFrameworkNavigation() {
  function defaultToHipaa(page) {
    const state = page.snapshot();
    const client = state.clients.find(row => row.id === 'cyberdyne');
    const hipaa = state.clients.find(row => row.id === 'ppth').progs.find(program => program.k === 'hipaa');
    client.progs.unshift(hipaa);
    client.activeProg = 'hipaa';
    page.apply(state);
  }
  const first = open('/clients#client-cyberdyne');
  let reopened, copied;
  try {
    const browser = first.window;
    const page = browser.GoverNaraNativePage;
    defaultToHipaa(page);

    const link = browser.document.querySelector('#side-client a[data-val="cmmc"]');
    assert.ok(link, 'The multi-framework client renders its CMMC Level 2 link');
    link.click();
    await routeSettled(browser,()=>page.context().program==='cmmc');
    assert.equal(page.context().program, 'cmmc');

    reopened = open(browser.location.pathname + browser.location.hash);
    const reloadedPage = reopened.window.GoverNaraNativePage;
    defaultToHipaa(reloadedPage);
    assert.equal(reloadedPage.context().program, 'cmmc', 'Fresh boot preserves the selected framework');
    assert.equal(reloadedPage.context().sourceId, 'cyberdyne');
    assert.equal(link.getAttribute('href'), '#client-cyberdyne-program?framework=cmmc');

    reopened.window.location.hash = '#client-cyberdyne-item-3.1.4?framework=cmmc';
    await new Promise(resolve => reopened.window.setTimeout(resolve, 20));
    assert.match(reopened.window.document.getElementById('v-client').textContent, /Separate the duties/i);
    assert.equal(reloadedPage.context().program, 'cmmc');
    reopened.window.location.hash = '#client-cyberdyne-item-3.1.4?framework=hipaa';
    await new Promise(resolve => reopened.window.setTimeout(resolve, 20));
    assert.equal(reopened.window.location.hash, '#client-cyberdyne-program?framework=hipaa');
    assert.doesNotMatch(reopened.window.document.getElementById('v-client').textContent, /Separate the duties/i);

    browser.history.back();
    await new Promise(resolve => browser.setTimeout(resolve, 20));
    assert.equal(browser.location.hash, '#client-cyberdyne');
    browser.history.forward();
    await new Promise(resolve => browser.setTimeout(resolve, 20));
    assert.equal(browser.location.hash, '#client-cyberdyne-program?framework=cmmc');
    assert.equal(page.context().program, 'cmmc');

    browser.location.hash = '#client-cyberdyne-profile';
    await new Promise(resolve => browser.setTimeout(resolve, 20));
    const profileLink = browser.document.querySelector('#v-client a.prog-line[data-val="cmmc"]');
    assert.ok(profileLink, 'The client profile also offers a CMMC program link');
    copied = open('/clients' + profileLink.getAttribute('href'));
    const copiedPage = copied.window.GoverNaraNativePage;
    defaultToHipaa(copiedPage);
    assert.equal(copiedPage.context().program, 'cmmc', 'A copied Profile link opens CMMC in a clean document');
  } finally {
    first.window.close();
    reopened?.window.close();
    copied?.window.close();
  }
}

async function checkEvidenceAttachment() {
  const evidence = open('/clients#client-brawndo-reviews');
  try {
    const browser = evidence.window;
    const {document, GoverNaraNativePage:page} = browser;
    const state = page.snapshot();
    const review = state.work.brawndo.revs.find(row => !row.doneFlag);
    const saved = [];
    page.configure({busy:()=>false,command:()=>{},persist:next=>{saved.push(next);return true;}});
    page.apply(state);
    page.actor({user_id:'evidence-qa',name:'Evidence QA',email:'qa@example.test',role:'super_admin'},['brawndo']);
    document.querySelector('[data-action="open-rev"][data-id="'+review.id+'"]').click();
    document.querySelector('#drawer [data-action="dr-tab"][data-val="evidence"]').click();
    document.querySelector('#drawer [data-action="rev-ev"]').click();
    const input = document.getElementById('f-nativeEvidenceFile');
    assert.equal(input?.type,'file','The native evidence form must offer a real file selector');
    assert.equal(document.querySelector('#f-referenceUrl, #f-storageLocation'),null);
    saved.length=0;
    document.querySelector('#dlg [data-action="dlg-run"]').click();
    assert.match(document.getElementById('fdlg-err').textContent,/Select file/);
    assert.equal(saved.length,0,'An attachment with no file must not leave the form');
    const file = new browser.File(['disposable proof'],'review-proof.txt',{type:'text/plain'});
    Object.defineProperty(input,'files',{value:[file]});
    input.dispatchEvent(new browser.Event('change',{bubbles:true}));
    assert.equal(document.getElementById('f-name').value,file.name);
    assert.equal(document.getElementById('f-name').readOnly,true);
    saved.length=0;
    document.querySelector('#dlg [data-action="dlg-run"]').click();
    assert.ok(saved.some(next=>next.files.some(row=>row.clientId==='brawndo' && row.kind==='Review' &&
      row.recordId===review.id && row.occurrenceId===review.occurrenceId && row.name===file.name)),
      'The actual signed-in form must submit the new evidence for the exact review occurrence');
  } finally {
    evidence.window.close();
  }
}

Promise.allSettled([check(), checkPortfolioEntry(), checkFrameworkNavigation(), checkEvidenceAttachment()]).then(results => {
  for (const result of results) if (result.status === 'rejected') {
    console.error(result.reason);
    process.exitCode = 1;
  }
}).finally(() => window.close());
