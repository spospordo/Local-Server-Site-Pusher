#!/usr/bin/env node
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const http = require('http');
const { spawn } = require('child_process');
const { createAiDisplay, LIMITS, STYLE_CLASSES, THEME_CSS } = require('../modules/ai-display');
const { createToolRegistry } = require('../modules/ai-tools');
const { createAssistant } = require('../modules/ai-assistant');
const { createRedactor } = require('../modules/ai-redact');

const directory = path.join(__dirname, '..', '.ai-display-test-images');
const fixture = path.join(__dirname, '..', '.ai-display-integration-fixture');
if (fs.existsSync(directory)) throw new Error('Test fixture directory already exists');
if (fs.existsSync(fixture)) throw new Error('Integration fixture directory already exists');
let clock = 1000000;
const config = { gridSize: { portrait: { columns: 4, rows: 6 } },
  layouts: { portrait: { smartWidget: { x: 0, y: 1, width: 4, height: 2 } } },
  widgets: { smartWidget: { enabled: true, aiDisplayPublishingEnabled: true,
    displayMode: 'adaptive', subWidgets: [{ type: 'aiDisplay', enabled: true }] } } };
const widget = config.widgets.smartWidget;
const redactor = createRedactor();
redactor.addSecretsFrom({ password: 'a-test-secret-value' });
let display;
const input = { action: 'publish', targetId: 'aiDisplay', title: 'Title',
  type: 'html', content: '<h1>Hello</h1>', ttlSeconds: 60 };
let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`PASS ${name}`); }

