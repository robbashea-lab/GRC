"""Approved POA&M layout layered onto the pinned authenticated workspace.

Design source: GoverNara-Control-Follow-Up-Updated (14).html
SHA-256: e25b66ba653fbca7a8f36a34b0c37798122daf9b193cb02b191eae7cfb90b653

The workspace keeps its native requirement IDs, saved workbook, scoring,
assessment closeout and download commands. Only the styling, display
functions and filters are replaced here.
"""

import re

POAM_STYLE = r"""<style id="gn-cmmc-poam-workspace">
.gn-poam-tabs {display:flex;flex-wrap:wrap;gap:0 17px;padding:0 20px;border-bottom:1px solid var(--divider)}
.gn-poam-tabs button {min-height:40px;display:inline-flex;align-items:center;gap:5px;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--muted);font-size:12px;font-weight:600;padding:7px 1px 6px;white-space:nowrap}
.gn-poam-tabs button:hover,.gn-poam-tabs button[aria-pressed="true"] {color:var(--accent)}
.gn-poam-tabs button[aria-pressed="true"] {border-bottom-color:var(--accent)}
.gn-poam-count {font-size:10px;font-weight:650;padding:0 5px;border-radius:9px;background:var(--surface-2);color:var(--muted)}
.gn-poam-tabs button[aria-pressed="true"] .gn-poam-count {background:var(--accent-soft);color:var(--accent)}
.gn-poam-toolbar {margin:0;padding:10px 16px;border-bottom:1px solid var(--divider);align-items:center}
.gn-poam-toolbar .cmmc-group-search {flex:1 1 245px}
.gn-poam-toolbar select {max-width:240px;min-width:0}
.gn-poam-summary .cmmc-kpis {border-top:0}
.gn-poam-table-frame {container-type:inline-size;overflow-x:auto}
.gn-poam-table {width:100%;border-collapse:collapse;table-layout:fixed;text-align:left;font-size:12px}
.gn-poam-table th {color:var(--label);font-weight:650}
.gn-poam-table thead th {font-size:10px;text-transform:uppercase;letter-spacing:.045em;background:var(--surface-header,var(--surface-2))}
.gn-poam-table :is(th,td) {padding:9px 9px;vertical-align:top;border-bottom:1px solid var(--divider);overflow-wrap:anywhere}
.gn-poam-table :is(th,td):first-child {padding-inline-start:15px}
.gn-poam-table tbody tr:last-child :is(th,td) {border-bottom:0}
.gn-poam-table tbody tr {cursor:pointer}
.gn-poam-table tbody tr:nth-child(even) {background:var(--surface-2)}
.gn-poam-table tbody tr:hover,.gn-poam-table tbody tr:focus-within {background:var(--hover)}
.gn-poam-table thead th:nth-child(1) {width:120px}
.gn-poam-table thead th:nth-child(3) {width:121px}
.gn-poam-table thead th:nth-child(4) {width:104px}
.gn-poam-table thead th:nth-child(5) {width:99px}
.gn-poam-table thead th:nth-child(6) {width:92px}
.gn-poam-table thead th:nth-child(7) {width:20%}
.gn-poam-table thead th:nth-child(8) {width:28px}
.gn-poam-table .ref-chip {font-size:10.5px;white-space:nowrap;max-width:100%}
.gn-poam-table .st {font-size:11px;white-space:normal}
.gn-poam-title,.gn-poam-milestone {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.gn-poam-title {font-weight:650;line-height:1.4}
.gn-poam-meta {display:block;margin-top:3px;font-size:11px;line-height:1.4}
.gn-poam-points {overflow-wrap:normal}
.gn-poam-chevron {color:var(--muted)}
.gn-poam-chevron svg {width:13px;height:13px}
.gn-poam-review-note {margin:10px 16px 0}
.gn-poam-pending,.gn-poam-eligibility {padding:12px 16px;border-block-end:1px solid var(--divider)}
.gn-poam-pending {border-block-start:1px solid var(--divider);border-block-end:0}
.gn-poam-eligibility h3,.gn-poam-pending h3 {font-size:13px;margin:0 0 7px;font-weight:650}
.gn-poam-eligibility .cmmc-inline+.cmmc-inline {margin-top:10px}
.gn-poam-eligibility .cmmc-source {margin:8px 0 0}
.gn-poam-eligibility .gn-poam-blockers {margin:8px 0;color:var(--muted);font-size:12px}
@container (max-width:810px) {
  .gn-poam-table thead th:nth-child(7),.gn-poam-table .gn-poam-next {display:none}
}
@container (max-width:650px) {
  .gn-poam-table,.gn-poam-table tbody {display:block}
  .gn-poam-table thead {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .gn-poam-table tbody tr {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 12px;padding:9px 12px;border-bottom:1px solid var(--divider)}
  .gn-poam-table tbody tr:last-child {border-bottom:0}
  .gn-poam-table tbody :is(th,td) {min-width:0;padding:0;border:0}
  .gn-poam-table tbody .gn-poam-ref {padding-inline-start:0}
  .gn-poam-table :is(.gn-poam-ref,.gn-poam-requirement,.gn-poam-next) {grid-column:1/-1}
  .gn-poam-table .gn-poam-next {display:block}
  .gn-poam-table .gn-poam-chevron {display:none}
  .gn-poam-table tbody td[data-label]::before {content:attr(data-label);display:block;color:var(--muted);font-size:10px}
}
@media(max-width:650px) {
  .gn-poam-tabs {gap:0 11px;padding-inline:12px}
  .gn-poam-tabs button {min-height:35px}
  .gn-poam-toolbar {padding-inline:10px}
  .gn-poam-toolbar .cmmc-group-search {flex-basis:100%;max-width:none;min-width:0}
  .gn-poam-toolbar select {flex:1 1 130px;max-width:none}
}

</style>
""".encode()

