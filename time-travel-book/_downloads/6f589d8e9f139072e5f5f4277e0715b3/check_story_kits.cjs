#!/usr/bin/env node
'use strict';
/* Check story kits against the hard rules in parent-pwa/story-kits/README.md.
 * Run from the repository root: node scripts/check_story_kits.cjs
 */
const fs = require('fs');
const path = require('path');

const KIT_DIR = path.join(__dirname, '..', 'parent-pwa', 'story-kits');
const STAGES = new Set(['under-seven', 'seven-to-nine', 'nine-to-eleven', 'eleven-to-fourteen', 'fourteen-plus']);
const SPOKEN_BY = new Set(['character', 'storyteller', 'recorded-host']);
const DELIVERY = new Set(['live-adult', 'recorded-phrase']);
const LINE_STATUS = new Set(['confirmed', 'needs-speaker-confirmation', 'draft']);
const FORBIDDEN_KEY = /\b(child|user|person|profile|score|timer|reward|caption|subtitle|identif)\b/i;

const failures = [];
const warn = (msg) => console.log('WARN: ' + msg);
const fail = (kit, msg) => failures.push(`${kit}: ${msg}`);

function walk(value, keyPath, visit) {
  if (Array.isArray(value)) { value.forEach((v, i) => walk(v, `${keyPath}[${i}]`, visit)); return; }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) { visit(k, keyPath); walk(v, `${keyPath}.${k}`, visit); }
  }
}

function checkKit(file) {
  const rel = path.relative(process.cwd(), path.join(KIT_DIR, file));
  let kit;
  try { kit = JSON.parse(fs.readFileSync(path.join(KIT_DIR, file), 'utf8')); }
  catch (e) { fail(rel, 'invalid JSON: ' + e.message); return; }

  if (kit.$schema !== 'story-kit-v1') fail(rel, '$schema must be "story-kit-v1"');
  for (const field of ['id', 'title', 'stage', 'collection', 'purpose', 'cast', 'settings', 'lines', 'soundtrack', 'interactions', 'beats', 'seams', 'review', 'privacy']) {
    if (kit[field] === undefined) fail(rel, `missing required field "${field}"`);
  }
  if (kit.stage !== undefined && !STAGES.has(kit.stage)) fail(rel, `unknown stage "${kit.stage}"`);

  // No child data anywhere: forbidden keys at any depth.
  walk(kit, rel, (key, where) => {
    if (FORBIDDEN_KEY.test(key)) fail(where, `forbidden key "${key}" (child data must never appear in a kit)`);
  });

  const settingNames = new Set((kit.settings || []).map(s => s.name));
  const lineIds = new Set();
  for (const line of kit.lines || []) {
    if (!line.id || lineIds.has(line.id)) fail(rel, `line id missing or duplicated: ${line.id}`);
    lineIds.add(line.id);
    if (!SPOKEN_BY.has(line.spokenBy)) fail(rel, `line ${line.id}: spokenBy must be character, storyteller or recorded-host`);
    if (!DELIVERY.has(line.delivery)) fail(rel, `line ${line.id}: delivery must be live-adult or recorded-phrase`);
    if (!LINE_STATUS.has(line.status)) fail(rel, `line ${line.id}: status must be confirmed, needs-speaker-confirmation or draft`);
    if (line.delivery === 'recorded-phrase' && line.spokenBy !== 'character' && line.spokenBy !== 'recorded-host') {
      fail(rel, `line ${line.id}: a recorded phrase must be attributed to a character or host, never to the storyteller`);
    }
  }
  for (const setting of kit.settings || []) {
    if (!setting.name) fail(rel, 'setting without a name');
    if (setting.projection === undefined) fail(rel, `setting "${setting.name}": state whether projection is used`);
  }
  for (const interaction of kit.interactions || []) {
    if (!interaction.accessibilityAlternative) fail(rel, `interaction ${interaction.id}: accessibilityAlternative required`);
    if (interaction.effect === undefined) fail(rel, `interaction ${interaction.id}: effect required`);
  }
  const beatIds = new Set();
  for (const beat of kit.beats || []) {
    if (!beat.id || beatIds.has(beat.id)) fail(rel, `beat id missing or duplicated: ${beat.id}`);
    beatIds.add(beat.id);
    if (!settingNames.has(beat.setting)) fail(rel, `beat ${beat.id}: setting "${beat.setting}" is not in settings`);
  }
  for (const seam of kit.seams || []) {
    if (!seam.choice) fail(rel, `seam ${seam.id}: choice required`);
  }
  const review = kit.review || {};
  if (!review.record) fail(rel, 'review.record path required');
  else if (!fs.existsSync(path.join(__dirname, '..', review.record))) fail(rel, `review.record not found: ${review.record}`);
  if (review.status && !/piloted|built|candidate|held|missing|storyboard/.test(review.status)) {
    warn(`${rel}: review.status "${review.status}" is not a ledger status`);
  }
  if (typeof kit.privacy !== 'string' || !kit.privacy) fail(rel, 'privacy statement required');
}

const files = fs.readdirSync(KIT_DIR).filter(f => f.endsWith('.json'));
if (!files.length) { console.log('No kits found in ' + KIT_DIR); process.exit(0); }
for (const f of files) checkKit(f);

if (failures.length) {
  console.log('FAIL (' + failures.length + '):');
  for (const f of failures) console.log('  - ' + f);
  process.exit(1);
}
console.log('OK: ' + files.length + ' kit(s) checked, no violations.');
