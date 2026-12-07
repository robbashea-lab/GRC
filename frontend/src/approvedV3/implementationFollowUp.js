const styles = `
.approved-follow-up { padding:18px 22px; display:grid; gap:12px; min-width:0; }
.approved-follow-up h3 { margin:0; font-size:15px; }
.approved-follow-up-head, .approved-follow-up-buttons {
  display:flex; flex-wrap:wrap; align-items:center; gap:8px;
}
.approved-follow-up-head { justify-content:space-between; }
.approved-follow-up .cmmc-table table { min-width:480px; }
.approved-follow-up .ita-acts { flex-wrap:wrap; margin:6px 0 0; }
.approved-follow-up .empty { margin:0; padding:14px 0; }
`;

function textNode(doc, tag, value, className) {
  const node = doc.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function renderTable(doc, heading, rows, emptyMessage) {
  if (!rows.length) return textNode(doc, 'p', emptyMessage, 'empty');
  const container = doc.createElement('div');
  container.className = 'cmmc-table';
  const table = container.appendChild(doc.createElement('table'));
  table.setAttribute('aria-labelledby', heading.id);
  const labels = table.createTHead().insertRow();
  for (const label of ['Work or record', 'Details', 'Status']) {
    const header = textNode(doc, 'th', label);
    header.scope = 'col';
    labels.append(header);
  }
  const body = table.createTBody();
  for (const {title, details, status} of rows) {
    const row = body.insertRow();
    row.insertCell().append(title);
    row.insertCell().append(details);
    row.insertCell().append(status);
  }
  return container;
}

function isCompleted(status) {
  return ['completed', 'resolved', 'closed', 'done'].includes(String(status).toLowerCase());
}

// The native assessment's saved list takes precedence over older relationships.
export function implementationFollowUpPolicyKeys(records, clientId, frameworkKey, definitionId) {
  if (!clientId || !frameworkKey || !definitionId) return [];
  const matches = (records?.framework_assessments || []).filter(row =>
    row.client_id === clientId && row.framework_key === frameworkKey &&
    row.definition_id?.toLowerCase() === definitionId.toLowerCase(),
  );
  if (matches.length !== 1) return [];
  const assessment = matches[0];
  const explicit = Object.hasOwn(assessment, 'policy_link_ids');
  const related = (assessment.related_links || []).filter(link => link.kind === 'policies').map(link => link.id);
  const links = explicit ? assessment.policy_link_ids : related;
  const ids = new Set(Array.isArray(links) ? links : []);
  return (records?.policies || []).filter(policy =>
    policy.client_id === clientId && !policy.archived_at && !policy.archived &&
    (ids.has(policy.policy_id) || (!explicit && assessment.framework_assessment_id &&
      policy.framework_assessment_id === assessment.framework_assessment_id)),
  ).map(policy => String(policy.source_record_id || policy.policy_id));
}

function linkedRow(doc, record, action, kind, metadata) {
  const title = doc.createElement('div');
  if (record.linkable === false) {
    title.append(textNode(doc, 'strong', record.title));
  } else {
    const button = textNode(doc, 'button', record.title, 'link-btn');
    button.type = 'button';
    button.dataset.action = action;
    button.dataset.id = record.id;
    title.append(button);
  }
  title.append(textNode(doc, 'div', kind, 'sub'));
  return {title, details: metadata, status: record.st || (record.doneFlag ? 'Completed' : 'Not started')};
}

// Use the scoped assessment projection and existing native commands. The
// reference HTML's standalone stores and workflow handlers are not involved.
export function renderImplementationFollowUp(form, {
  reviews = [], policies = [], actions = [], reviewCadences = {}, formatDate = () => '', writable = true,
  setupActivityKey = null, isRecurringReview = () => false,
} = {}) {
  const tab = form.querySelector('#gn-assess-tab-ita');
  if (!tab) return;
  const doc = form.ownerDocument;
  const count = tab.querySelector('.n');
  tab.replaceChildren('Implementation Follow-up');
  if (count) tab.append(' ', count);
  if (tab.getAttribute('aria-selected') !== 'true') return;

  const wrap = form.querySelector('#gn-assess-tabpanel > .ita-wrap');
  if (!wrap || wrap.classList.contains('approved-follow-up')) return;
  if (!doc.getElementById('approved-follow-up-style')) {
    const style = textNode(doc, 'style', styles);
    style.id = 'approved-follow-up-style';
    doc.head.append(style);
  }
  wrap.className = 'approved-follow-up';

  const open = [];
  const completed = [];
  const openActionLinks = new Set();
  const completedActionLinks = new Set();
  const add = (row, done = isCompleted(row.status)) => (done ? completed : open).push(row);
  const poamLink = form.parentElement?.querySelector('[data-action="poam-from-assessment"]');

  for (const item of wrap.querySelectorAll('.ita-row')) {
    const done = item.classList.contains('done');
    const controls = item.querySelector('.ita-acts');
    const linkedAction = item.querySelector('[data-action="open-act"]');
    if (linkedAction) (done ? completedActionLinks : openActionLinks).add(linkedAction.dataset.id);
    const title = doc.createElement('div');
    title.append(textNode(doc, 'strong', item.querySelector('.ita-txt').textContent));
    const kind = item.querySelector('.st');
    if (kind) title.append(textNode(doc, 'div', kind.textContent, 'sub'));
    if (writable && controls) title.append(controls);

    const details = doc.createElement('div');
    const owner = item.querySelector('.ref-chip');
    if (owner) details.append(textNode(doc, 'div', owner.textContent));
    const note = item.querySelector('.sub');
    if (note) details.append(note);
    if (kind?.textContent.trim() === 'Gap' && poamLink) {
      const link = doc.createElement('div');
      link.append(poamLink.cloneNode(true));
      details.append(link);
    }

    add({title, details, status: done ? 'Completed' : 'Open'}, done);
  }

  const metadata = record => [
    record.owner || 'Unassigned',
    reviewCadences[record.cad],
    record.due && `Due ${formatDate(record.due)}`,
  ].filter(Boolean).join(' · ');
  for (const review of reviews) {
    if (review.link?.kind === 'risk' || /^risk(?: review)?$/i.test(review.type || '')) continue;
    const done = !!review.doneFlag || isCompleted(review.st);
    const recurring = !done && isRecurringReview(review);
    const established = recurring && !/^(cancelled|canceled|removed|skipped|needs scheduling)$/i.test(review.st || '') &&
      !!review.due && Number.isFinite(new Date(review.due).getTime()) && !!review.owner &&
      !/^(unassigned|owner unavailable)$/i.test(review.owner);
    const detail = recurring ? [
      review.owner,
      reviewCadences[review.cad],
      review.due && `Next due ${formatDate(review.due)}`,
      `Review status: ${review.st || 'Not started'}`,
    ].filter(Boolean).join(' · ') : metadata(review);
    const row = linkedRow(doc, review, 'open-rev', recurring ? 'Review setup' : 'Review', detail);
    if (recurring) row.status = established ? 'Review established' : 'Review setup incomplete';
    add(row, established || done);
  }
  for (const policy of policies) {
    const detail = [policy.owner || 'Unassigned', policy.version && policy.version !== '—' && `v${policy.version}`]
      .filter(Boolean).join(' · ');
    const row = linkedRow(doc, policy, 'open-pol', 'Policy setup', detail);
    const approved = policy.st === 'Approved';
    row.status = approved ? 'Policy approved' : policy.st || 'Needs creation';
    add(row, approved);
  }
  for (const action of actions) {
    const done = isCompleted(action.st);
    const id = String(action.id);
    if (openActionLinks.has(id) || (done && completedActionLinks.has(id))) continue;
    add(linkedRow(doc, action, 'open-act', action.findingId ? 'Corrective action' : 'Action item', metadata(action)), done);
  }

  const header = doc.createElement('div');
  header.className = 'approved-follow-up-head';
  const openHeading = textNode(doc, 'h3', 'Open follow-up');
  openHeading.id = 'gn-follow-up-open';
  header.append(openHeading);
  const buttons = doc.createElement('div');
  buttons.className = 'approved-follow-up-buttons';
  const clientQuestions = wrap.querySelector('[data-action="client-qs"]');
  const newItem = wrap.querySelector('[data-action="ita-add"]');
  if (clientQuestions) buttons.append(clientQuestions);
  if (writable && newItem) {
    newItem.textContent = 'Add follow-up';
    buttons.append(newItem);
  }
  if (writable && setupActivityKey) {
    const setup = textNode(doc, 'button', 'Set up review', 'ghost sm');
    setup.type = 'button';
    setup.dataset.action = 'ivs-item';
    setup.dataset.val = setupActivityKey;
    buttons.append(setup);
  }
  if (buttons.childElementCount) header.append(buttons);

  const completeHeading = textNode(doc, 'h3', 'Completed');
  completeHeading.id = 'gn-follow-up-completed';
  wrap.replaceChildren(
    header,
    renderTable(doc, openHeading, open, 'No open implementation follow-up.'),
    completeHeading,
    renderTable(doc, completeHeading, completed, 'No completed setup or implementation work.'),
  );
}
