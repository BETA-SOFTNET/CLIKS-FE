import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'http://127.0.0.1:5187';
const invoicePath = '/api/v1/ca/invoices/1/pdf';
const mockToken = 'pdf-audit-fixture-token';
const password = 'PdfAudit-' + randomUUID();
const splitFilename = 'Split Receipt #1.pdf';
const invoiceFilename = 'INV-001.pdf';
const peopleFilename = 'Person Agreement #1.pdf';
const fixtureFiles = {
    '/__pdf_files/vault.pdf': 'Vault Statement.pdf',
    '/__pdf_files/version.pdf': 'Version History.pdf',
    '/__pdf_files/phase.pdf': 'Phase Evidence.pdf',
    '/__pdf_files/split.pdf': splitFilename,
    '/__pdf_files/people.pdf': peopleFilename,
};
const auditClient = { id: 4, name: 'Audit Fixture Client', email: 'fixture@example.test', status: 'Active' };
const invoice = {
    id: 1, invoice_number: 'INV-001', status: 'Unpaid', business_owner_id: 7,
    clientEmail: 'dev@localhost', amount: 500, ca_name: 'Fixture Adviser',
};
const fixtures = {
    '/profile': { id: 7, email: 'dev@localhost' },
    '/ca/icai-verification': { isVerified: true, isSubscribed: true },
    '/ca/finpro-subscription': { status: 'active', planName: 'Fin-Pro Solo' },
    '/ca/invoices': [invoice],
    '/ca/clients': [auditClient],
    '/ca/clients/4/documents': [
        { id: 5, name: fixtureFiles['/__pdf_files/vault.pdf'], type: 'PDF', path: '/__pdf_files/vault.pdf', status: 'Uploaded' },
    ],
    '/ca/documents/versions/5': [
        { id: 8, file_name: fixtureFiles['/__pdf_files/version.pdf'], file_path: '/__pdf_files/version.pdf', file_type: 'PDF' },
    ],
    '/ca/clients/4/phase-document': {
        phase: 'Phase 1', fileName: fixtureFiles['/__pdf_files/phase.pdf'], filePath: '/__pdf_files/phase.pdf', fileType: 'PDF',
    },
    '/split-expenses': [{
        id: 9, title: 'Fixture Split Ticket', currency: 'INR', currencySymbol: '₹',
        participants: [{ name: 'You', email: 'dev@localhost', role: 'admin', isAdmin: true, status: 'accepted' }],
        expenses: [
            { id: 10, title: 'Receipt fixture', paidBy: 'You', date: '2026-11-30', amount: 80,
                documentUrl: origin + '/__pdf_files/split.pdf', documentName: splitFilename },
        ],
    }],
    '/people/records': [{
        id: 11, title: 'People PDF fixture', file_type: 'PDF', file_name: peopleFilename,
        attachment_url: '/__pdf_files/people.pdf', created_at: '2026-11-30T09:13:00Z',
    }],
};

async function makePdf() {
    const document = await PDFDocument.create();
    const regular = await document.embedFont(StandardFonts.Helvetica);
    const bold = await document.embedFont(StandardFonts.HelveticaBold);
    for (const [index, dimensions] of [[0, [400, 300]], [1, [500, 350]]]) {
        const page = document.addPage(dimensions);
        page.drawRectangle({ x: 20, y: 80, width: 250, height: 100, color: rgb(0.9, 0.8, 0.3) });
        page.drawText('CLIKS statement fixture ' + (index + 1), { x: 30, y: 135, font: bold, size: 18 });
        page.drawText('Paid: 500.00', { x: 120, y: 105, font: regular, size: 11, rotate: { type: 'degrees', angle: 12 } });
    }
    return Buffer.from(await document.save());
}

