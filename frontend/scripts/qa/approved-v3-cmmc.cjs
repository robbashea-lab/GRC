const assert = require('node:assert/strict');
const fs = require('node:fs');
const {strFromU8, unzipSync} = require('fflate');

const clientId = 'v3sample_cyberdyne';
const expectedDownload = 'cyberdyne-cmmc-level-2-assessment-and-remediation-workbook.xlsx';
const requirement = '3.1.4';
const practice = 'AC.L2-3.1.4';
const poamId = 'POAM-3.1.4';
const narrative = 'Synthetic QA judgment. Separation of duties requires remediation.';

function sheet(workbook, number) {
  const bytes = workbook['xl/worksheets/sheet'+number+'.xml'];
  assert.ok(bytes, 'The exported workbook must include worksheet '+number);
  return strFromU8(bytes);
}

function cell(xml, ref) {
  const body = xml.match(new RegExp('<c r="'+ref+'"(?:\\s[^>]*)?(?<!/)>([\\s\\S]*?)</c>'))?.[1];
  assert.ok(body, 'Missing exported cell '+ref);
  return body.match(/<v>(.*?)<\/v>/s)?.[1] ?? body.match(/<t(?: [^>]+)?>(.*?)<\/t>/s)?.[1];
}

function rowWith(xml, column, value) {
  const rows = [];
  for (const [, row, body] of xml.matchAll(/<row r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    if (new RegExp('<c r="'+column+row+'"[^>]*>\\s*<(?:is|v)>').test(body) && cell(body, column+row) === value)
      rows.push({row, body});
  }
  assert.equal(rows.length, 1, 'Expected exactly one workbook row for '+value);
  return rows[0];
}

async function downloadWorkbook(page, control) {
  const [download] = await Promise.all([page.waitForEvent('download'), control.click()]);
  assert.equal(download.suggestedFilename(), expectedDownload);
  return unzipSync(fs.readFileSync(await download.path()));
}

module.exports = async function verifyCmmc({page, field, route, settle, reload, api, records, waitFor}) {
  const workbook = () => api('/frameworks/cmmc/workbook?client_id='+clientId);
  const workbookTab = page.getByRole('tab', {name:'Assessment and Remediation Workbook',exact:true});
  const workbookView = page.locator('#gn-cmmc-workbook');
  const selectView = name => workbookView.getByRole('tab', {name,exact:true}).click();
  const queueTable = workbookView.getByRole('table', {name:'POA&M work queue',exact:true});
  const openPoam = page.getByRole('button', {name:'Open '+poamId,exact:true});
  const poamRow = queueTable.locator('tbody tr').filter({has:openPoam});
  const poamSearch = page.getByRole('searchbox', {name:'Search work items', exact:true});
  const queue = workbookView.locator('#gn-cww-queue-results [role="status"]');
  const scoreMeter = workbookView.getByRole('meter', {name:'Working SPRS score',exact:true});
  const scoreMeta = workbookView.locator('.gn-cww-sprs .gn-cww-score-meta');
  const submission = scoreMeta.getByText(/Last recorded SPRS submission/);
  const drawer = page.locator('#drawer');
  const readAssessment = packet => packet.data.assessments.find(row => row.definition_id === requirement);
  const unaffectedAssessments = packet => packet.data.assessments.filter(row => row.definition_id !== requirement)
    .sort((a,b) => a.definition_id.localeCompare(b.definition_id));
  async function checkScore(score, known, pending) {
    assert.equal(await scoreMeter.getAttribute('aria-valuenow'),String(score));
    assert.equal(await scoreMeter.getAttribute('aria-valuemax'),'110');
    assert.match(await scoreMeta.innerText(),new RegExp((known+pending)+' points deducted.*'+pending+' points pending'));
  }

  await route('client-cyberdyne-program');
  const before = await workbook();
  assert.equal(before.client.client_id, clientId);
  assert.equal(before.client.name, 'Cyberdyne Systems');
  assert.equal(before.data.configuration.level, 2);
  assert.equal(before.records.client_id, clientId);
  assert.equal(before.records.level, 2);
  assert.equal(before.records.revision, 0);
  assert.equal(Object.hasOwn(before.records, 'posting'), false, 'Pinned client has never recorded an SPRS submission');
  assert.equal(Object.hasOwn(before.records, 'plans'), false, 'Pinned client starts with derived queue items only');
  assert.equal(before.data.assessments.length, 110);
  assert.ok(before.data.assessments.every(row => row.client_id === clientId));
  const original = readAssessment(before);
  assert.equal(original.status, 'addressed');
  assert.equal(original.verification, 'verified');
  await workbookTab.click();
  await selectView('POA&M work queue');
  assert.equal(await queueTable.isVisible(), true);
  assert.equal(await queue.innerText(),'23 of 23 active POA&M items');
  assert.equal(await workbookView.getByText('Provisional', {exact:true}).count(),1);
  assert.equal(await poamRow.count(), 0);
  await checkScore(51,44,15);
  const submittedLabel = await submission.innerText();
  assert.match(submittedLabel, /Not recorded/);
  await selectView('SPRS scoring register');
  await page.locator('[data-action="cmmc-score-view"][data-val="all"]').click();
  await page.getByRole('searchbox', {name:'Search requirements', exact:true}).fill(requirement);
  await page.getByRole('button', {name:'Open scoring record for '+practice,exact:true}).click();
  await drawer.getByRole('button', {name:'Edit assessment',exact:true}).click();
  assert.equal(await field('cmmcQuickStatus').inputValue(), 'I');
  await field('cmmcQuickStatus').selectOption({label:'Not implemented'});
  await field('cmmcQuickVerification').selectOption({label:'Gap identified'});
  await field('cmmcQuickNarrative').fill(narrative);
  await page.getByRole('button', {name:'Save assessment', exact:true}).click();
  await settle();
  await waitFor(async () => readAssessment(await workbook())?.implementation === narrative,
    'The CMMC assessment did not reach the saved workbook source.');
  await reload();

  const saved = await workbook();
  assert.equal(saved.client.client_id, clientId);
  const judgment = readAssessment(saved);
  assert.equal(judgment.framework_assessment_id, original.framework_assessment_id);
  assert.equal(judgment.status, 'needs_attention');
  assert.equal(judgment.verification, 'gap_identified');
  assert.equal(judgment.implementation, narrative);
  const native = (await records(clientId)).framework_assessments.find(row => row.framework_assessment_id === judgment.framework_assessment_id);
  const savedHistory = native.assessment_history.filter(entry => entry.implementation === narrative);
  assert.equal(savedHistory.length, 1);
  assert.equal(savedHistory[0].status, 'needs_attention');
  assert.equal(savedHistory[0].verification, 'gap_identified');
  assert.equal(savedHistory[0].by, 'qa-owner');
  assert.deepEqual(unaffectedAssessments(saved), unaffectedAssessments(before),
    'The save must leave all other CMMC requirements untouched');
  assert.equal(saved.records.revision, 0, 'Assessment Save does not write independent workbook inputs');
  assert.equal(Object.hasOwn(saved.records, 'posting'), false);
  assert.equal(Object.hasOwn(saved.records, 'plans'), false, 'A gap alone creates no separately saved plan');

  await route('client-brawndo-program');
  assert.equal(await workbookTab.count(), 0);
  await route('client-cyberdyne-program');
  await workbookTab.click();
  // Fixed oracle for the pinned 110-item fixture plus this one weighted gap.
  // Requirement 3.1.4 contributes one known point and no unresolved points.
  await checkScore(50,45,15);
  assert.equal(await submission.innerText(), submittedLabel);

  await selectView('POA&M work queue');
  assert.equal(await queue.innerText(),'24 of 24 active POA&M items');
  await poamSearch.fill(requirement);
  assert.equal(await queue.innerText(),'1 of 24 active POA&M items');
  assert.equal(await poamRow.count(), 1);
  await poamSearch.fill(poamId);
  assert.equal(await queue.innerText(),'1 of 24 active POA&M items');
  assert.equal(await poamRow.count(), 1);
  assert.equal(await poamRow.locator('[data-label="Status"] .st').innerText(), 'Open');
  assert.equal(await poamRow.locator('[data-label="Points"]').innerText(), '1 point');
  await openPoam.click();
  assert.match(await drawer.locator('.eyebrow').innerText(), /POAM-3\.1\.4 · AC\.L2-3\.1\.4$/);
  await drawer.getByRole('tab', {name:'Why this exists', exact:true}).click();
  assert.match(await drawer.getByRole('tabpanel').innerText(), /Potential candidate/);
  await drawer.getByRole('button', {name:'Close', exact:true}).click();
  const combined = await downloadWorkbook(page,workbookView.getByRole('button', {name:'Download Excel workbook',exact:true}));
  const workbookXml=strFromU8(combined['xl/workbook.xml']);
  for (const name of ['SPRS Scoring','5-Point POA&amp;M','3-Point POA&amp;M','1-Point POA&amp;M']) {
    assert.ok(workbookXml.includes('name="'+name+'"'), 'Missing combined workbook worksheet '+name);
  }
  assert.equal(cell(sheet(combined,1),'D10'),'Cyberdyne Systems');
  const dashboard=sheet(combined,2);
  for (const [ref,expected] of Object.entries({B8:'50',J8:'24',R8:'Not recorded'})) {
    assert.equal(cell(dashboard,ref),expected,'Workbook dashboard cell '+ref);
  }
  const scoring=sheet(combined,3);
  assert.equal(cell(scoring,'B7'),'50');
  assert.equal(cell(scoring,'E7'),'Not recorded');
  let deductions=0,pending=0;
  for (let index=11;index<=120;index++){
    deductions+=Number(cell(scoring,'I'+index));
    pending+=Number(cell(scoring,'P'+index));
  }
  assert.deepEqual({deductions,pending,range:[110-deductions,110-deductions+pending]},
    {deductions:60,pending:15,range:[50,65]});
  const scoreRow=rowWith(scoring,'B',requirement);
  for (const [column,expected] of Object.entries({E:'1',H:'NOT MET',I:'1',K:'Open',N:'Not implemented',O:'Gap identified',P:'0'})) {
    assert.equal(cell(scoreRow.body,column+scoreRow.row),expected,'SPRS scoring workbook column '+column);
  }
  const plan=rowWith(sheet(combined,6),'C',requirement);
  const workToComplete='Separate the duties of individuals to reduce the risk of malevolent activity without collusion.';
  for (const [column,expected] of Object.entries({D:'Open',E:narrative+'\n\nWork to complete: '+workToComplete,
    H:'Potential candidate',I:'1',Q:'NOT MET',R:'Open'})) {
    assert.equal(cell(plan.body,column+plan.row),expected,'POA&M workbook column '+column);
  }
  assert.equal(cell(scoreRow.body,'J'+scoreRow.row),cell(plan.body,'B'+plan.row),'Workbook links the same POA&M record.');

  const exports = (await records(clientId)).audit_logs.filter(event =>
    event.action === 'prepare-export' && event.entity_type === 'cmmc-workbook' &&
    event.client_id === clientId && event.user_id === 'qa-owner' && event.outcome === 'success');
  assert.equal(exports.filter(event=>event.entity_name==='WORKBOOK').length,1,'Combined native export audit receipt');
  return {clientId, requirement, assessmentId:judgment.framework_assessment_id, poamId,
    before:{workingScore:51, range:[51,66], knownDeduction:44, maximumDeduction:59, activePoamItems:23},
    after:{workingScore:50, range:[50,65], knownDeduction:45, maximumDeduction:60, activePoamItems:24,
      target:{status:'Open', points:1, eligibility:'Potential candidate'}},
    submissionUnchanged:true, otherRequirementsUnchanged:109, exports:['workbook']};
};