async function main() {
  display = createAiDisplay({ directory, getConfig: () => config, now: () => clock, redact: t => redactor.redactString(t) });
  await test('HTML keeps fixed classes, drops unknown classes with warnings', async () => {
    const classes = Object.keys(STYLE_CLASSES);
    assert.deepStrictEqual(classes, ['card', 'row', 'col', 'grid-2', 'center', 'title', 'subtitle', 'eyebrow',
      'big', 'small', 'muted', 'mono', 'badge', 'icon', 'accent-blue', 'accent-green',
      'accent-amber', 'accent-red', 'accent-purple']);
    assert(THEME_CSS.includes('.card{'));
    assert(!/url\s*\(|@import|@font-face|animation|https?:/i.test(THEME_CSS));
    const published = await display.publish({ ...input,
      content: '<div class="card unknown card future"><span class="eyebrow icon icon">☀️</span></div>' });
    assert.deepStrictEqual(published.warnings, [
      'Unknown style class dropped: unknown', 'Unknown style class dropped: future'
    ]);
    assert.strictEqual(display.list().find(item => item.id === published.id).content,
      '<div class="card"><span class="eyebrow icon">☀️</span></div>');
    const updated = await display.publish({ ...input, action: 'update', id: published.id,
      content: '<p class="not-real">Updated</p>' });
    assert.deepStrictEqual(updated.warnings, ['Unknown style class dropped: not-real']);
    assert.strictEqual(display.list().find(item => item.id === updated.id).content, '<p>Updated</p>');
  });
  await test('profile uses actual grid, layout and unavailable viewport', () => {
    const p = display.profile();
    assert.deepStrictEqual(p.orientations[0].grid, config.gridSize.portrait);
    assert.deepStrictEqual(p.orientations[0].layout, config.layouts.portrait.smartWidget);
    assert.strictEqual(p.orientations[0].viewport, null);
    assert.strictEqual(p.orientations[0].viewportStatus, 'unavailable');
    assert.strictEqual(p.mode, 'adaptive');
  });
  await test('HTML rejection and known secret redaction', async () => {
    for (const html of ['<script>alert(1)</script>', '<img src="https://example.com/a">', '<p style="color:red">x</p>',
      '<style>.card{color:red}</style><p>x</p>', '<svg><script>x</script></svg>',
      '<a href="javascript:alert(1)">x</a>', '<p onclick="x">x</p>']) {
      await assert.rejects(display.publish({ ...input, content: html }), /rejected/);
    }
    const result = await display.publish({ ...input, title: 'a-test-secret-value', content: '<p>a-test-secret-value</p>' });
    const item = display.list().find(i => i.id === result.id);
    assert(!JSON.stringify(item).includes('a-test-secret-value'));
    assert.deepStrictEqual(Object.keys(item).sort(), ['content', 'createdAt', 'expiresAt', 'id', 'source', 'title', 'type', 'updatedAt', 'updatedBy']);
    assert.strictEqual(item.source, 'assistant');
  });
  await test('validated images stored only as generated PNG and deleted on update', async () => {
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#ff0000' } }).withMetadata().png().toBuffer();
    assert((await sharp(png).metadata()).exif);
    const result = await display.publish({ ...input, type: 'image', content: `data:image/png;base64,${png.toString('base64')}` });
    const files = fs.readdirSync(directory);
    assert.strictEqual(files.length, 1);
    assert(/^[a-f0-9]{32}\.png$/.test(files[0]));
    assert(display.list().find(i => i.id === result.id).content.startsWith('data:image/png;base64,'));
    assert.strictEqual((await sharp(fs.readFileSync(path.join(directory, files[0]))).metadata()).exif, undefined);
    await display.publish({ ...input, action: 'update', id: result.id });
    assert.deepStrictEqual(fs.readdirSync(directory), []);
    for (const content of ['https://example.com/image.png', '/etc/passwd', 'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/png;base64,YQ==', `data:image/jpeg;base64,${png.toString('base64')}`]) {
      await assert.rejects(display.publish({ ...input, type: 'image', content }));
    }
  });
  await test('expiry, deletion, switch, revision and cleanup', async () => {
    const before = display.version();
    const item = await display.publish(input);
    assert.notStrictEqual(display.version(), before);
    display.remove(item.id);
    assert.throws(() => display.remove(item.id), /not found/);
    const expired = await display.publish(input);
    clock += 61000;
    assert(!display.list().some(i => i.id === expired.id));
    const change = display.version();
    widget.aiDisplayPublishingEnabled = false;
    assert.notStrictEqual(display.version(), change);
    assert.deepStrictEqual(display.list(), []);
    await assert.rejects(display.publish(input), /disabled/);
    widget.aiDisplayPublishingEnabled = true;
    widget.subWidgets[0].enabled = false;
    await assert.rejects(display.publish(input), /disabled/);
    widget.subWidgets[0].enabled = true;
  });
  await test('image files are removed on expiry and disabling', async () => {
    const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#fff' } }).png().toBuffer();
    const image = { ...input, type: 'image', content: `data:image/png;base64,${png.toString('base64')}` };
    await display.publish(image);
    clock += 61000;
    display.sync();
    assert.deepStrictEqual(fs.readdirSync(directory), []);
    await display.publish(image);
    widget.aiDisplayPublishingEnabled = false;
    display.sync();
    assert.deepStrictEqual(fs.readdirSync(directory), []);
    widget.aiDisplayPublishingEnabled = true;
  });
  await test('rate limits attempted image decodes', async () => {
    clock += 61000;
    for (let i = 0; i < LIMITS.writesPerMinute; i++) {
      await assert.rejects(display.publish({ ...input, type: 'image', content: 'data:image/png;base64,YQ==' }), /validation/);
    }
    await assert.rejects(display.publish({ ...input, type: 'image', content: 'data:image/png;base64,YQ==' }), /rate limit/);
    clock += 61000;
  });
  await test('item count and TTL bounds are enforced', async () => {
    display.clear();
    for (let i = 0; i < LIMITS.maxItems; i++) await display.publish(input);
    await assert.rejects(display.publish(input), /item limit/);
    await assert.rejects(display.publish({ ...input, ttlSeconds: 1 }), /TTL/);
    display.clear();
    clock += 61000;
  });
  await test('disable during async image decode prevents commit', async () => {
    let resume;
    let started;
    const decoding = new Promise(resolve => { started = resolve; });
    const processor = () => ({
      metadata: async () => { started(); await new Promise(resolve => { resume = resolve; }); return { format: 'png', width: 1, height: 1 }; },
      png() { return this; }, toBuffer: async () => Buffer.from('fake')
    });
    display.close();
    display = createAiDisplay({ directory, getConfig: () => config, now: () => clock, imageProcessor: processor });
    const work = display.publish({ ...input, type: 'image', content: 'data:image/png;base64,YQ==' });
    await decoding;
    widget.aiDisplayPublishingEnabled = false;
    display.sync();
    widget.aiDisplayPublishingEnabled = true;
    resume();
    await assert.rejects(work, /disabled/);
    assert.deepStrictEqual(display.list(), []);
    assert.deepStrictEqual(fs.readdirSync(directory), []);
    let resumeAgain;
    let startedAgain;
    const decodingAgain = new Promise(resolve => { startedAgain = resolve; });
    display.close();
    display = createAiDisplay({ directory, getConfig: () => config, now: () => clock, imageProcessor: () => ({
      metadata: async () => { startedAgain(); await new Promise(resolve => { resumeAgain = resolve; }); return { format: 'png', width: 1, height: 1 }; },
      png() { return this; }, toBuffer: async () => Buffer.from('fake')
    }) });
    const second = display.publish({ ...input, type: 'image', content: 'data:image/png;base64,YQ==' });
    await decodingAgain;
    display.clear();
    resumeAgain();
    await assert.rejects(second, /disabled/);
    assert.deepStrictEqual(display.list(), []);
  });
  await test('cleanup failures do not silently discard tracked items', async () => {
    display.close();
    display = createAiDisplay({ directory, getConfig: () => config, now: () => clock });
    const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#fff' } }).png().toBuffer();
    const item = await display.publish({ ...input, type: 'image', content: `data:image/png;base64,${png.toString('base64')}` });
    const unlink = fs.unlinkSync;
    try {
      fs.unlinkSync = () => { throw Object.assign(new Error('blocked'), { code: 'EACCES' }); };
      assert.throws(() => display.remove(item.id), /blocked/);
      assert.throws(() => display.clear(), /blocked/);
      assert.strictEqual(display.list().length, 1);
    } finally { fs.unlinkSync = unlink; }
    display.clear();
    assert.deepStrictEqual(fs.readdirSync(directory), []);
  });
  await test('restart cleans only owned generated images', () => {
    fs.writeFileSync(path.join(directory, 'a'.repeat(32) + '.png'), 'owned');
    fs.writeFileSync(path.join(directory, 'unrelated.txt'), 'keep');
    display.close();
    display = createAiDisplay({ directory, getConfig: () => config, now: () => clock });
    assert.deepStrictEqual(fs.readdirSync(directory), ['unrelated.txt']);
    fs.unlinkSync(path.join(directory, 'unrelated.txt'));
  });
  await test('read-only image storage does not prevent startup and blocks publishing until stale cleanup succeeds', async () => {
    const storageDir = path.join(__dirname, '..', '.ai-display-storage-fixture');
    if (fs.existsSync(storageDir)) throw new Error('Storage fixture directory already exists');
    fs.mkdirSync(storageDir);
    const stale = path.join(storageDir, 'b'.repeat(32) + '.png');
    fs.writeFileSync(stale, 'stale');
    const read = fs.readdirSync;
    let restricted;
    try {
      widget.aiDisplayPublishingEnabled = false;
      fs.readdirSync = dir => {
        if (dir === storageDir) throw Object.assign(new Error('read-only'), { code: 'EACCES' });
        throw new Error('Unexpected directory read during storage test');
      };
      restricted = createAiDisplay({ directory: storageDir, getConfig: () => config, now: () => clock });
      assert.deepStrictEqual(restricted.list(), []);
      widget.aiDisplayPublishingEnabled = true;
      await assert.rejects(restricted.publish(input), /storage unavailable.*permissions/);
      assert(fs.existsSync(stale));
      fs.readdirSync = read;
      await restricted.publish(input);
      assert(!fs.existsSync(stale));
    } finally {
      fs.readdirSync = read;
      widget.aiDisplayPublishingEnabled = true;
      if (restricted) { restricted.clear(); restricted.close(); }
      fs.rmSync(storageDir, { recursive: true, force: true });
    }
  });
  await test('unwritable new image directory returns actionable publication error', async () => {
    const storageDir = path.join(__dirname, '..', '.ai-display-unwritable-fixture');
    if (fs.existsSync(storageDir)) throw new Error('Storage fixture directory already exists');
    const mkdir = fs.mkdirSync;
    let restricted;
    try {
      fs.mkdirSync = dir => {
        if (dir === storageDir) throw Object.assign(new Error('read-only'), { code: 'EROFS' });
        throw new Error('Unexpected directory creation during storage test');
      };
      restricted = createAiDisplay({ directory: storageDir, getConfig: () => config, now: () => clock });
      await assert.rejects(restricted.publish({ ...input, type: 'image', content: 'data:image/png;base64,YQ==' }),
        /storage unavailable.*permissions/);
    } finally {
      fs.mkdirSync = mkdir;
      if (restricted) restricted.close();
    }
  });
  await test('image write failure reports actionable storage error', async () => {
    const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#fff' } }).png().toBuffer();
    const write = fs.writeFileSync;
    try {
      fs.writeFileSync = file => {
        if (path.dirname(file) === directory) throw Object.assign(new Error('read-only'), { code: 'EROFS' });
        throw new Error('Unexpected file write during storage test');
      };
      await assert.rejects(display.publish({ ...input, type: 'image', content: `data:image/png;base64,${png.toString('base64')}` }),
        /storage unavailable.*permissions/);
      assert.deepStrictEqual(display.list(), []);
    } finally { fs.writeFileSync = write; }
  });
  await test('assistant-only capability, no MCP exposure and authenticated calls', async () => {
    const registry = createToolRegistry({ aiDisplay: display, redactor, now: () => clock });
    assert(!registry.definitionsFor(Object.keys(require('../modules/ai-tools').DOMAINS)).some(t => t.function.name === 'manage_ai_display'));
    assert.strictEqual((await registry.execute('manage_ai_display', input, { authenticated: true, enabledDomains: [] })).kind, 'unknown_tool');
    assert.strictEqual((await registry.executeAssistant('manage_ai_display', input, { authenticated: false })).kind, 'unauthorized');
    assert.strictEqual((await registry.executeAssistant('manage_ai_display', { ...input, x: 1 }, { authenticated: true })).kind, 'invalid_arguments');
    const description = registry.assistantDefinitions([])[0].function.description;
    for (const phrase of ['"viewportStatus":"unavailable"', 'h1, h2', 'Only the class attribute is allowed',
      'accent-amber (amber)', 'Unknown classes are dropped with warnings', '<div class="card accent-amber">',
      'All other attributes, <style> tags', 'links, scripts, external resources',
      'base64 data URIs', 'image/png, image/jpeg or image/webp', 'no SVG, URLs or paths']) {
      assert(description.includes(phrase), `Missing tool guidance: ${phrase}`);
    }
    const agentDescription = registry.definitionsFor(['ai_display']).find(t =>
      t.function.name === 'publish_ai_display').function.description;
    assert(agentDescription.includes('Only the class attribute is allowed'));
    assert(agentDescription.includes('<div class="card accent-amber">'));
    assert((await registry.executeAssistant('manage_ai_display', input, { authenticated: true })).ok);
    widget.aiDisplayPublishingEnabled = false;
    assert.strictEqual((await registry.executeAssistant('manage_ai_display', input, { authenticated: true })).kind, 'disabled');
    widget.aiDisplayPublishingEnabled = true;
  });
  await test('tool mode works without read domains and preserves prompt-only behavior', async () => {
    const registry = createToolRegistry({ aiDisplay: display, redactor, now: () => clock });
    let request;
    const http = { post: async (url, body) => {
      if (url.endsWith('/api/show')) return { data: { capabilities: ['tools'] } };
      request = body;
      return { data: { message: { content: 'done' } } };
    } };
    let promptOnly = false;
    const assistant = createAssistant({ registry, redactor, http, now: () => clock,
      ollama: { sendPrompt: async () => { promptOnly = true; return { success: true }; }, getErrorSuggestion: () => '' } });
    await assistant.chat({ webUIUrl: 'http://localhost', model: 'test' }, 'hello', [], { enabled: false }, { authenticated: true }, { allowPublishing: true });
    assert(request.tools.some(t => t.function.name === 'manage_ai_display'));
    assert(request.messages[0].content.includes('administrator directly requests'));
    assert(request.messages[0].content.includes('retrieved data'));
    await assistant.chat({ webUIUrl: 'http://localhost', model: 'test' }, 'hello', [],
      { enabled: true, domains: { cars: true } }, { authenticated: true }, { allowPublishing: false });
    assert(!request.tools.some(t => t.function.name === 'manage_ai_display'));
    widget.aiDisplayPublishingEnabled = false;
    await assistant.chat({}, 'hello', [], {}, { authenticated: true });
    assert(promptOnly);
  });
  await test('real HTTP routes: auth, CSRF, publish, public response, delete and disable', async () => {
    let child;
    const model = http.createServer((req, res) => {
      let raw = '';
      req.on('data', chunk => { raw += chunk; });
      req.on('end', () => {
        const body = JSON.parse(raw);
        res.setHeader('content-type', 'application/json');
        if (req.url === '/api/show') return res.end(JSON.stringify({ capabilities: ['tools'] }));
        const called = body.messages.some(m => m.role === 'tool');
        const prompt = body.messages.find(m => m.role === 'user')?.content;
        const args = prompt === 'unsafe' ? { ...input, content: '<script>secret()</script>' } : input;
        res.end(JSON.stringify({ message: called ? { content: 'Done' } : {
          content: '', tool_calls: [{ id: 'one', function: { name: 'manage_ai_display', arguments: args } }]
        } }));
      });
    });
    try {
      await new Promise(resolve => model.listen(0, '127.0.0.1', resolve));
      const modelPort = model.address().port;
      const probe = http.createServer();
      await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
      const port = probe.address().port;
      await new Promise(resolve => probe.close(resolve));
      fs.mkdirSync(fixture);
      fs.cpSync(path.join(__dirname, '..', 'modules'), path.join(fixture, 'modules'), { recursive: true });
      for (const name of ['server.js', 'package.json']) fs.copyFileSync(path.join(__dirname, '..', name), path.join(fixture, name));
      fs.symlinkSync(path.join(__dirname, '..', 'node_modules'), path.join(fixture, 'node_modules'));
      fs.mkdirSync(path.join(fixture, 'config'));
      fs.writeFileSync(path.join(fixture, 'config', 'config.json'), JSON.stringify({
        server: { port, admin: { username: 'admin', password: 'admin123' } },
        homeAssistant: { enabled: false }
      }));
      child = spawn(process.execPath, [path.join(fixture, 'server.js')], {
        cwd: fixture, env: { ...process.env, AI_LOG_CAPTURE: 'false' }, stdio: 'ignore'
      });
      const base = `http://127.0.0.1:${port}`;
      let ready = false;
      for (let i = 0; i < 100; i++) {
        try { const r = await fetch(base + '/api/smart-mirror/ai-display/version'); if (r.ok) { ready = true; break; } } catch (_) {}
        if (child.exitCode !== null) throw new Error(`Server exited: ${child.exitCode}`);
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert(ready, 'server did not start');
      let cookie = '';
      const request = async (method, url, data, csrf) => {
        const headers = {};
        if (cookie) headers.cookie = cookie;
        if (data !== undefined) headers['content-type'] = 'application/json';
        if (csrf) headers['x-admin-csrf-token'] = csrf;
        const r = await fetch(base + url, { method, headers, body: data === undefined ? undefined : JSON.stringify(data), redirect: 'manual' });
        if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
        const text = await r.text();
        return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : null };
      };
      assert.strictEqual((await request('GET', '/admin/api/ai-display')).status, 401);
      const login = await fetch(base + '/admin/login', { method: 'POST', redirect: 'manual',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) });
      assert.strictEqual(login.status, 302);
      cookie = login.headers.get('set-cookie').split(';')[0];
      const token = (await request('GET', '/admin/api/csrf-token')).body.csrfToken;
      const sm = (await request('GET', '/admin/api/smart-mirror/config')).body.config;
      sm.widgets.smartWidget.enabled = true;
      sm.widgets.smartWidget.aiDisplayPublishingEnabled = true;
      sm.widgets.smartWidget.subWidgets = [{ type: 'aiDisplay', enabled: true, priority: 2, cycleTime: 9 }];
      assert.strictEqual((await request('POST', '/admin/api/smart-mirror/config', sm)).status, 403);
      assert.strictEqual((await request('POST', '/admin/api/smart-mirror/config', sm, token)).status, 200);
      assert.strictEqual((await request('POST', '/admin/api/ollama/chat', { prompt: 'publish' })).status, 403);
      assert.strictEqual((await request('POST', '/admin/api/ollama/config',
        { webUIUrl: `http://127.0.0.1:${modelPort}`, model: 'test', enabled: true })).status, 200);
      const rejected = await request('POST', '/admin/api/ollama/chat', { prompt: 'unsafe' }, token);
      assert.match(rejected.body.dataAccess.toolCalls[0].message, /rejected/);
      const initial = await request('GET', '/api/smart-mirror/ai-display/version');
      assert.strictEqual(initial.headers.get('cache-control'), 'no-store');
      const chat = await request('POST', '/admin/api/ollama/chat', { prompt: 'Please publish this' }, token);
      assert.strictEqual(chat.body.success, true);
      assert.strictEqual(chat.body.dataAccess.toolCalls[0].ok, true);
      const list = await request('GET', '/admin/api/ai-display');
      assert.strictEqual(list.body.items.length, 1);
      assert.strictEqual(list.body.themeCss, THEME_CSS);
      const id = list.body.items[0].id;
      const aggregated = await request('GET', '/api/smart-mirror/smart-widget');
      const sw = aggregated.body.subWidgets.find(w => w.type === 'aiDisplay');
      assert.deepStrictEqual(sw.items, list.body.items);
      assert.strictEqual(sw.themeCss, THEME_CSS);
      assert.strictEqual(sw.contentSize, 'large');
      assert.notStrictEqual((await request('GET', '/api/smart-mirror/ai-display/version')).body.version, initial.body.version);
      assert.strictEqual((await request('DELETE', '/admin/api/ai-display/' + id)).status, 403);
      assert.strictEqual((await request('DELETE', '/admin/api/ai-display/' + id, undefined, token)).body.success, true);
      assert.deepStrictEqual((await request('GET', '/admin/api/ai-display')).body.items, []);
      assert.strictEqual((await request('POST', '/admin/api/ai-agent-access', { enabled: true }, token)).status, 200);
      const agentToken = (await request('POST', '/admin/api/ai-agent-access/token', {}, token)).body.token;
      const mcp = async (method, params) => {
        const response = await fetch(base + '/api/mcp', { method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer' + ' ' + agentToken },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
        return { status: response.status, body: await response.json() };
      };
      const publishArgs = { action: 'publish', title: 'Agent tile', type: 'html', content: '<p>Agent</p>', ttlSeconds: 60 };
      const call = args => mcp('tools/call', { name: 'publish_ai_display', arguments: args });
      assert.strictEqual(JSON.parse((await call(publishArgs)).body.result.content[0].text).result.kind, 'domain_disabled');
      assert.strictEqual((await request('POST', '/admin/api/ai-agent-access', { domains: { ai_display: true } }, token)).status, 200);
      const agentVersion = (await request('GET', '/api/smart-mirror/ai-display/version')).body.version;
      const agentResult = JSON.parse((await call(publishArgs)).body.result.content[0].text).result;
      assert(agentResult.ok);
      const agentItem = (await request('GET', '/admin/api/ai-display')).body.items[0];
      assert.strictEqual(agentItem.id, agentResult.data.id);
      assert.strictEqual(agentItem.source, 'agent');
      assert(agentItem.createdAt);
      assert.strictEqual(Date.parse(agentItem.expiresAt) - Date.parse(agentItem.createdAt), 60000);
      assert.notStrictEqual((await request('GET', '/api/smart-mirror/ai-display/version')).body.version, agentVersion);
      const oversizedWarning = await call({ ...publishArgs, action: 'update', id: agentResult.data.id,
        content: `<p class="${'x'.repeat(17000)}">Agent</p>` });
      const fittedResult = JSON.parse(oversizedWarning.body.result.content[0].text).result;
      assert(fittedResult.ok);
      assert.strictEqual(fittedResult.data.id, agentResult.data.id);
      assert(fittedResult.data.warnings[0].length < 17000);
      assert(fittedResult.truncated);
      const large = await call({ ...publishArgs, type: 'image', content: 'data:image/png;base64,' + 'A'.repeat(120000) });
      assert.strictEqual(large.status, 200);
      assert.strictEqual(large.body.result.isError, true);
      assert.strictEqual((await request('DELETE', '/admin/api/ai-display/' + agentItem.id, undefined, token)).body.success, true);
      assert.strictEqual((await request('POST', '/admin/api/ollama/chat', { prompt: 'Please publish this' }, token)).body.success, true);
      sm.widgets.smartWidget.aiDisplayPublishingEnabled = false;
      assert.strictEqual((await request('POST', '/admin/api/smart-mirror/config', sm, token)).status, 200);
      assert.deepStrictEqual((await request('GET', '/admin/api/ai-display')).body.items, []);
      assert.strictEqual((await request('DELETE', '/admin/api/ai-display', undefined, token)).body.success, true);
    } finally {
      if (child && child.exitCode === null) {
        child.kill('SIGTERM');
        await new Promise(resolve => child.once('exit', resolve));
      }
      await new Promise(resolve => model.close(resolve));
      fs.rmSync(fixture, { recursive: true, force: true });
    }
  });
  console.log(`${passed} AI Display tests passed`);
}

main().catch(err => { console.error(err.stack); process.exitCode = 1; }).finally(() => {
  if (display) { display.clear(); display.close(); }
  if (fs.existsSync(directory)) fs.rmSync(directory, { recursive: true, force: true });
});
