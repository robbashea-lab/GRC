const assert = require('node:assert/strict');

module.exports = async function verifyImplementationFollowUp({page, action, field, route, settle, reload, api, records, waitFor}) {
  const clientId = 'v3sample_brawndo';
  const neighborId = 'v3sample_initech';
  const control = '1.1';
  const assessmentRoute = 'client-brawndo-item-' + control;
  const followUpText = 'Confirm the synthetic inventory owner for walkthrough QA.';
  const taskTitle = 'Walkthrough QA inventory owner confirmation';
  const taskDescription = 'Ask the synthetic owner to confirm the approved inventory handoff.';
  const gapText = 'Synthetic QA gap: the inventory has no named owner for exceptions.';
  const findingTitle = 'Walkthrough QA inventory exception ownership gap';
  const correctiveTitle = 'Walkthrough QA assign an inventory exception owner';
  const followUpTab = page.getByRole('tab', {name:'Follow-up',exact:true});
  const panel = page.locator('#gn-assess-tabpanel');
  const followUp = panel.getByText(followUpText, {exact:true});
  const openRow = text => panel.locator('.cmmc-assess-tab-content').getByRole('table')
    .getByRole('row').filter({hasText:text});
  const readAssessment = async id => {
    const row = (await records(id)).framework_assessments.find(row =>
      row.client_id === id && row.framework_key === 'cis-ig1' && row.definition_id === control);
    assert.ok(row, 'The synthetic client has an enrolled assessment for ' + control);
    return row;
  };
  const matchingItems = (assessment, text=followUpText) => (assessment.items_to_address || []).filter(item => item.text === text);
  const judgment = row => [row.status, row.verification, row.assessment_recorded_at];
  const openFollowUp = async () => {
    await followUpTab.click();
    await panel.getByRole('heading', {name:'Open follow-up', exact:true}).waitFor();
    await panel.getByRole('heading', {name:'Completed', exact:true}).waitFor();
    await settle();
  };
  const addItem = async (kind, text) => {
    await panel.getByRole('button', {name:'Add follow-up', exact:true}).click();
    await field('type').selectOption(kind);
    await field('text').fill(text);
    await action('dlg-run').click();
    await settle();
    await waitFor(async () => matchingItems(await readAssessment(clientId), text).length === 1,
      'The new Follow-up did not reach its exact native assessment.');
  };

  await route('portfolio');
  await page.getByRole('heading', {name:'Client portfolio', level:1, exact:true}).waitFor();
  await route(assessmentRoute);
  await page.getByRole('heading', {name:control+' assessment',exact:true}).waitFor();
  const before = await readAssessment(clientId);
  await openFollowUp();
  assert.equal(await followUp.count(), 0);
  await addItem('confirm', followUpText);
  const added = await readAssessment(clientId);
  const [item] = matchingItems(added);
  assert.ok(item.item_id);
  assert.equal(item.item_type, 'confirmation');
  assert.equal(item.state, 'open');
  assert.equal(added.framework_assessment_id, before.framework_assessment_id);
  assert.deepEqual(judgment(added), judgment(before), 'A confirmation leaves the assessment judgment unchanged.');

  await reload();
  await route(assessmentRoute);
  await openFollowUp();
  assert.equal(await followUp.count(), 1, 'Exactly one saved Follow-up is visible after reload.');
  const followUpRow = openRow(followUpText);
  await followUpRow.locator('[data-action="ita-act"]').click();
  await field('title').fill(taskTitle);
  await field('description').fill(taskDescription);
  await field('owner').selectOption({label:'QA Owner'});
  await action('dlg-run').click();
  await settle();
  await waitFor(async () => Boolean(matchingItems(await readAssessment(clientId))[0]?.task_id),
    'The Follow-up did not save its linked native Action identity.');
  const linked = await readAssessment(clientId);
  const [linkedItem] = matchingItems(linked);
  assert.equal(linkedItem.item_id, item.item_id);
  const linkedTasks = (await records(clientId)).tasks.filter(row => row.assessment_item_id === item.item_id);
  assert.equal(linkedTasks.length, 1);
  const [task] = linkedTasks;
  assert.equal(task.task_id, linkedItem.task_id);
  assert.equal(task.framework_assessment_id, before.framework_assessment_id);
  assert.equal(task.client_id, clientId);
  assert.equal(task.framework_key, 'cis-ig1');
  assert.equal(task.title, taskTitle);
  assert.equal(task.description, taskDescription);
  assert.equal(task.assignee_id, 'qa-owner');

  await reload();
  await route(assessmentRoute);
  await openFollowUp();
  assert.equal(await followUp.count(), 1);
  const linkedButton = followUpRow.locator('[data-action="open-act"][data-id="' + task.task_id + '"]');
  await linkedButton.click();
  const drawer = page.locator('#drawer');
  await drawer.getByRole('heading', {level:2,name:taskTitle,exact:true}).waitFor();
  const closeDrawer = drawer.getByRole('button', {name:'Close', exact:true});
  await closeDrawer.click();
  await route('client-brawndo-actions');
  await page.getByRole('searchbox', {name:'Search action items'}).fill(taskTitle);
  const actionRow = page.locator('#wk-reg [data-action="open-act"][data-id="' + task.task_id + '"]');
  assert.match(await actionRow.innerText(), /Walkthrough QA inventory owner confirmation/);

  await route(assessmentRoute);
  await openFollowUp();
  await addItem('gap', gapText);
  const gapRow = openRow(gapText);
  await gapRow.getByRole('button', {name:'Assign corrective action', exact:true}).click();
  await field('finding').fill(findingTitle);
  await field('title').fill(correctiveTitle);
  await field('owner').selectOption({label:'QA Owner'});
  await action('dlg-run').click();
  await settle();
  await waitFor(async () => Boolean(matchingItems(await readAssessment(clientId), gapText)[0]?.finding_id),
    'The saved Gap did not retain its exact Finding identity.');
  const assessmentAfterGap = await readAssessment(clientId);
  const [gap] = matchingItems(assessmentAfterGap, gapText);
  assert.equal(gap.item_type, 'gap');
  assert.notEqual(gap.item_id, item.item_id, 'A new item keeps its own saved identity after reload.');
  assert.equal(matchingItems(assessmentAfterGap)[0]?.task_id, task.task_id,
    'Adding another follow-up retains the first item and its Action.');
  assert.deepEqual(judgment(assessmentAfterGap), judgment(before), 'Raising the Finding leaves the assessment judgment unchanged.');
  const savedWork = await records(clientId);
  const [finding] = savedWork.findings.filter(row => row.finding_id === gap.finding_id);
  assert.equal(finding?.title, findingTitle);
  assert.equal(finding.assessment_item_id, gap.item_id);
  assert.equal(finding.framework_assessment_id, before.framework_assessment_id);
  const correctiveTasks = savedWork.tasks.filter(row => row.finding_id === finding.finding_id);
  assert.equal(correctiveTasks.length, 1);
  const [correctiveTask] = correctiveTasks;
  assert.equal(correctiveTask.task_id, finding.primary_task_id);
  assert.equal(correctiveTask.client_id, clientId);
  assert.equal(correctiveTask.title, correctiveTitle);
  await reload();
  await route(assessmentRoute);
  await openFollowUp();
  await gapRow.locator('[data-action="open-act"][data-id="' + correctiveTask.task_id + '"]').click();
  await drawer.getByRole('heading', {level:2,name:correctiveTitle,exact:true}).waitFor();
  assert.equal(await gapRow.getByRole('button', {name:'Assign corrective action', exact:true}).count(), 0);
  await closeDrawer.click();

  await route('client-initech-item-' + control);
  assert.match(await page.locator('#v-client .item-head .eyebrow').innerText(), /INITECH/);
  await openFollowUp();
  assert.equal(await followUp.count(), 0);
  assert.equal(await panel.locator('[data-id="' + task.task_id + '"]').count(), 0);
  assert.equal(await gapRow.count(), 0);
  assert.equal(matchingItems(await readAssessment(neighborId)).length, 0);
  assert.ok(!(await records(neighborId)).tasks.some(row => row.task_id === task.task_id));

  const cmmcClientId = 'v3sample_cyberdyne';
  await route('client-cyberdyne-program');
  await page.getByRole('tab', {name:'Assessment and Remediation Workbook', exact:true}).click();
  const queue = page.getByRole('table', {name:'POA&M work queue',exact:true});
  await queue.waitFor();
  const poam = await api('/frameworks/cmmc/workbook?client_id=' + cmmcClientId);
  assert.equal(poam.client?.client_id, cmmcClientId);
  assert.equal(poam.data?.configuration?.level, 2);
  assert.equal(poam.data?.assessments?.length, 110);

  return {clientId, scope:'cis-ig1', control, assessmentId:before.framework_assessment_id,
    followUpId:item.item_id, linkedTaskId:task.task_id, reloaded:true, verifiedIsolationFrom:neighborId,
    gap:{itemId:gap.item_id, findingId:finding.finding_id, correctiveTaskId:correctiveTask.task_id},
    cmmc:{clientId:cmmcClientId, level:2, requirementCount:110}};
};