POAM_RENDERERS = r"""function cmmcPoamActiveRows(rows) {
  return rows.filter(row => row.status !== "Closed");
}
function cmmcPoamQueue(data, f) {
  const view = f.poamWorkbookView || "active";
  const query = (f.poamQuery || "").trim().toLowerCase();
  const family = f.poamFamily || "";
  const status = view === "closed" ? "" : f.poamStatus || "";
  const active = cmmcPoamActiveRows(data.rows);
  const source = view === "closed" ? data.rows.filter(row => row.status === "Closed") :
    view === "eligibility" ? active.filter(row => row.eligibility === "blocked") :
    active.filter(row => cmmcPoamInBucket(row, f.poamView));
  const visible = source.filter(row =>
    (!status || row.status === status) && (!family || cmmcPoamFamily(row).key === family) &&
    (cmmcPoamId(row).toLowerCase().includes(query) || cmmcPoamMatches(row, query)))
    .sort((a,b) => cmmcPoamCompare(a,b,f.poamSort || "priority"));
  return {view, source, visible, filtered: Boolean(query || family || status)};
}
function cmmcPoamQueueSummary(queue) {
  return queue.visible.length + " of " + plural(queue.source.length,"work item") + " shown";
}
function cmmcPoamRegisterRows(rows, view) {
  const cell = (label, content, className = "") => '<td'+(label?' data-label="'+label+'"':'')+
    (className?' class="'+className+'"':'')+'>'+content+'</td>';
  return rows.map(row => {
    const overdue = row.status !== "Closed" && row.due && dayDiff(fromIso(cmmcIso(row.due)),TODAY) < 0;
    const hint = row.status === "Closed" && row.currentGap ? "Reassessment pending" :
      row.status !== "Closed" && row.assessmentChanged ? "Assessment changed · Review closeout" :
      row.source?.withheld ? "Scoring input needed" : "";
    const family = cmmcPoamFamily(row);
    const title = row.title || row.practice;
    const last = view === "eligibility" ? row.eligibilityReason :
      row.milestone || (row.status === "Closed" ? "—" : "Plan needed");
    const reference = cmmcPoamId(row);
    const points = row.bucket === "prerequisite" ? "SSP prerequisite" :
      row.bucket === "unresolved" ? "Scoring review" : row.pointLabel;
    return '<tr data-action="poam-open" data-id="'+esc(row.id)+'">'+
      '<th scope="row" class="gn-poam-ref"><button class="ref-chip mono" type="button" data-action="poam-open" data-id="'+esc(row.id)+
      '" aria-label="Open '+esc(reference+' · '+title)+'">'+esc(reference)+'</button></th>'+
      cell("",'<strong class="gn-poam-title">'+esc(title)+'</strong><span class="sub gn-poam-meta">'+
        esc([row.practice,family.name].filter(Boolean).join(" · "))+'</span>',"gn-poam-requirement")+
      cell("Status",cmmcPoamStatus(row)+(hint?'<span class="sub gn-poam-meta">'+esc(hint)+'</span>':""))+
      cell("Owner",cmmcValue(row.owner,"Unassigned"))+
      cell("Target date",esc(cmmcWhen(row.due))+(overdue?'<span class="sub gn-poam-meta cmmc-overdue">Overdue</span>':""))+
      cell("Point impact",esc(points),"gn-poam-points")+
      cell(view==="eligibility"?"Eligibility reason":"Next milestone",'<span class="gn-poam-milestone">'+esc(last)+'</span>',"gn-poam-next")+
      cell("",'<span aria-hidden="true">'+ICON.chev+'</span>',"gn-poam-chevron")+'</tr>';
  }).join("");
}
function cmmcPoamQueueToolbar(f, queue, rows) {
  const option = (value,label,selected) => '<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';
  const families = new Map(rows.map(row => {
    const family = cmmcPoamFamily(row);
    return [family.key,family.name];
  }));
  const familyOptions = Array.from(families).sort((a,b) => a[1].localeCompare(b[1]))
    .map(([key,name]) => option(key,name,f.poamFamily)).join("");
  const statuses = CMMC_POAM_STATUSES.filter(status => status !== "Closed");
  return '<div class="toolbar gn-poam-toolbar"><label class="field cmmc-group-search" for="cmmc-poam-search"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg><span class="sr">Search work items</span><input id="cmmc-poam-search" type="search" placeholder="Search ID, requirement, owner or milestone" autocomplete="off" value="'+esc(f.poamQuery || "")+'"></label>'+
    '<label class="sr" for="cmmc-poam-family">Requirement family</label><select class="select" id="cmmc-poam-family">'+
    option("","All families",f.poamFamily)+familyOptions+'</select>'+
    (queue.view==="closed" ? "" : '<label class="sr" for="cmmc-poam-status">Work status</label><select class="select" id="cmmc-poam-status">'+
      option("","All statuses",f.poamStatus)+statuses.map(status => option(status,status,f.poamStatus)).join("")+'</select>')+
    '<label class="sr" for="cmmc-poam-sort">Sort work items</label><select class="select" id="cmmc-poam-sort">'+
    [["priority","Recommended priority"],["due","Target date"],["points","Point impact"],["owner","Owner"]]
      .map(([value,label]) => option(value,label,f.poamSort || "priority")).join("")+'</select>'+
    '<button class="ghost sm" type="button" data-action="poam-clear-filters" id="cmmc-poam-clear"'+(queue.filtered?"":" hidden")+'>Clear filters</button></div>';
}
function cmmcPoamQueueRegister(queue) {
  const columns = ["POA&M ID","Requirement","Status","Owner","Target date","Point impact",
    queue.view==="eligibility"?"Eligibility reason":"Next milestone",""];
  return '<div class="gn-poam-table-frame"><table class="gn-poam-table" aria-label="POA&amp;M work items"'+(queue.visible.length?"":" hidden")+'>'+
    '<thead><tr>'+columns.map(label => '<th scope="col">'+(label?esc(label):'<span class="sr">Open record</span>')+'</th>').join("")+'</tr></thead>'+
    '<tbody id="cmmc-poam-items">'+cmmcPoamRegisterRows(queue.visible,queue.view)+'</tbody></table></div>'+
    '<div class="empty" id="cmmc-poam-empty"'+(queue.visible.length?' hidden':'')+'>No work items match this view.</div>'+
    '<p class="cmmc-work-legend" id="cmmc-poam-results" aria-live="polite">'+esc(cmmcPoamQueueSummary(queue))+'</p>';
}
function cmmcPoamPendingInputs(ctx) {
  const rows = ctx.model.needsReview.filter(row => row.state === "unassessed" || row.state === "applicability");
  if (!rows.length) return "";
  return '<section class="gn-poam-pending"><h3>Requirements still to assess or scope</h3><div class="cmmc-review-list">'+
    rows.map(row => '<div>'+cmmcRowLink(row)+'<span>'+esc(row.reviewReason || "")+'</span></div>').join("")+'</div></section>';
}
function cmmcPoamRegister(data, ctx) {
  const f = fwState(), view = f.poamWorkbookView || "active", rows = data.rows;
  const point = view === "active" ? f.poamView || "" : "";
  const active = cmmcPoamActiveRows(rows);
  const closed = rows.filter(row => row.status === "Closed");
  const activities = cmmcPoamEvents(rows).filter(entry => entry.event.action !== "Detected");
  const controls = [["active","Overview",active.length],...[
    ["5","5-point"],["3","3-point"],["1","1-point"],["review","Scoring & SSP"]
  ].map(([key,label]) => [key,label,active.filter(row => cmmcPoamInBucket(row,key)).length]),
  ["eligibility","Eligibility",null],["closed","Closed",closed.length],["activity","Activity",activities.length]];
  const tabs = '<div class="gn-poam-tabs" role="group" aria-label="POA&amp;M workbook view">'+controls.map(([key,label,count]) =>
    '<button type="button" data-action="poam-view" data-val="'+key+'" aria-pressed="'+((point||view)===key)+'">'+esc(label)+
    (count===null?"":' <span class="gn-poam-count num">'+count+'</span>')+'</button>').join("")+'</div>';
  const history = view === "activity";
  let body;
  if (history) {
    body = activities.length?'<div class="cmmc-table"><table aria-label="POA&M workbook activity"><thead><tr><th scope="col">When</th><th scope="col">Item</th><th scope="col">Activity</th><th scope="col">Recorded by</th></tr></thead><tbody>'+
      activities.map(entry => '<tr><td>'+esc(cmmcPoamTime(entry.event.at))+'</td><th scope="row">'+cmmcPoamButton("poam-open",entry.row,cmmcPoamId(entry.row),"link-btn")+'</th><td><strong>'+esc(entry.event.action==="Status changed"?entry.event.status:entry.event.action)+'</strong><div class="sub cmmc-preline">'+esc(entry.event.note || "")+'</div></td><td>'+esc(entry.event.by || "—")+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">No workbook activity recorded.</div>';
  } else {
    const queue = cmmcPoamQueue(data,f);
    body = (view==="eligibility"?'<section class="gn-poam-eligibility">'+cmmcConditional(ctx)+'</section>':point==="review"?
      '<p class="note gn-poam-review-note">Review the SSP prerequisite and resolve open scoring inputs. <button class="link-btn" type="button" data-action="fw-tab" data-val="cmmc-score">Open the score calculation</button></p>':"")+
      cmmcPoamQueueToolbar(f,queue,rows)+cmmcPoamQueueRegister(queue)+(point==="review"?cmmcPoamPendingInputs(ctx):"");
  }
  return '<section class="panel cmmc-panel gn-poam-register"><div class="panel-head"><div><h2 class="panel-title">'+
    (history?'Workbook activity':'Remediation work queue')+'</h2><div class="panel-desc">'+
    (history?'Plan updates, status changes and closeout decisions':'Find, prioritize and review individual remediation items.')+
    '</div></div></div>'+tabs+body+'</section>';
}
function renderCmmcPoam(c, ctx) {
  const workbook = cmmcPoamWorkbook(ctx), rows = workbook.rows;
  const closed = rows.filter(row => row.status === "Closed"), open = rows.filter(row => row.status !== "Closed");
  const reassess = closed.filter(row => row.currentGap).length, summary = cmmcScoreSummary(ctx);
  return '<section class="panel cmmc-panel cmmc-summary-panel gn-poam-summary"><div class="panel-head"><div><h2 class="panel-title">Plan of Action &amp; Milestones</h2><div class="panel-desc">CMMC Level 2 · Remediation workspace</div></div>'+
    cmmcDocumentControl(c,"poam-export","Download POA&M workbook","cta")+'</div>'+
    '<div class="cmmc-kpis">'+cmmcKpi("Active work items",open.length,"Assessed gaps and retained plans")+
    cmmcKpi("Plans to complete",open.filter(cmmcPoamPlanNeeded).length,"Owner, milestone or target missing")+
    cmmcKpi("Ready for review",open.filter(row => row.status === "Ready for review").length,"Validate the implementation and evidence")+
    cmmcKpi("Closed items",closed.length,reassess?plural(reassess,"item")+" awaiting reassessment":"Retained for traceability")+'</div>'+
    '<div class="note cmmc-inline">Closing a work item records remediation. Saved assessment decisions determine score credit.'+
    '<button class="link-btn" type="button" data-action="fw-tab" data-val="cmmc-score">'+esc(summary.label)+' · '+esc(summary.display)+'</button></div></section>'+
    cmmcPoamRegister(workbook,ctx);
}
""".encode()

