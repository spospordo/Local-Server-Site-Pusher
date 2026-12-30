#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const { createRequire } = require('module');

const modulePath = path.join(__dirname, '..', 'modules', 'smartmirror.js');
const moduleRequire = createRequire(modulePath);
const logger = new Proxy({ categories: { SMART_MIRROR: 'SMART_MIRROR' } }, {
  get: (target, key) => target[key] || (() => {})
});
const testConfig = { calendarCacheTTL: 600, calendarEventFilters: { enabled: false, rules: [] } };
const context = {
  require: name => name === './logger' ? logger : moduleRequire(name),
  module: { exports: {} },
  __dirname: path.dirname(modulePath),
  process, console, Buffer, URL, testConfig
};
vm.runInNewContext(
  fs.readFileSync(modulePath, 'utf8') + '\nloadConfig = () => testConfig;',
  context,
  { filename: modulePath }
);
const smartMirror = context.module.exports;

function event(id, days, title) {
  const date = new Date(Date.now() + days * 86400000).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return `BEGIN:VEVENT\r\nUID:${id}\r\nDTSTART:${date}\r\nDTEND:${date}\r\nSUMMARY:${title}\r\nEND:VEVENT\r\n`;
}

function calendar(events) {
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//test//calendar//EN\r\n${events}END:VCALENDAR\r\n`;
}

async function main() {
  const requests = {};
  const feeds = {
    '/one': calendar(event('past', -2, 'Past') + event('hidden', 2, 'Hide me') + event('near', 3, 'Visible') + event('far', 45, 'Later')),
    '/two': calendar(event('other', 4, 'Second feed')),
    '/far': calendar(event('later', 45, 'Beyond window')),
    '/many': calendar(Array.from({ length: 12 }, (_, i) => event(`many${i}`, i + 1, `Event ${i}`)).join(''))
  };
  const server = http.createServer((req, res) => {
    requests[req.url] = (requests[req.url] || 0) + 1;
    const body = feeds[req.url];
    if (!body) {
      res.writeHead(404).end();
    } else if (req.headers['if-none-match'] === '"calendar"') {
      res.writeHead(304).end();
    } else {
      res.setHeader('ETag', '"calendar"');
      if (req.url === '/two') res.setHeader('Content-Encoding', 'gzip');
      res.end(req.url === '/one' || req.url === '/two' ? zlib.gzipSync(body) : body);
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    testConfig.calendarEventFilters = {
      enabled: true,
      rules: [{ keywords: ['hide'], action: 'hide' }]
    };
    const urls = [`${base}/one`, `${base}/two`];
    testConfig.widgets = { calendar: { calendarUrls: urls } };
    const mirror = await smartMirror.fetchCalendarEvents(urls);
    assert.strictEqual(smartMirror.getCalendarCacheStatus().isValid, true);
    testConfig.widgets.calendar.calendarUrls = [`${base}/far`];
    assert.strictEqual(smartMirror.getCalendarCacheStatus().hasData, false);
    assert.strictEqual(smartMirror.getCalendarCacheStatus().isValid, false);
    testConfig.widgets.calendar.calendarUrls = urls;
    assert.deepStrictEqual(Array.from(mirror.events, e => e.title), ['Visible', 'Second feed']);
    assert.strictEqual(mirror.calendarSummary.upcoming, 3);
    assert.strictEqual(mirror.calendarSummary.shown, 2);
    assert.strictEqual(mirror.calendarSummary.windowDays, 30);
    assert(mirror.calendarSummary.parsedItems >= 5);
    const validation = await smartMirror.testCalendarFeed(urls);
    assert.strictEqual(validation.success, true);
    assert.strictEqual(validation.calendarSummary.shown, mirror.events.length);
    assert.strictEqual(requests['/one'], 1);
    assert.strictEqual(requests['/two'], 1);

    const refreshed = await smartMirror.fetchCalendarEvents(urls, true);
    assert.deepStrictEqual(Array.from(refreshed.events, e => e.title), ['Visible', 'Second feed']);
    assert.strictEqual(refreshed.calendarSummary.parsedItems, mirror.calendarSummary.parsedItems);
    assert.strictEqual(refreshed.fetchStatus[urls[0]].status, 'not_modified');
    assert.strictEqual(refreshed.fetchStatus[urls[1]].status, 'not_modified');

    const far = await smartMirror.testCalendarFeed([`${base}/far`]);
    assert.strictEqual(far.calendarSummary.upcoming, 0);
    assert.strictEqual(far.calendarSummary.shown, 0);
    assert(far.calendarSummary.nextEventDate);
    assert.strictEqual(requests['/far'], 1);

    const many = await smartMirror.testCalendarFeed([`${base}/many`]);
    assert.strictEqual(many.calendarSummary.upcoming, 12);
    assert.strictEqual(many.calendarSummary.shown, 10);
    assert.strictEqual((await smartMirror.fetchCalendarEvents([`${base}/many`])).events.length, 10);

    const invalid = await smartMirror.testCalendarFeed(['ftp://invalid.example/calendar', `${base}/missing`]);
    assert.strictEqual(invalid.success, false);
    assert.strictEqual(invalid.summary.failed, 2);
    const invalidKey = await smartMirror.fetchCalendarEvents(['__proto__']);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(invalidKey.fetchStatus, '__proto__'), true);

    testConfig.calendarEventFilters = { enabled: false, rules: [] };
    const changedFilters = await smartMirror.fetchCalendarEvents(urls);
    assert.strictEqual(changedFilters.events.length, 3);
    assert.strictEqual(requests['/one'], 3);
    assert.strictEqual(requests['/two'], 3);
    console.log('Calendar feed regression tests passed');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
