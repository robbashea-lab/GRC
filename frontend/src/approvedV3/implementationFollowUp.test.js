import {implementationFollowUpPolicyKeys, renderImplementationFollowUp} from './implementationFollowUp';

function showFollowUp({completed = false, writable = true, isRecurringReview, extraReviews = [], policies = []} = {}) {
  const screen = document.createElement('main');
  screen.innerHTML = `
    <section class="gn-assess-form">
      <button id="gn-assess-tab-ita" aria-selected="true">Items to address <span class="n">1</span></button>
      <div id="gn-assess-tabpanel">
        <div class="ita-wrap">
          <div class="ita-top">
            <button data-action="client-qs">Client questions</button>
            <button data-action="ita-add">Add item</button>
          </div>
          <div class="ita-row ${completed ? 'done' : ''}">
            <span class="st">Gap</span>
            <span class="ref-chip">SPM team</span>
            <div>
              <div class="ita-txt">Confirm inventory</div>
              <div class="sub">Added manually <button data-action="open-act" data-id="action-1">Pending validation</button></div>
            </div>
            <span class="ita-acts"><button data-action="ita-res" data-id="followup-1">Resolve</button></span>
          </div>
        </div>
      </div>
    </section>
    <button type="button" data-action="poam-from-assessment" data-id="3.4.1">POA&amp;M</button>`;
  const form = screen.querySelector('.gn-assess-form');
  const nativeResolve = form.querySelector('[data-action="ita-res"]');
  const context = {
    reviews: [{id: 'review-1', title: 'Asset inventory review', owner: 'Analyst', st: 'Scheduled', cad: 'q', due: '2027-01-21'}, ...extraReviews],
    isRecurringReview,
    policies,
    actions: [{id: 'action-1', title: '<b>Verify the updated inventory</b>', st: 'Pending validation', owner: 'Reviewer', findingId: 'finding-1'}],
    reviewCadences: {q: 'Quarterly'},
    formatDate: date => date,
    setupActivityKey: 'asset-inventory',
    writable,
  };
  renderImplementationFollowUp(form, context);
  renderImplementationFollowUp(form, context);
  return {form, nativeResolve};
}

test('follow-up preserves native actions and renders linked records once', () => {
  const {form, nativeResolve} = showFollowUp();
  const open = form.querySelector('[aria-labelledby="gn-follow-up-open"]');
  expect(form.querySelector('#gn-assess-tab-ita').textContent).toBe('Implementation Follow-up 1');
  expect(form.querySelector('[data-action="ita-add"]').textContent).toBe('Add follow-up');
  expect(form.querySelector('[data-action="ivs-item"]').dataset.val).toBe('asset-inventory');
  expect(open.querySelector('[data-action="ita-res"]')).toBe(nativeResolve);
  expect(open.querySelectorAll('[data-id="action-1"]')).toHaveLength(1);
  expect(open.querySelector('[data-id="review-1"]').textContent).toBe('Asset inventory review');
  expect(open.querySelector('[data-action="poam-from-assessment"]').dataset.id).toBe('3.4.1');
  expect(open.textContent).toContain('Analyst · Quarterly · Due 2027-01-21');
});

test('resolving a follow-up leaves linked corrective work awaiting native validation', () => {
  const {form} = showFollowUp({completed: true, writable: false});
  const open = form.querySelector('[aria-labelledby="gn-follow-up-open"]');
  const completed = form.querySelector('[aria-labelledby="gn-follow-up-completed"]');
  expect(form.querySelector('[data-action="ita-add"], [data-action="ita-res"], [data-action="ivs-item"]')).toBeNull();
  expect(open.querySelector('[data-id="action-1"]').textContent).toBe('<b>Verify the updated inventory</b>');
  expect(open.querySelector('[data-id="action-1"] b')).toBeNull();
  expect(open.querySelector('[data-id="review-1"]').closest('tr').lastElementChild.textContent).toBe('Scheduled');
  expect(open.querySelector('[data-id="action-1"]').closest('tr').lastElementChild.textContent).toBe('Pending validation');
  expect(completed.textContent).toContain('Confirm inventory');
});

