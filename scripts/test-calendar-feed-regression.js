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
let now = null;
class TestDate extends Date {
  static now() { return now === null ? Date.now() : now; }
}
const context = {
  require: name => name === './logger' ? logger : moduleRequire(name),
  module: { exports: {} },
  __dirname: path.dirname(modulePath),
  process, console, Buffer, URL, testConfig, Date: TestDate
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
    '/many': calendar(Array.from({ length: 12 }, (_, i) => event(`many${i}`, i + 1, `Event ${i}`)).join('')),
    '/hourly': calendar('BEGIN:VEVENT\r\nUID:hourly\r\nDTSTART:20200101T000000Z\r\nRRULE:FREQ=HOURLY\r\nSUMMARY:Hourly\r\nEND:VEVENT\r\n'),
    '/recurring': calendar([
      'BEGIN:VEVENT\r\nUID:yearly\r\nDTSTART;VALUE=DATE:20200315\r\nDTEND;VALUE=DATE:20200316\r\nRRULE:FREQ=YEARLY;COUNT=10\r\nSUMMARY:Yearly\r\nEND:VEVENT\r\n',
      'BEGIN:VEVENT\r\nUID:monthly\r\nDTSTART:20200110T120000Z\r\nDTEND:20200110T130000Z\r\nRRULE:FREQ=MONTHLY\r\nSUMMARY:Monthly\r\nEND:VEVENT\r\n',
      'BEGIN:VEVENT\r\nUID:weekly\r\nDTSTART;TZID=America/New_York:20200223T090000\r\nDTEND;TZID=America/New_York:20200223T100000\r\nRRULE:FREQ=WEEKLY\r\nEXDATE;TZID=America/New_York:20260308T090000\r\nSUMMARY:Weekly\r\nEND:VEVENT\r\n',
      'BEGIN:VEVENT\r\nUID:weekly\r\nRECURRENCE-ID;TZID=America/New_York:20260315T090000\r\nDTSTART;TZID=America/New_York:20260315T110000\r\nDTEND;TZID=America/New_York:20260315T120000\r\nSUMMARY:Moved\r\nEND:VEVENT\r\n',
      'BEGIN:VEVENT\r\nUID:expired\r\nDTSTART:20200101T120000Z\r\nRRULE:FREQ=DAILY;COUNT=3\r\nSUMMARY:Expired\r\nEND:VEVENT\r\n'
    ].join(''))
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

    now = Date.parse('2026-03-01T00:00:00Z');
    const recurringUrl = `${base}/recurring`;
    const recurring = await smartMirror.fetchCalendarEvents([recurringUrl]);
    assert.deepStrictEqual(Array.from(recurring.events, e => e.title), ['Weekly', 'Monthly', 'Yearly', 'Moved', 'Weekly', 'Weekly']);
    const yearly = recurring.events.find(e => e.title === 'Yearly');
    const localDate = new Date(yearly.start);
    assert.strictEqual(`${localDate.getFullYear()}-${localDate.getMonth() + 1}-${localDate.getDate()}`, '2026-3-15');
    assert.strictEqual(yearly.isAllDay, true);
    assert.strictEqual(recurring.events.find(e => e.title === 'Moved').start, '2026-03-15T15:00:00.000Z');
    assert.strictEqual(recurring.events.find(e => e.start === '2026-03-22T13:00:00.000Z').title, 'Weekly');
    assert.strictEqual(recurring.fetchStatus[recurringUrl].eventCount, 6);
    const recurringValidation = await smartMirror.testCalendarFeed([recurringUrl]);
    assert.strictEqual(recurringValidation.results[0].eventCount, 6);
    assert.strictEqual(recurringValidation.calendarSummary.shown, recurring.events.length);
    testConfig.calendarCacheTTL = 7200;
    const hourly = await smartMirror.testCalendarFeed([`${base}/hourly`]);
    assert.strictEqual(hourly.results[0].eventCount, 719);
    assert.strictEqual(hourly.calendarSummary.shown, 10);
    assert.strictEqual((await smartMirror.fetchCalendarEvents([`${base}/hourly`])).events.length, 10);
    now += 3600000;
    const cachedHourly = await smartMirror.fetchCalendarEvents([`${base}/hourly`]);
    assert.strictEqual(cachedHourly.cached, true);
    assert.strictEqual(cachedHourly.events[0].start, '2026-03-01T02:00:00.000Z');
    assert.strictEqual(cachedHourly.calendarSummary.upcoming, 719);
    assert.strictEqual(requests['/hourly'], 1);
    now -= 3600000;
    testConfig.calendarCacheTTL = 600;
    await smartMirror.fetchCalendarEvents([recurringUrl]);
    now = Date.parse('2026-03-16T00:00:00Z');
    const advanced = await smartMirror.fetchCalendarEvents([recurringUrl], true);
    assert.strictEqual(advanced.fetchStatus[recurringUrl].status, 'not_modified');
    assert(advanced.events.some(e => e.start === '2026-04-12T13:00:00.000Z'));
    assert(!advanced.events.some(e => e.title === 'Yearly' || e.title === 'Moved'));
    console.log('Calendar feed regression tests passed');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
