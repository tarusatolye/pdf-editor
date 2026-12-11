// "About" and "What's new" are one window with two tabs: one menu entry, and
// every way of opening the release notes opens that window on the second tab.

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function jsFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) jsFiles(full, out);
    else if (/\.(js|jsx|ts)$/.test(name) && !/\.test\./.test(name) && !/\.generated\./.test(name)) out.push(full);
  }
  return out;
}

test('the File menu has one About entry and no separate What\'s new entry', () => {
  const menu = source('./app-menu/AppMenu.jsx');
  assert.equal((menu.match(/label=\{t\('about'\)\}/g) || []).length, 1);
  assert.match(menu, /openDialog\('about'\)/);
  assert.doesNotMatch(menu, /whats-new|whatsNew|WhatsNew/);
});

test('the dialog id "whats-new" is gone: nothing opens or registers it', () => {
  const host = source('./DialogHost.jsx');
  assert.doesNotMatch(host, /'whats-new'|WhatsNewDialog/);
  const root = fileURLToPath(new URL('../../', import.meta.url));
  for (const file of jsFiles(root)) {
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /(openDialog|closeDialog)\('whats-new'/, file);
    assert.doesNotMatch(text, /menu-whats-new/, file);
  }
});

test('the About window has the two tabs and honours the tab it is opened with', () => {
  const about = source('./dialogs/AboutDialog.jsx');
  assert.match(about, /const TABS = \['about', 'whats-new'\];/);
  assert.match(about, /props\.data\?\.tab === 'whats-new' \? 'whats-new' : 'about'/);
  assert.match(about, /role="tablist"/);
  assert.match(about, /role="tab"/);
  assert.match(about, /<WhatsNewPanel onClose=\{close\} \/>/);
  // The old content stays: version, virus link, update check.
  assert.match(about, /about-virus-warning/);
  assert.match(about, /checkForUpdates\(false\)/);
  assert.match(about, /version\(\)/);
  // The Close button is in the footer of both tabs, so it never moves.
  assert.match(about, /footer=\{footer\}/);
});

test('the release notes entries (ribbon, start-up) open the About window on its second tab', async () => {
  const { openWhatsNew, closeWhatsNew } = await import('../stores/whatsNewStore.js');
  const { getDialogs } = await import('../stores/dialogStore.js');
  openWhatsNew({ releases: [], activeLang: 'en' });
  const open = getDialogs();
  assert.equal(open.length, 1);
  assert.equal(open[0].name, 'about');
  assert.equal(open[0].data.tab, 'whats-new');
  closeWhatsNew();
  assert.equal(getDialogs().length, 0);
  const ribbon = source('./ribbon/HelpTab.jsx');
  assert.match(ribbon, /openWhatsNewManual\(\)/);
  assert.match(ribbon, /openDialog\('about'\)/);
});

test('both languages name the tabs; the old menu entry needs no key of its own', () => {
  for (const lang of ['tr', 'en']) {
    const json = JSON.parse(readFileSync(new URL(`../../i18n/locales/${lang}/appMenu.json`, import.meta.url), 'utf8'));
    assert.ok(json.aboutPanel.title && json.whatsNew.title && json.about, lang);
    assert.notEqual(json.aboutPanel.title, json.whatsNew.title, lang);
  }
});
