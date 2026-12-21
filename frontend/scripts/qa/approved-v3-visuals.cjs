const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function verifySignedInVisuals({page, route, settle, evidenceDirectory}) {
  const workspace = page.locator('#v-client');
  const viewport = page.viewportSize();
  const screenshots = [];
  async function capture(screen) {
    if (!evidenceDirectory) return;
    fs.mkdirSync(evidenceDirectory, {recursive:true});
    const filename = 'signed-in-' + screen + '.png';
    await page.screenshot({path:path.join(evidenceDirectory,filename),animations:'disabled'});
    screenshots.push(filename);
  }

  await route('portfolio');
  const portfolio = page.locator('#v-portfolio');
  const directory = portfolio.getByRole('table');
  await portfolio.getByRole('heading', {level:1,name:'Client portfolio',exact:true}).waitFor();
  assert.deepEqual(await directory.getByRole('columnheader').allTextContents(),
    ['Client','Frameworks','GRC lead','Industry']);
  assert.equal(await portfolio.locator('#sort option[value="portfolio"]').textContent(),'Portfolio order');
  const brawndo = directory.getByRole('button', {name:'Open Brawndo overview',exact:true});
  await brawndo.waitFor();
  await capture('portfolio');
  await brawndo.click();
  await page.getByRole('button', {name:'Open client portal',exact:false}).click();

  await workspace.getByRole('heading', {level:1,name:'Brawndo',exact:true}).waitFor();
  for (const name of ['Domain implementation profile','Risk matrix','Priority work']) {
    await workspace.getByRole('heading', {name,exact:true}).waitFor();
  }
  await capture('dashboard');

  await route('client-brawndo-calendar');
  await workspace.getByRole('heading', {level:1,name:'Calendar',exact:true}).waitFor();
  const calendar = workspace.locator('.gn-work-calendar');
  await calendar.getByRole('radiogroup', {name:'Calendar view',exact:true}).getByRole('radio',{name:'Month',exact:true}).waitFor();
  await calendar.locator('.gn-calendar-grid').waitFor();
  const desktopWidths = await calendar.evaluate(panel=>({
    panel:panel.getBoundingClientRect().width,
    heading:panel.parentElement.querySelector('.dash-head').getBoundingClientRect().width,
  }));
  assert.ok(Math.abs(desktopWidths.panel - desktopWidths.heading) < 4, 'Calendar fills the desktop workspace.');
  await capture('calendar-desktop');
  try {
    await page.setViewportSize({width:390,height:900});
    await calendar.getByLabel('Jump to date', {exact:true}).waitFor();
    await workspace.locator('.gn-calendar-mobile-agenda').waitFor();
    await page.waitForFunction(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
    await capture('calendar-phone');
  } finally {
    await page.setViewportSize(viewport);
  }

  await route('client-brawndo-reviews');
  await workspace.getByRole('heading', {level:1,name:'Reviews',exact:true}).waitFor();
  await workspace.getByRole('heading', {name:'Reviews register',exact:true}).waitFor();
  await workspace.locator('.gn-review-row').first().waitFor();
  await capture('reviews');

  async function checkReportScope(clientRoute, clientName, framework) {
    await route(clientRoute);
    await workspace.getByRole('heading', {name:'Program Reports',exact:true}).waitFor();
    await workspace.getByRole('heading', {name:'Configure report',exact:true}).waitFor();
    const cover = workspace.locator('#rp-internal-preview .rp-internal-cover');
    await cover.waitFor();
    const text = await cover.innerText();
    assert.ok(text.includes(clientName), 'The report must display its saved client.');
    assert.match(text, framework, 'The report must display its selected framework.');
  }
  await checkReportScope('client-brawndo-reports', 'Brawndo', /CIS IG1/);
  await capture('brawndo-reports');
  await checkReportScope('client-cyberdyne-reports', 'Cyberdyne Systems', /CMMC (?:L|Level )2/);
  await capture('cyberdyne-reports');

  await route('client-brawndo-item-1.1');
  await workspace.getByRole('tab', {name:'Linked records',exact:true}).waitFor();
  await workspace.getByRole('tab', {name:'Implementation work',exact:true}).click();
  await settle();
  const work = workspace.getByRole('tabpanel');
  const views = work.getByRole('group', {name:'Implementation work view',exact:true});
  const open = views.locator('[data-gn-work-view="open"]');
  const completed = views.locator('[data-gn-work-view="completed"]');
  assert.equal(await open.getAttribute('aria-pressed'),'true');
  await work.getByRole('button', {name:'Add follow-up',exact:true}).waitFor();
  await capture('assessment-follow-up');
  await completed.click();
  await settle();
  assert.equal(await completed.getAttribute('aria-pressed'),'true');
  assert.equal(await open.getAttribute('aria-pressed'),'false');
  assert.equal(await work.getByRole('button', {name:'Add follow-up',exact:true}).count(),0);
  await work.locator('.gn-workbench-stack, .empty').first().waitFor();
  await capture('assessment-completed-work');

  await route('client-cyberdyne-program');
  await workspace.getByRole('tab', {name:'Assessment and Remediation Workbook',exact:true}).click();
  const workbook = workspace.locator('#gn-cmmc-workbook');
  await workbook.getByRole('heading', {name:'Assessment and Remediation Workbook',exact:true}).waitFor();
  for (const name of ['POA&M work queue','SPRS scoring register','Closeout history']) {
    await workbook.getByRole('tab', {name,exact:true}).waitFor();
  }
  await workbook.getByRole('button', {name:'Download Excel workbook',exact:true}).waitFor();
  await capture('cmmc-workbook');
  await route('portfolio');
  return {desktopWidths,phoneWidth:390,screenshots};
};
