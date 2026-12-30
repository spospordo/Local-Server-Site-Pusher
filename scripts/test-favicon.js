#!/usr/bin/env node

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pages = [
  'client.html',
  'kiosk.html',
  'admin/dashboard.html',
  'admin/login.html',
  'admin/webhooks.html',
  'public/index.html',
  'public/smart-mirror.html',
  'public/medications.html',
  'public/espresso-editor.html',
  'public/admin-air-quality-config.html'
];
const iconLink = '<link rel="icon" type="image/svg+xml" href="/public/favicon.svg">';

for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
  assert(head && head[0].includes(iconLink), `${page} is missing the favicon link in its head`);
}

const icon = fs.readFileSync(path.join(root, 'public/favicon.svg'), 'utf8');
assert.match(icon, /<svg\b[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
console.log(`Favicon links verified in ${pages.length} pages.`);