const original = await makePdf();
let pdfResponse = null;
let leakedPassword = false;
const requests = [];
const history = [];
const fixtureMiddleware = {
    name: 'cliks-pdf-audit-fixtures',
    configureServer(server) {
        server.middlewares.use(async (request, response, next) => {
            const { pathname } = new URL(request.url, origin);
            const isPdf = pathname === invoicePath || pathname in fixtureFiles;
            if (pathname === '/__pdf_business_ca') {
                const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/scripts/fixtures/pdf-business-ca.jsx"></script></body></html>';
                response.setHeader('Content-Type', 'text/html');
                response.end(await server.transformIndexHtml(pathname, html));
                return;
            }
            if (pathname.startsWith('/bnx-api/')) {
                response.statusCode = 404;
                response.end();
                return;
            }
            if (!pathname.startsWith('/api/v1/') && !isPdf) return next();
            leakedPassword ||= JSON.stringify([request.url, request.headers]).includes(password);
            request.on('data', chunk => { leakedPassword ||= chunk.toString().includes(password); });
            requests.push({ pathname, accept: request.headers.accept, authorization: request.headers.authorization, method: request.method });
            response.setHeader('Cache-Control', 'no-store');
            if (isPdf) {
                if (pdfResponse?.type === 'html') {
                    response.setHeader('Content-Type', 'text/html');
                    response.end('<html><p>Invoice preview fixture</p></html>');
                    return;
                }
                const filename = fixtureFiles[pathname] || invoiceFilename;
                response.setHeader('Content-Type', 'application/pdf');
                const disposition = request.headers['sec-fetch-dest'] === 'iframe' ? 'inline' : 'attachment';
                response.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
                response.end(pdfResponse?.bytes || original);
                return;
            }
            const endpoint = pathname.slice('/api/v1'.length);
            if (endpoint === '/pdf-audit-unauthorized') {
                response.statusCode = 401;
            }
            if (endpoint === '/pdf-audit-empty') {
                response.statusCode = 204;
                response.end();
                return;
            }
            if (endpoint === '/pdf-audit-text') {
                response.setHeader('Content-Type', 'text/plain');
                response.end('text audit fixture');
                return;
            }
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify({ data: fixtures[endpoint] ?? [] }));
        });
    },
};

function connect(url, onEvent) {
    const socket = new WebSocket(url);
    let sequence = 0;
    const pending = new Map();
    socket.addEventListener('message', ({ data }) => {
        const item = JSON.parse(data);
        if (item.id) {
            const response = pending.get(item.id);
            if (!response) return;
            pending.delete(item.id);
            clearTimeout(response.timeout);
            if (item.error) response.reject(Error(item.error.message));
            else response.resolve(item.result);
        } else onEvent?.(item);
    });
    socket.addEventListener('close', () => {
        for (const response of pending.values()) {
            clearTimeout(response.timeout);
            response.reject(Error('Browser connection closed'));
        }
        pending.clear();
    });
    return new Promise((resolve, reject) => {
        socket.addEventListener('error', reject, { once: true });
        socket.addEventListener('open', () => {
            resolve({
                close: () => socket.close(),
                send(method, params = {}) {
                    const id = ++sequence;
                    return new Promise((resolveMessage, rejectMessage) => {
                        const timeout = setTimeout(() => {
                            pending.delete(id);
                            rejectMessage(Error('Browser command timed out: ' + method));
                        }, 20000);
                        pending.set(id, { resolve: resolveMessage, reject: rejectMessage, timeout });
                        socket.send(JSON.stringify({ id, method, params }));
                    });
                },
            });
        }, { once: true });
    });
}

async function until(check, name, ms = 12000) {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
        const value = await check();
        if (value) return value;
        await pause(75);
    }
    throw Error('Timed out waiting for ' + name);
}

