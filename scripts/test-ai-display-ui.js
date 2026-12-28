#!/usr/bin/env node
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { JSDOM } = require('jsdom');
const { THEME_CSS } = require('../modules/ai-display');

const root = path.join(__dirname, '..');
const mirror = fs.readFileSync(path.join(root, 'public/smart-mirror.html'), 'utf8');
const admin = fs.readFileSync(path.join(root, 'admin/dashboard.html'), 'utf8');
const defaultConfig = require('../modules/smartmirror').getDefaultConfig();
const defaults = defaultConfig.widgets.smartWidget;

function extract(source, start, end) {
    const from = source.indexOf(start);
    const to = source.indexOf(end, from);
    assert(from >= 0 && to > from, `Missing ${start}`);
    return source.slice(from, to);
}

async function main() {
    for (const [name, html] of [['mirror', mirror], ['admin', admin]]) {
        const document = new JSDOM(html).window.document;
        for (const script of document.querySelectorAll('script:not([src])')) {
            new vm.Script(script.textContent, { filename: name });
        }
    }
    assert.strictEqual(defaults.aiDisplayPublishingEnabled, false);
    assert.strictEqual(defaults.subWidgets.find(sw => sw.type === 'aiDisplay').enabled, false);
    const moduleSource = fs.readFileSync(path.join(root, 'modules/smartmirror.js'), 'utf8');
    const legacy = JSON.parse(JSON.stringify(defaultConfig));
    delete legacy.widgets.smartWidget.aiDisplayPublishingEnabled;
    legacy.widgets.smartWidget.subWidgets = legacy.widgets.smartWidget.subWidgets.filter(sw => sw.type !== 'aiDisplay');
    legacy.widgets.smartWidget.subWidgets[0].enabled = false;
    const migration = vm.createContext({
        legacy,
        getDefaultWidgets: () => defaultConfig.widgets,
        getDefaultPortraitLayout: () => defaultConfig.layouts.portrait,
        getDefaultLandscapeLayout: () => defaultConfig.layouts.landscape,
        logger: { info() {}, categories: {} }
    });
    const migrated = vm.runInContext(
        extract(moduleSource, 'function migrateConfig(oldConfig)', 'function encrypt(') + '\nmigrateConfig(legacy)',
        migration
    );
    assert.strictEqual(migrated.widgets.smartWidget.subWidgets.find(sw => sw.type === 'aiDisplay').enabled, false);
    assert.strictEqual(migrated.widgets.smartWidget.subWidgets[0].enabled, false);
    assert.notStrictEqual(migrated.widgets.smartWidget.aiDisplayPublishingEnabled, true);

    const publicContext = vm.createContext({
        loadConfig: () => defaultConfig,
        getDefaultConfig: () => defaultConfig,
        DEFAULT_CALENDAR_CACHE_TTL: 60000,
        logger: { debug() {}, info() {}, categories: {} }
    });
    vm.runInContext(extract(moduleSource, 'function getPublicConfig(', '/**\n * Helper function'), publicContext);
    const smartPublic = () => publicContext.getPublicConfig().widgets.smartWidget;
    assert.strictEqual(smartPublic().aiDisplayPollingEnabled, false);
    defaults.subWidgets.find(sw => sw.type === 'aiDisplay').enabled = true;
    assert.strictEqual(smartPublic().aiDisplayPollingEnabled, true);
    defaults.subWidgets.find(sw => sw.type === 'aiDisplay').enabled = false;
    defaults.aiDisplayPublishingEnabled = true;
    assert.strictEqual(smartPublic().aiDisplayPollingEnabled, true);
    assert.strictEqual(smartPublic().subWidgets, undefined);
    assert.strictEqual(smartPublic().aiDisplayPublishingEnabled, undefined);
    defaults.aiDisplayPublishingEnabled = false;
    assert(mirror.includes('smartConfig.aiDisplayPollingEnabled === true'));

    const dom = new JSDOM('<div id="widget-smartWidget"></div>', { runScripts: 'outside-only' });
    const w = dom.window;
    let resizeObserver;
    w.ResizeObserver = class {
        constructor(callback) { this.callback = callback; resizeObserver = this; }
        observe(target) { this.observed = target; }
        unobserve(target) { this.unobserved = target; }
    };
    w.eval('var aiDisplayExpiryTimer = null, aiDisplayExpiryDeadline = Infinity;' +
        extract(mirror, 'function scheduleAiDisplayExpiry(deadline)', '// Render rain forecast sub-widget'));
    const future = new Date(Date.now() + 100).toISOString();
    const themeCss = '.card{font-size:2rem}';
    const result = w.renderAiDisplay([
        { title: '<img src=x>', type: 'html', content: '<p>Hello</p><script>parent.hacked=1</script>', expiresAt: future },
        { title: 'Image', type: 'image', content: 'data:image/png;base64,AAAA', expiresAt: future },
        { title: 'Old', type: 'html', content: '<b>old</b>', expiresAt: '2000-01-01T00:00:00Z' }
    ], themeCss);
    w.document.body.appendChild(result);
    assert.strictEqual(result.querySelectorAll('iframe').length, 3);
    assert.strictEqual(result.firstChild.firstChild.tagName, 'IFRAME');
    const firstFrame = result.firstChild.firstChild;
    const measurement = result.firstChild.lastChild;
    const firstFrameDoc = new JSDOM(firstFrame.srcdoc).window.document;
    assert.strictEqual(firstFrameDoc.querySelector('.eyebrow').textContent, '<img src=x>');
    assert.strictEqual(firstFrameDoc.querySelectorAll('img').length, 0);
    assert.strictEqual(result.querySelectorAll('img').length, 0);
    for (const frame of [firstFrame, result.children[1].firstChild]) {
        assert.strictEqual(frame.getAttribute('sandbox'), '');
        assert(frame.srcdoc.includes("default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"));
        assert(frame.srcdoc.includes(themeCss));
    }
    assert.strictEqual(measurement.getAttribute('sandbox'), 'allow-same-origin');
    assert.strictEqual(measurement.getAttribute('aria-hidden'), 'true');
    assert.strictEqual(measurement.srcdoc, firstFrame.srcdoc);
    let width = 300, height = 240;
    firstFrame.getBoundingClientRect = () => ({ width });
    Object.defineProperty(measurement, 'contentDocument', { value: {
        body: {}, documentElement: { get scrollHeight() { return height; } }
    } });
    measurement.dispatchEvent(new w.Event('load'));
    assert.strictEqual(firstFrame.style.height, '240px');
    assert.strictEqual(measurement.style.width, '300px');
    assert.strictEqual(resizeObserver.observed, firstFrame);
    width = 180;
    height = 320;
    resizeObserver.callback([{ target: firstFrame }]);
    assert.strictEqual(firstFrame.style.height, '320px');
    assert.strictEqual(measurement.style.width, '180px');
    width = 400;
    height = 45;
    resizeObserver.callback([{ target: firstFrame }]);
    assert.strictEqual(firstFrame.style.height, '45px');
    assert(result.children[1].firstChild.srcdoc.includes('data:image/png;base64,AAAA'));
    assert.strictEqual(result.children[1].firstChild.style.height, '150px');
    assert.strictEqual(w.hacked, undefined);
    const unthemed = w.renderAiDisplay([{ title: 'No theme', type: 'html', content: '<p>x</p>' }]);
    assert(!unthemed.querySelector('iframe').srcdoc.includes(themeCss));
    assert(unthemed.querySelector('iframe').srcdoc.includes('body{color:white}body.theme-light{color:#333}'));

    const themed = w.renderAiDisplay([
        { title: 'Maint', type: 'html', content: '<div class="card accent-amber"><span class="muted">due in 3 days</span></div>' }
    ], THEME_CSS);
    w.document.body.appendChild(themed);
    const themedFrame = themed.querySelector('iframe');
    const frameStyles = () => {
        const frameWindow = new JSDOM(themedFrame.srcdoc).window;
        const card = frameWindow.document.querySelector('.card');
        return {
            body: frameWindow.getComputedStyle(frameWindow.document.body),
            title: frameWindow.getComputedStyle(frameWindow.document.querySelector('.eyebrow')),
            accent: frameWindow.getComputedStyle(card),
            muted: frameWindow.getComputedStyle(card.firstChild)
        };
    };
    assert(themed.firstChild.classList.contains('accent-amber'));
    assert.strictEqual(new JSDOM(themedFrame.srcdoc).window.document.querySelector('.eyebrow').textContent, 'Maint');
    assert(THEME_CSS.includes('border:2px solid rgba(var(--accent-rgb),0.6)'));
    assert(!THEME_CSS.includes('border-left'));
    let styles = frameStyles();
    assert.strictEqual(styles.body.color, 'rgb(255, 255, 255)');
    assert.strictEqual(styles.title.textTransform, 'uppercase');
    assert.strictEqual(styles.accent.color, 'rgb(255, 209, 102)');
    w.eval('var currentOrientation = "portrait", config = {};' +
        extract(mirror, 'async function checkAndUpdateTheme()', '// Load configuration and initialize dashboard'));
    let nextTheme = 'light';
    w.fetch = async () => ({ json: async () => ({ success: true, config: { calculatedTheme: nextTheme } }) });
    await w.checkAndUpdateTheme();
    assert(w.document.body.classList.contains('theme-light'));
    assert(themedFrame.srcdoc.includes('<body class="theme-light">'));
    assert(measurement.srcdoc.includes('<body class="theme-light">'));
    styles = frameStyles();
    assert.strictEqual(styles.body.color, 'rgb(51, 51, 51)');
    assert.strictEqual(styles.accent.color, 'rgb(138, 89, 0)');
    assert.strictEqual(styles.accent.borderWidth, '0px');
    assert.strictEqual(styles.muted.color, 'rgb(102, 102, 102)');
    const lightFrame = w.renderAiDisplay([{ type: 'html', content: '<div class="card">Light</div>' }], THEME_CSS).querySelector('iframe');
    assert(lightFrame.srcdoc.includes('<body class="theme-light">'));
    nextTheme = 'dark';
    await w.checkAndUpdateTheme();
    styles = frameStyles();
    assert.strictEqual(styles.body.color, 'rgb(255, 255, 255)');
    themed.remove();
    await new Promise(resolve => setTimeout(resolve, 150));
    assert.strictEqual(result.children.length, 0);
    resizeObserver.callback([{ target: firstFrame }]);
    assert.strictEqual(resizeObserver.unobserved, firstFrame);

    let scheduled = 0, scheduledCallback;
    const realSetTimeout = w.setTimeout;
    const realClearTimeout = w.clearTimeout;
    w.setTimeout = callback => { scheduled++; scheduledCallback = callback; return 42; };
    w.clearTimeout = () => {};
    for (let i = 0; i < 20; i++) {
        const detached = w.renderAiDisplay([{ title: 'Detached', type: 'html', content: '<p>x</p>', expiresAt: '2099-01-01T00:00:00Z' }]);
        detached.remove();
    }
    assert.strictEqual(scheduled, 1);
    assert.strictEqual(scheduledCallback, w.expireAiDisplayItems);
    w.clearTimeout = realClearTimeout;
    w.setTimeout = realSetTimeout;
    w.eval('aiDisplayExpiryTimer = null; aiDisplayExpiryDeadline = Infinity');

    const pollCode = extract(mirror, 'async function pollAiDisplay()', 'async function updateSmartWidget(');
    w.eval('var aiDisplayPollPending = false, aiDisplayVersion = null, currentOrientation = "portrait", config = {widgets:{smartWidget:{}}};' + pollCode);
    let version = 'one', updates = 0, requests = [];
    w.fetch = async url => {
        requests.push(url);
        return { ok: true, json: async () => url.includes('/config?')
            ? ({ success: true, config: { widgets: { smartWidget: {} } } })
            : ({ success: true, version }) };
    };
    w.applyRefreshedConfig = () => false;
    w.updateSmartWidget = async () => { updates++; return true; };
    await w.pollAiDisplay();
    await w.pollAiDisplay();
    assert.strictEqual(updates, 1);
    version = 'disabled';
    await w.pollAiDisplay();
    assert.strictEqual(updates, 2);
    assert.deepStrictEqual(requests, [
        '/api/smart-mirror/ai-display/version', '/api/smart-mirror/config?orientation=portrait',
        '/api/smart-mirror/ai-display/version',
        '/api/smart-mirror/ai-display/version', '/api/smart-mirror/config?orientation=portrait'
    ]);
    assert(mirror.includes('setInterval(pollAiDisplay, 30000)'));
    w.eval('var smartWidgetCycleInterval = null;' +
        extract(mirror, 'async function updateSmartWidget(', '// Render individual sub-widget'));
    w.fetch = async () => ({ json: async () => ({ success: true, subWidgets: [] }) });
    assert.strictEqual(await w.updateSmartWidget(w.document.getElementById('widget-smartWidget'), {}), true);

    const layoutDom = new JSDOM(`<style>${extract(mirror, '<style>', '</style>').slice(7)}</style>
        <div class="widget" data-type="smartWidget"><div class="widget-content" id="widget-smartWidget"></div></div>`,
        { runScripts: 'outside-only' });
    const layout = layoutDom.window;
    layout.eval(`var smartWidgetCycleInterval = null, currentOrientation = 'portrait';
        function renderSubWidget(item) {
            const card = document.createElement('div');
            card.className = 'smart-sub-widget';
            card.textContent = item.type;
            return card;
        }
        function cycleSubWidget(container, items) { container.appendChild(renderSubWidget(items[0])); }
        ${extract(mirror, 'async function updateSmartWidget(', '// Render individual sub-widget')}`);
    const subWidgets = [
        { type: 'driveTime' }, { type: 'spacexLaunch' }, { type: 'aiDisplay' },
        { type: 'medications', contentSize: 'large' }
    ];
    let displayMode = 'adaptive';
    layout.fetch = async () => ({ json: async () => ({ success: true, displayMode, simultaneousMax: 3, subWidgets }) });
    const column = layout.document.getElementById('widget-smartWidget');
    await layout.updateSmartWidget(column, {});
    const stack = column.querySelector('.smart-widget-adaptive-stack');
    assert.strictEqual(stack.children.length, 3);
    assert.strictEqual(layout.getComputedStyle(column).overflowY, 'auto');
    assert.strictEqual(layout.getComputedStyle(stack).flexShrink, '0');
    assert.strictEqual(layout.getComputedStyle(stack.firstChild).flexShrink, '0');
    assert.strictEqual(stack.style.overflow, 'visible');
    assert.strictEqual(column.querySelector('.smart-widget-adaptive-cycle').style.overflow, 'visible');
    displayMode = 'simultaneous';
    await layout.updateSmartWidget(column, {});
    const simultaneous = column.querySelector('.smart-widget-simultaneous');
    assert.strictEqual(simultaneous.children.length, 3);
    assert.strictEqual(simultaneous.style.overflow, 'visible');
    assert.strictEqual(simultaneous.firstChild.style.flex, '0 0 auto');
    layoutDom.window.close();

    let activeIntervals = 0, startedIntervals = 0;
    w.setInterval = () => { activeIntervals++; startedIntervals++; return startedIntervals; };
    w.clearInterval = () => { activeIntervals--; };
    w.updateWidget = () => {};
    w.renderDashboard = () => {};
    w.eval('var aiDisplayPollTimer = null, configLastFetched = 0, CONFIG_STALE_THRESHOLD_MS = 0, currentOrientation = "portrait";' +
        extract(mirror, 'function reconcileAiDisplayPolling()', '// Update individual widget'));
    let refreshed = { widgets: { smartWidget: { enabled: true, aiDisplayPollingEnabled: true } } };
    w.fetch = async () => ({ json: async () => ({ success: true, config: refreshed }) });
    await w.updateWidgets();
    assert.strictEqual(activeIntervals, 1);
    await w.updateWidgets();
    assert.strictEqual(startedIntervals, 1);
    refreshed = { widgets: { smartWidget: { enabled: true, aiDisplayPollingEnabled: false } } };
    await new Promise(resolve => setTimeout(resolve, 2));
    await w.updateWidgets();
    assert.strictEqual(activeIntervals, 0);

    w.document.body.innerHTML = '<div id="dashboardContainer"></div>';
    w.eval(extract(mirror, 'function renderDashboard()', '// Update individual widget'));
    w.eval('CONFIG_STALE_THRESHOLD_MS = 30000; config = { widgets: { smartWidget: { enabled: false } }, layouts: { portrait: {} } }; configLastFetched = 0;');
    refreshed = { widgets: { smartWidget: { enabled: true, aiDisplayPollingEnabled: true } }, layouts: { portrait: {} } };
    await w.updateWidgets();
    assert(w.document.getElementById('widget-smartWidget'));
    assert.strictEqual(activeIntervals, 1);
    let clearedCycle = false;
    w.clearTimeout = id => { if (id === 99) clearedCycle = true; };
    w.eval('smartWidgetCycleInterval = 99; aiDisplayVersion = "before";');
    const pollRequests = [];
    refreshed = { widgets: { smartWidget: { enabled: false, aiDisplayPollingEnabled: false } }, layouts: { portrait: {} } };
    w.fetch = async url => {
        pollRequests.push(url);
        return { ok: true, json: async () => url.includes('/version')
            ? { success: true, version: 'after' }
            : { success: true, config: refreshed } };
    };
    await w.pollAiDisplay();
    assert.strictEqual(w.document.getElementById('widget-smartWidget'), null);
    assert.strictEqual(activeIntervals, 0);
    assert(clearedCycle);
    assert.deepStrictEqual(pollRequests, ['/api/smart-mirror/ai-display/version', '/api/smart-mirror/config?orientation=portrait']);

    refreshed = { widgets: { smartWidget: { enabled: true, aiDisplayPollingEnabled: true } }, layouts: { portrait: {} } };
    w.fetch = async () => ({ ok: true, json: async () => ({ success: true, config: refreshed }) });
    w.eval('configLastFetched = 0');
    await w.updateWidgets();
    assert(w.document.getElementById('widget-smartWidget'));
    w.eval('smartWidgetCycleInterval = 99; configLastFetched = 0');
    clearedCycle = false;
    refreshed = { widgets: { smartWidget: { enabled: false, aiDisplayPollingEnabled: false } }, layouts: { portrait: {} } };
    await w.updateWidgets();
    assert.strictEqual(w.document.getElementById('widget-smartWidget'), null);
    assert.strictEqual(activeIntervals, 0);
    assert(clearedCycle);

    const adminDom = new JSDOM('<div id="aiDisplayItems"></div><p id="aiDisplayStatus"></p>', { runScripts: 'outside-only' });
    const a = adminDom.window;
    a.eval(extract(admin, 'async function loadAiDisplayItems()', 'async function aiAgentSaveSettings('));
    let calls = [];
    a.confirm = () => true;
    a.aiAgentGetCsrfToken = async () => 'token';
    const adminThemeCss = '.card{font-size:2rem}';
    a.fetch = async (url, opts = {}) => {
        calls.push({ url, opts });
        return { ok: true, json: async () => opts.method === 'DELETE'
            ? { success: true }
            : { success: true, themeCss: adminThemeCss, items: [{ id: 'a/b', title: '<b>title</b>', type: 'html', content: '<p class="card">safe</p>',
                source: 'agent', createdAt: '2026-09-01T12:00:00.000Z', updatedAt: '2026-09-01T12:00:00.000Z', updatedBy: 'agent' }] } };
    };
    await a.loadAiDisplayItems();
    assert.strictEqual(a.document.querySelector('strong').textContent, '<b>title</b>');
    assert(a.document.getElementById('aiDisplayItems').textContent.includes('Source: agent (shared token)'));
    assert(a.document.getElementById('aiDisplayItems').textContent.includes('Created: 2026-09-01T12:00:00.000Z'));
    assert.strictEqual(a.document.querySelector('iframe').getAttribute('sandbox'), '');
    assert(a.document.querySelector('iframe').srcdoc.includes("default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"));
    assert(a.document.querySelector('iframe').srcdoc.includes(adminThemeCss));
    await a.deleteAiDisplayItem('a/b');
    await a.deleteAiDisplayItem();
    const deletes = calls.filter(call => call.opts.method === 'DELETE');
    assert.deepStrictEqual(deletes.map(call => call.url), ['/admin/api/ai-display/a%2Fb', '/admin/api/ai-display']);
    assert(deletes.every(call => call.opts.headers['X-Admin-CSRF-Token'] === 'token'));
    assert(admin.includes("aiDisplayPublishingEnabled: document.getElementById('smartWidgetAiDisplayPublishingEnabled').value === 'true'"));
    for (const endpoint of ['/admin/api/smart-mirror/config', '/admin/api/ollama/chat']) {
        const post = admin.indexOf(`fetch('${endpoint}', {`);
        assert(post >= 0);
        assert(admin.slice(post, post + 350).includes("'X-Admin-CSRF-Token': csrfToken"));
        assert(admin.slice(post - 100, post).includes('const csrfToken = await aiAgentGetCsrfToken()'));
    }
    assert(admin.includes("(c.message || c.error || 'failed')"));
    assert(admin.includes('alertDiv.textContent = message'));
    w.close();
    a.close();
    console.log('AI Display UI tests passed');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
