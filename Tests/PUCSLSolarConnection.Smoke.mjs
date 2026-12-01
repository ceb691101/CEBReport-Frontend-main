import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';

// Run with Vite on port 5173. CHROME_PATH can override the local Chrome install.
const temp = resolve('node_modules/.tmp');
mkdirSync(temp, { recursive: true });
const fixture = mkdtempSync(join(temp, 'pucsl-fixture-'));
const entry = join(fixture, 'pucsl-division-preview.tsx');
const html = join(fixture, 'pucsl-division-preview.html');
writeFileSync(entry, `
import React from 'react';
import { createRoot } from 'react-dom/client';
import PUCSLSolarConnection from '/src/mainTopics/PUCSL/PUCSLSolarConnection';
window.divisionRequests = 0;
window.reportRequests = [];
window.fetch = async (url, options) => {
 let data;
 if (String(url).endsWith('/ordinary/region')) {
  window.divisionRequests++;
  await new Promise(resolve => setTimeout(resolve, 200));
  if (window.divisionRequests === 1) return Response.json({ data: null, errorMessage: 'Database connection failed.' });
  data = ['R1','R2','R3','R4'].map(RegionCode => ({ RegionCode }));
 } else if (String(url).endsWith('/ordinary/province')) data = [{ ProvinceCode: '1', ProvinceName: 'WPN' }];
 else if (String(url).endsWith('/areas/billcycle/min')) data = { MaxBillCycle: '457', BillCycles: ['Sep 26'] };
 else if (String(url).endsWith('/solarConnections')) {
  const request = JSON.parse(options.body);
  window.reportRequests.push(request);
  const row = { Category: 'I2', Year: '26', Month: '9', JournalAmount: 21.25, JournalUnits: 1.25, JournalEntriesWithoutRate: 1 };
  if (request.reportType === 'FixedSolarData') {
   for (const field of ['NoOfCustomers', 'KwhAt1550', 'KwhAt22', 'KwhAt3450', 'KwhAt37', 'KwhAt2318', 'KwhAt2706', 'KwhOthers', 'PaidAmount']) row[field] = 0;
  } else {
   for (const band of ['0To20', '20To100', '100To500', 'Above500', 'Aggregator']) {
    for (const field of ['NoOfCustomers', 'KwhUnits', 'PaidAmount']) row[field + band] = 0;
   }
  }
  data = [row, { ...row, Category: 'D', JournalAmount: 8.75, JournalUnits: 1.25, JournalEntriesWithoutRate: 0 }];
 }
 else throw new Error('Unexpected request: ' + url);
 return Response.json({ data, errorMessage: null });
};
createRoot(document.getElementById('root')).render(<PUCSLSolarConnection />);
`);
writeFileSync(html, '<!doctype html><html><body><div id="root"></div><script type="module" src="./pucsl-division-preview.tsx"></script></body></html>');
const profile = mkdtempSync(join(temp, 'pucsl-browser-'));
const browser = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
 '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
 '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore', windowsHide: true });