test('an established schedule keeps its next operational review status and link', () => {
  const {form} = showFollowUp({
    isRecurringReview: review => review.cad === 'q',
    extraReviews: [
      {id:'missing-owner', title:'Unassigned review', owner:'Unassigned', st:'Scheduled', cad:'q', due:'2027-01-15'},
      {id:'future-one-time', title:'One-off review', owner:'Analyst', st:'Scheduled', cad:'1', due:'2027-01-22'},
      {id:'risk-review', title:'Risk review', owner:'Analyst', st:'Scheduled', cad:'q', due:'2027-01-28', link:{kind:'risk'}},
    ],
    policies: [
      {id:'Inventory Policy', title:'Inventory Policy', owner:'Policy owner', version:'2', st:'Approved'},
      {id:'Device Policy', title:'Device Policy', owner:'Policy owner', st:'Draft', linkable:false},
    ],
  });
  const open = form.querySelector('[aria-labelledby="gn-follow-up-open"]');
  const completed = form.querySelector('[aria-labelledby="gn-follow-up-completed"]');
  const review = completed.querySelector('[data-id="review-1"]').closest('tr');
  expect(review.textContent).toContain('Next due 2027-01-21 · Review status: Scheduled');
  expect(review.lastElementChild.textContent).toBe('Review established');
  expect(open.querySelector('[data-id="review-1"]')).toBeNull();
  expect(open.querySelector('[data-id="missing-owner"]').closest('tr').lastElementChild.textContent).toBe('Review setup incomplete');
  expect(open.querySelector('[data-id="future-one-time"]').closest('tr').lastElementChild.textContent).toBe('Scheduled');
  expect(form.querySelector('[data-id="risk-review"]')).toBeNull();
  const policy = completed.querySelector('[data-action="open-pol"][data-id="Inventory Policy"]').closest('tr');
  expect(policy.textContent).toContain('Policy owner · v2');
  expect(policy.lastElementChild.textContent).toBe('Policy approved');
  expect(open.textContent).toContain('Device Policy');
  expect(open.querySelector('[data-id="Device Policy"]')).toBeNull();
});

test('policy keys use the exact native client and framework with explicit unlink precedence', () => {
  const assessment = {client_id:'test-client', framework_key:'cis-ig1', definition_id:'1.1', framework_assessment_id:'cis-assessment',
    policy_link_ids:['keep','other-client','archived'], related_links:[{kind:'policies',id:'old'}]};
  const records = {
    framework_assessments: [
      assessment,
      {...assessment, framework_key:'hipaa', framework_assessment_id:'hipaa-assessment', policy_link_ids:['other-framework']},
    ],
    policies: [
      {client_id:'test-client', policy_id:'keep', source_record_id:'native-source-key'},
      {client_id:'other-client', policy_id:'other-client'},
      {client_id:'test-client', policy_id:'other-framework'},
      {client_id:'test-client', policy_id:'archived', archived:true},
      {client_id:'test-client', policy_id:'old'},
      {client_id:'test-client', policy_id:'old-direct', framework_assessment_id:'cis-assessment'},
    ],
  };
  expect(implementationFollowUpPolicyKeys(records, 'test-client', 'cis-ig1', '1.1')).toEqual(['native-source-key']);
  expect(implementationFollowUpPolicyKeys(records, 'test-client', 'hipaa', '1.1')).toEqual(['other-framework']);
  assessment.policy_link_ids = [];
  expect(implementationFollowUpPolicyKeys(records, 'test-client', 'cis-ig1', '1.1')).toEqual([]);
  delete assessment.policy_link_ids;
  expect(implementationFollowUpPolicyKeys(records, 'test-client', 'cis-ig1', '1.1')).toEqual(['old','old-direct']);
});