POAM_FILTER_ACTIONS = r"""  if (action==="poam-view" || action==="poam-points") {
    const selected = value || "active";
    if (!["active","5","3","1","review","eligibility","closed","activity"].includes(selected)) return true;
    const point = ["5","3","1","review"].includes(selected);
    state.poamCloseout = !!document.querySelector(".cmmc-closeout[open]");
    state.poamWorkbookView = point ? "active" : selected;
    state.poamView = point ? selected : "";
    renderProgram();
    refocus('[data-action="poam-view"][data-val="'+selected+'"]');
    return true;
  }
  if (action==="poam-clear-filters") {
    state.poamQuery = state.poamFamily = state.poamStatus = "";
    for (const id of ["cmmc-poam-search","cmmc-poam-family","cmmc-poam-status"]) {
      const control = $(id);
      if (control) control.value = "";
    }
    cmmcPoamRefreshSearch(workbook);
    refocus("#cmmc-poam-search");
    return true;
  }
""".encode()

POAM_FILTER_EVENTS = r"""function cmmcPoamRefreshSearch(data) {
  const body = $("cmmc-poam-items");
  if (!body) return;
  if (!data) {
    const client = byId(S.clientId), program = client && cmmcWorkspaceProgram(client);
    if (!program || regFor(client)!==program.reg) return;
    data = cmmcPoamWorkbook(cmmcWorkspace(client,program));
  }
  const queue = cmmcPoamQueue(data,fwState());
  body.innerHTML = cmmcPoamRegisterRows(queue.visible,queue.view);
  body.closest("table").hidden = !queue.visible.length;
  $("cmmc-poam-empty").hidden = !!queue.visible.length;
  $("cmmc-poam-clear").hidden = !queue.filtered;
  const results = $("cmmc-poam-results"), summary = cmmcPoamQueueSummary(queue);
  if (results.textContent!==summary) results.textContent = summary;
}
document.addEventListener("input",function(event){
  if (event.target.id!=="cmmc-poam-search") return;
  fwState().poamQuery = event.target.value;
  cmmcPoamRefreshSearch();
});
document.addEventListener("change",function(event){
  const keys = {"cmmc-poam-family":"poamFamily","cmmc-poam-status":"poamStatus","cmmc-poam-sort":"poamSort"};
  const key = keys[event.target.id];
  if (!key) return;
  fwState()[key] = event.target.value;
  cmmcPoamRefreshSearch();
});
""".encode()