browser.on('error', error => { console.error(error); });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check) {
 const deadline = Date.now() + 45000;
 while (Date.now() < deadline) { const value = await check(); if (value) return value; await pause(100); }
 throw new Error('Timed out waiting for browser or division lookup.');
}
let socket;
let command;
try {
 const portFile = join(profile, 'DevToolsActivePort');
 await until(() => existsSync(portFile));
 const port = readFileSync(portFile, 'utf8').split('\n')[0].trim();
 const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
 socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
 await new Promise((resolve, reject) => { socket.addEventListener('open', resolve); socket.addEventListener('error', reject); });
 let sequence = 0;
 const pending = new Map();
 const errors = [];
 socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id) {
   const request = pending.get(message.id);
   if (request) { pending.delete(message.id); message.error ? request.reject(message.error) : request.resolve(message.result); }
  }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
 });
 command = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
 });
 const evaluate = async expression => {
  const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
 };
 const select = (id, value) => evaluate(`(() => {
  const el = document.getElementById(${JSON.stringify(id)});
  el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change', { bubbles: true }));
 })()`);
 await command('Page.enable');
 await command('Runtime.enable');
 await command('Page.navigate', { url: `http://localhost:5173/node_modules/.tmp/${basename(fixture)}/pucsl-division-preview.html` });
 await until(() => evaluate(`document.querySelectorAll('select').length === 5`));
 await select('pucsl-report-category', 'Division');
 await until(() => evaluate(`Boolean(document.querySelector('[role=alert]'))`));
 assert.equal(await evaluate(`document.querySelector('[role=alert] p').textContent`), 'Database connection failed.');
 assert.equal(await evaluate(`document.getElementById('pucsl-division').disabled`), true);
 assert.equal(await evaluate(`document.getElementById('pucsl-division').value`), '');
 assert.equal(await evaluate(`document.querySelector('button[type=submit]').disabled`), true);
 await evaluate(`document.querySelector('[role=alert] button').click()`);
 await until(() => evaluate(`document.getElementById('pucsl-division').options.length === 5`));
 assert.deepEqual(await evaluate(`Array.from(document.getElementById('pucsl-division').options).map(o => o.value)`), ['', 'R1', 'R2', 'R3', 'R4']);
 assert.equal(await evaluate(`Boolean(document.querySelector('[role=alert]'))`), false);
 assert.equal(await evaluate(`document.getElementById('pucsl-division').disabled`), false);
 assert.equal(await evaluate(`window.divisionRequests`), 2);
 await select('pucsl-division', 'R1');
 await until(() => evaluate(`!document.getElementById('pucsl-bill-cycle').disabled`));
 await select('pucsl-bill-cycle', '457');
 await select('pucsl-report-type', 'TotalSolarCustomers');
 await until(() => evaluate(`!document.querySelector('button[type=submit]').disabled`));
 // A pending response from a previous category must not update the current one.
 await select('pucsl-report-category', 'Province');
 await select('pucsl-report-category', 'Division');
 await select('pucsl-report-category', 'Province');
 await pause(300);
 assert.equal(await evaluate(`document.querySelectorAll('select')[1].options[1].value`), '1');
 assert.equal(await evaluate(`Array.from(document.getElementById('pucsl-report-type').options).some(option => option.textContent.includes('Journals'))`), false);
 await select('pucsl-report-category', 'Division');
 await until(() => evaluate(`!document.getElementById('pucsl-division').disabled && document.getElementById('pucsl-division').options.length === 5`));
 await select('pucsl-division', 'R2');
 await select('pucsl-bill-cycle', '457');
 for (const type of ['FixedSolarData', 'VariableSolarData']) {
  await select('pucsl-report-type', type);
  await select('pucsl-solar-type', 'Net Accounting');
  await evaluate(`document.querySelector('button[type=submit]').click()`);
  await until(() => evaluate(`Boolean(document.querySelector('tbody tr'))`));
  assert.deepEqual(await evaluate(`Array.from(document.querySelector('thead tr').cells).slice(-2).map(cell => cell.textContent)`),
   ['Journal Amount (Rs.)', 'Journal Units (kWh)']);
  assert.deepEqual(await evaluate(`Array.from(document.querySelector('tbody tr').cells).slice(-2).map(cell => cell.textContent)`),
   ['21.25', '1.25']);
  assert.deepEqual(await evaluate(`Array.from(document.querySelector('tfoot tr').cells).slice(-2).map(cell => cell.textContent)`),
   ['30.00', '2.5']);
  assert.match(await evaluate('document.body.textContent'), /1 entry without a usable rate/, type);
  const csv = await evaluate(`(async () => {
   let exported;
   const createObjectURL = URL.createObjectURL;
   const download = HTMLAnchorElement.prototype.click;
   try {
    URL.createObjectURL = blob => { exported = blob.text(); return ''; };
    HTMLAnchorElement.prototype.click = () => {};
    Array.from(document.querySelectorAll('button')).find(button => button.textContent.trim() === 'CSV').click();
    return await exported;
   } finally {
    URL.createObjectURL = createObjectURL;
    HTMLAnchorElement.prototype.click = download;
   }
  })()`);
  assert.match(csv, /"Total".*,"30\.00","2\.5"$/);
  assert.deepEqual(await evaluate('window.reportRequests.at(-1)'), {
   reportCategory: 'Region', typeCode: 'R2', billCycle: '457', reportType: type, solarType: 'NetAccounting',
  });
  await evaluate(`Array.from(document.querySelectorAll('button')).find(button => button.textContent === 'Back to Form').click()`);
 }
 assert.deepEqual(errors, []);
 console.log('PASS: Division retry and scope switching, plus journal columns in the Fixed and Variable reports.');
} finally {
 if (command) await command('Browser.close').catch(() => {});
 socket?.close();
 if (browser.exitCode === null) browser.kill();
 unlinkSync(entry);
 unlinkSync(html);
 rmdirSync(fixture);
}
