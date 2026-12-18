// Runs lab/htd-speed.html in headless Chromium (CPU, and WebGPU on SwiftShader if this Chromium has it) to check the
// page and the exported model work end to end. Usage: node lab_check.js SITE_DIR  -> prints HTD_RESULT, writes requests.txt
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = process.argv[2];
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Content-Length': fs.statSync(f).size });
  fs.createReadStream(f).pipe(r);
}).listen(8770);
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader'] });
  const p = await (await b.newContext()).newPage(); const req = new Set(); let result = null;
  p.on('request', q => req.add(new URL(q.url()).pathname));
  p.on('console', m => { const t = m.text(); console.log(t.slice(0, 600)); if (t.startsWith('HTD HTD_RESULT ')) result = t.slice(15); });
  await p.goto('http://localhost:8770/lab/htd-speed.html?auto=' + (process.argv[3] || 'wasm,webgpu'));
  for (let i = 0; i < 2400 && !result; i++) await p.waitForTimeout(500);
  fs.writeFileSync(path.join(root, '..', 'requests.txt'), [...req].join('\n') + '\n');
  console.log('RESULT', result); await b.close(); srv.close();
  const R = result && JSON.parse(result);
  if (!R || R.error || R.cpu_finite !== true) { console.log('::error::the page did not separate a chunk on the CPU'); process.exit(1); }
})();
