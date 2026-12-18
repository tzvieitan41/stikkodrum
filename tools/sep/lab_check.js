// Runs lab/htd-speed.html in headless Chromium to check the page and the exported model work end to end:
// the CPU (wasm) run must finish; WebGPU here is SwiftShader (a GPU emulated on the CPU, very slow), so that run only
// shows whether onnxruntime takes the model on WebGPU, within a time limit, and may not finish.
// Usage: node lab_check.js SITE_DIR  -> prints the results, writes ../requests.txt (files the page loaded)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = process.argv[2];
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Content-Length': fs.statSync(f).size });
  fs.createReadStream(f).pipe(r);
}).listen(8770);
const req = new Set();
async function once(b, mode, minutes) {
  const p = await (await b.newContext()).newPage(); let result = null;
  p.on('request', q => req.add(new URL(q.url()).pathname));
  p.on('console', m => { const t = m.text(); console.log(mode, t.slice(0, 600)); if (t.startsWith('HTD HTD_RESULT ')) result = JSON.parse(t.slice(15)); });
  await p.goto('http://localhost:8770/lab/htd-speed.html?auto=' + mode);
  for (let i = 0; i < minutes * 120 && !result; i++) await p.waitForTimeout(500);
  await p.context().close();
  return result;
}
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader'] });
  const cpu = await once(b, 'wasm', 10);
  console.log('CPU RESULT', JSON.stringify(cpu));
  const mins = +(process.argv[3] || 0);
  if (mins) { const gpu = await once(b, 'webgpu', mins); console.log('WEBGPU RESULT', gpu ? JSON.stringify(gpu) : 'did not finish in time (SwiftShader)'); }
  fs.writeFileSync(path.join(root, '..', 'requests.txt'), [...req].join('\n') + '\n');
  await b.close(); srv.close();
  if (!cpu || cpu.error || cpu.cpu_finite !== true) { console.log('::error::the page did not separate a chunk on the CPU'); process.exit(1); }
  if (!(cpu.cpu_snr_db > 40)) { console.log('::error::the page and the server disagree on the chunk: ' + cpu.cpu_snr_db + ' dB'); process.exit(1); }
})();