def _replace_section(source, start, end, replacement):
    if source.count(start) != 1 or source.count(end) != 1:
        raise ValueError(f'The pinned POA&M section changed: {start.decode()}')
    first = source.index(start)
    last = source.find(end, first + len(start))
    if last < 0:
        raise ValueError(f'The pinned POA&M section is out of order: {start.decode()}')
    return source[:first] + replacement + source[last:]


def apply_poam_presentation(source: bytes) -> bytes:
    """Apply the newer workbook design after validation of the pinned HTML."""
    source, style_count = re.subn(
        rb'<style id="poam-family-register">.*?</style>\n',
        lambda _match: POAM_STYLE,
        source,
        flags=re.DOTALL,
    )
    if style_count != 1:
        raise ValueError('The pinned POA&M style changed')
    replacements = (
        (b'function cmmcPoamCard(', b'function cmmcPoamFamily(', b''),
        (b'function cmmcPoamQueue(data,f)', b'function cmmcPoamEvidence(', POAM_RENDERERS),
        (b"  if (action==='poam-family-toggle' || action==='poam-family-expand')",
         b'  if (action==="poam-export")', POAM_FILTER_ACTIONS),
        (b'function cmmcPoamRefreshSearch(data)', b'function cmmcSspCommit(', POAM_FILTER_EVENTS),
    )
    for start, end, replacement in replacements:
        source = _replace_section(source, start, end, replacement)
    return source