async function fingerprint(bytes, suppliedPassword) {
    const task = getDocument({
        data: Uint8Array.from(bytes), password: suppliedPassword, useSystemFonts: false,
        standardFontDataUrl: path.join(root, 'node_modules', 'pdfjs-dist', 'standard_fonts').replaceAll('\\', '/') + '/',
    });
    try {
        const pdf = await task.promise;
        const pages = [];
        for (let index = 1; index <= pdf.numPages; index++) {
            const page = await pdf.getPage(index);
            const viewport = page.getViewport({ scale: 1 });
            const canvas = pdf.canvasFactory.create(viewport.width, viewport.height);
            await page.render({ canvas: canvas.canvas, canvasContext: canvas.context, viewport }).promise;
            const pixels = canvas.context.getImageData(0, 0, viewport.width, viewport.height).data;
            const text = (await page.getTextContent()).items.map(({ str, transform }) => ({ str, transform }));
            pages.push({ bounds: page.view, text, pixels: createHash('sha256').update(pixels).digest('hex') });
            pdf.canvasFactory.destroy(canvas);
        }
        return pages;
    } finally {
        await task.destroy();
    }
}

const artifacts = await mkdtemp(path.join(os.tmpdir(), 'cliks-pdf-audit-'));
const downloadPath = path.join(artifacts, 'downloads');
await mkdir(downloadPath);
let server;
let browser;
let browserConnection;
let pageConnection;
try {
    process.env.VITE_API_BASE_URL = origin + '/api/v1';
    process.env.VITE_DEV_AUTH_BYPASS = 'true';
    server = await createServer({ root, plugins: [fixtureMiddleware], server: { host: '127.0.0.1', port: 5187, strictPort: true, open: false } });
    await server.listen();

    const browserPath = process.env.CLIKS_TEST_CHROMIUM || [
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        '/usr/bin/chromium', '/usr/bin/google-chrome',
    ].find(existsSync);
    assert(browserPath, 'Set CLIKS_TEST_CHROMIUM to a Chromium-based browser executable.');
    const profile = path.join(artifacts, 'profile');
    browser = spawn(browserPath, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--disable-background-networking',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        '--remote-debugging-port=0', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        '--user-data-dir=' + profile, 'about:blank',
    ], { stdio: 'ignore', windowsHide: true });
    const port = await until(async () => {
        try { return (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0]; }
        catch { return null; }
    }, 'Chromium debugging port');
    const debugBase = 'http://127.0.0.1:' + port;
    const browserTarget = await (await fetch(debugBase + '/json/version')).json();
    const downloads = [];
    const completed = new Set();
    let unexpectedBrowserDialog = false;
    browserConnection = await connect(browserTarget.webSocketDebuggerUrl, ({ method, params }) => {
        if (method === 'Browser.downloadWillBegin') downloads.push(params);
        if (method === 'Browser.downloadProgress' && params.state === 'completed') completed.add(params.guid);
    });
    await browserConnection.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath, eventsEnabled: true });
    const pageTarget = (await (await fetch(debugBase + '/json/list')).json()).find(target => target.type === 'page');
    pageConnection = await connect(pageTarget.webSocketDebuggerUrl, event => {
        if (event.method === 'Page.javascriptDialogOpening') {
            unexpectedBrowserDialog ||= event.params.message !== 'Audit session saved successfully!';
            pageConnection.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
        }
        if (['Runtime.consoleAPICalled', 'Runtime.exceptionThrown', 'Log.entryAdded', 'Network.requestWillBeSent'].includes(event.method)) {
            leakedPassword ||= JSON.stringify(event.params).includes(password);
        }
    });
    const send = pageConnection.send;
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Network.enable');
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `
        if (location.origin === ${JSON.stringify(origin)}) {
            localStorage.setItem('books_auth_token', ${JSON.stringify(mockToken)});
            window.pdfAuditStorage = [];
            const setItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                window.pdfAuditStorage.push([key, value]);
                return setItem.call(this, key, value);
            };
        }
    ` });

    const evaluate = async expression => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }).catch(error => {
            throw Error(error.message + ' while evaluating ' + expression.replaceAll(password, '[redacted]').slice(0, 150));
        });
        if (exceptionDetails) throw Error(result.description || exceptionDetails.text);
        return result.value;
    };
    const query = selector => `document.querySelector(${JSON.stringify(selector)})`;
    const have = selector => until(() => evaluate(`!!${query(selector)}`), selector);
    const click = async selector => {
        await have(selector);
        await evaluate(`${query(selector)}.click(); true`);
    };
    const clickText = async (selector, text) => {
        const expression = `[...document.querySelectorAll(${JSON.stringify(selector)})].find(el=>el.textContent.trim()===${JSON.stringify(text)})`;
        await until(() => evaluate(`!!(${expression})`), text);
        await evaluate(`(${expression}).click(); true`);
    };
    const go = async route => {
        await send('Page.bringToFront');
        await send('Page.navigate', { url: origin + route });
        await until(async () => {
            try {
                return await evaluate(`location.pathname===${JSON.stringify(route)} && document.readyState!=='loading'`);
            } catch (error) {
                if (!/context|navigat/i.test(error.message)) throw error;
                return false;
            }
        }, route);
    };
    const fill = (id, value) => evaluate(`(() => {
        const input=document.getElementById(${JSON.stringify(id)});
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});
        input.dispatchEvent(new Event('input',{bubbles:true}));
    })()`);
    const modal = 'dialog.pdf-download-modal-card[open]';
    const submit = () => click(modal + ' button[type=submit]');
    const secure = () => click(modal + ' [value=protected]');
    const status = modal + ' [role=status]';
    const close = () => click(modal + ' .pdf-download-submit-btn');
    const selectedSource = async trigger => {
        await trigger();
        await have(modal);
        assert(await evaluate(`${query(modal + ' [value=normal]')}.checked`), 'Normal must be selected by default');
    };
    const expectNoDownload = async (action, message) => {
        const count = downloads.length;
        await action();
        await pause(200);
        assert.equal(downloads.length, count, message);
    };
    const downloaded = async (action, filename, expectedUrl) => {
        const index = downloads.length;
        await action();
        const event = await until(() => downloads[index], 'download ' + filename);
        await until(() => completed.has(event.guid), 'completed download ' + filename);
        await send('Page.bringToFront');
        assert.equal(event.suggestedFilename, filename);
        if (expectedUrl) assert.equal(new URL(event.url).pathname, expectedUrl);
        else assert(event.url.startsWith('blob:'), 'Password-protected file should download from local bytes');
        return readFile(path.join(downloadPath, event.guid));
    };
    const assertSecretPrivate = async () => {
        const stored = await evaluate('JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage),window.pdfAuditStorage])');
        assert(!stored.includes(password) && !leakedPassword, 'The PDF password appeared in storage, logs, or network requests');
    };
    const originalPages = await fingerprint(original);
    assert.equal(originalPages.length, 2);
    let protectedFixture;

    async function runLocation(name, trigger, filename, sourcePath, { invoiceDownload = false } = {}) {
        const requestIndex = requests.length;
        await selectedSource(trigger);
        assert.equal(await evaluate(`${query(modal + ' .pdf-download-filename')}.textContent`), filename);
        assert.deepEqual(await downloaded(submit, filename, sourcePath), original, 'Normal download bytes changed');
        await have(status);
        await close();

        await selectedSource(trigger);
        await secure();
        await fill('pdf-protect-password', password);
        await fill('pdf-protect-confirm', password);
        const encrypted = await downloaded(submit, filename);
        const dictionary = encrypted.toString('latin1');
        for (const marker of ['/Encrypt', '/AESV3', '/V 5', '/R 6']) assert(dictionary.includes(marker), 'Missing ' + marker);
        assert(!dictionary.includes(password), 'Password appears as text in the PDF');
        await assert.rejects(fingerprint(encrypted), error => error.name === 'PasswordException' && error.code === 1);
        await assert.rejects(fingerprint(encrypted, 'incorrect'), error => error.name === 'PasswordException' && error.code === 2);
        assert.deepEqual(await fingerprint(encrypted, password), originalPages, 'Text, page geometry, or rendered pixels changed');
        if (invoiceDownload) {
            const secureRequest = requests.slice(requestIndex).find(request => request.pathname === invoicePath && request.accept === 'application/pdf');
            assert.equal(secureRequest?.authorization, 'Bearer ' + mockToken);
            assert.equal(secureRequest?.method, 'GET');
        }
        await have(status);
        assert(!await evaluate(`!!${query('#pdf-protect-password')}`), 'Password remains in the form after success');
        await close();
        await assertSecretPrivate();
        protectedFixture = encrypted;
        history.push(name);
        console.log('PASS ' + name + ' | modal, original bytes and filename, AES-256, reader passwords, rendered pages');
    }

    const openInvoiceCard = () => clickText('button', 'Download PDF');
    await go('/__pdf_business_ca');
    await runLocation('Business CA invoice card (component harness)', openInvoiceCard, invoiceFilename, invoicePath, { invoiceDownload: true });

    console.log('Opening the personal CA workspace');
    await go('/ca');
    await clickText('button', 'Time Tracking');
    await clickText('button', 'Start Audit Session');
    await clickText('button', 'Stop & Save');
    await runLocation('CA Professional Billing invoice table', () => clickText('button', 'PDF'), invoiceFilename, invoicePath, { invoiceDownload: true });
    await clickText('button', 'Workpaper');
    await clickText('button', 'Open Checklist →');
    const vault = '/__pdf_files/vault.pdf';
    await runLocation('CA client document vault', () => click(`a[title=Download][href="${vault}"]`), fixtureFiles[vault], vault);
    await click('[title="Version History"]');
    const version = '/__pdf_files/version.pdf';
    await runLocation('CA document version history', () => click(`a[download][href="${version}"]`), fixtureFiles[version], version);
    await evaluate(`[...document.querySelectorAll('h3')].find(el=>el.textContent.includes('Document Version History')).parentElement.querySelector('button').click(); true`);
    await clickText('button', '📂 2 Phases Open');
    await clickText('button', 'inner file view');
    const phase = '/__pdf_files/phase.pdf';
    await runLocation('CA phase document preview', () => click(`a[download][href="${phase}"]`), fixtureFiles[phase], phase);

    await go('/payments/split-collect');
    await clickText('h3', 'Fixture Split Ticket');
    await click('[title="Click to view attachment inline"]');
    const split = '/__pdf_files/split.pdf';
    await runLocation('Split & Collection attachment preview download', () => clickText('a[download]', 'Download'), splitFilename, split);
    await runLocation('Split & Collection PDF preview fallback link', () => clickText('a[download]', 'click here to download or open directly'), splitFilename, split);

    await go('/payments/people/records');
    const people = '/__pdf_files/people.pdf';
    const openPeopleRecord = () => click(`a[href$="${people}"]`);
    await runLocation('People Records attachment download', openPeopleRecord, peopleFilename, people);
    assert.equal(history.length, 8);

    for (const [width, height] of [[320, 568], [768, 600], [1440, 900]]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        for (const theme of ['light', 'dark']) {
            await evaluate(`document.documentElement.dataset.theme='${theme}'; true`);
            await selectedSource(openPeopleRecord);
            await secure();
            assert(await evaluate(`(() => {
                const d=${query(modal)}, b=d.querySelector('.pdf-download-body'), f=d.querySelector('.modal-footer');
                const rect=d.getBoundingClientRect(), footer=f.getBoundingClientRect(), color=getComputedStyle(d).backgroundColor;
                return rect.left>=0 && rect.right<=innerWidth && rect.top>=0 && footer.bottom<=innerHeight
                    && d.scrollWidth<=d.clientWidth && b.scrollWidth<=b.clientWidth && d.matches(':modal')
                    && color !== 'rgba(0, 0, 0, 0)' && ('${theme}' === 'light' || color !== 'rgb(255, 255, 255)');
            })()`), `Broken layout at ${width}x${height} ${theme}`);
            await expectNoDownload(() => clickText(modal + ' button', 'Cancel'), 'Cancelling downloaded a file');
        }
        console.log('PASS light and dark modal layout at ' + width + 'x' + height);
    }

    await selectedSource(openPeopleRecord);
    await secure();
    await expectNoDownload(submit, 'Blank password downloaded a file');
    assert.match(await evaluate(`${query(modal + ' [role=alert]')}.textContent`), /enter a password/i);
    await fill('pdf-protect-password', password);
    await fill('pdf-protect-confirm', 'different');
    await expectNoDownload(submit, 'Mismatched password downloaded a file');
    assert.match(await evaluate(`${query(modal + ' [role=alert]')}.textContent`), /do not match/i);
    await expectNoDownload(() => clickText(modal + ' button', 'Cancel'), 'Cancelling with a password downloaded a file');

    for (const [response, message] of [[{ type: 'html' }, /HTML preview/i], [{ bytes: protectedFixture }, /already password protected/i]]) {
        pdfResponse = response;
        await selectedSource(openPeopleRecord);
        await secure();
        assert.equal(await evaluate(`${query('#pdf-protect-password')}.value`), '', 'Password retained after cancellation');
        await fill('pdf-protect-password', password);
        await fill('pdf-protect-confirm', password);
        await expectNoDownload(async () => {
            await submit();
            await have(modal + ' [role=alert]');
        }, 'A failing secure attempt downloaded a file');
        assert.match(await evaluate(`${query(modal + ' [role=alert]')}.textContent`), message);
        assert.equal(await evaluate(`${query('#pdf-protect-password')}.value`), '');
        await clickText(modal + ' button', 'Cancel');
    }
    pdfResponse = null;
    await assertSecretPrivate();
    console.log('PASS validation, cancel, HTML and encryption errors, no fallback file, and password privacy');

    const apiRegression = await evaluate(`(async()=>{
        const {apiClient}=await import('/src/api/client.js');
        let authEvent=false;
        const listener=({detail})=>{authEvent=detail.status===401&&detail.endpoint==='/pdf-audit-unauthorized';};
        window.addEventListener('auth:unauthorized',listener);
        const json=await apiClient.get('/profile');
        const text=await apiClient.get('/pdf-audit-text',{responseType:'text'});
        const empty=await apiClient.get('/pdf-audit-empty',{responseType:'blob'});
        let rejected=false;
        try { await apiClient.get('/pdf-audit-unauthorized',{responseType:'blob'}); }
        catch(error) { rejected=error.status===401; }
        window.removeEventListener('auth:unauthorized',listener);
        return {json:json.data.id,text,empty,authEvent,rejected};
    })()`);
    assert.deepEqual(apiRegression, { json: 7, text: 'text audit fixture', empty: null, authEvent: true, rejected: true });
    assert(!unexpectedBrowserDialog, 'Unexpected browser alert or confirmation');
    console.log('PASS API JSON, text, empty responses, and existing 401 authentication event');
    console.log('Eight PDF locations verified against mocked endpoints. No live API was contacted.');
} catch (error) {
    console.error(error.stack);
    process.exitCode = 1;
} finally {
    if (browserConnection) {
        await Promise.race([browserConnection.send('Browser.close').catch(() => {}), pause(1500)]);
        browserConnection.close();
    }
    pageConnection?.close();
    if (browser?.exitCode === null) browser.kill();
    server?.httpServer?.closeAllConnections();
    await server?.close();
    if (path.dirname(path.resolve(artifacts)) === path.resolve(os.tmpdir())) {
        await rm(artifacts, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }).catch(() => {});
    }
}
