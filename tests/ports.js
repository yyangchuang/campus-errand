const http = require('http');
const WS = require('./node_modules/ws');

function tryHttp(port, path) {
  return new Promise(resolve => {
    http.get('http://127.0.0.1:' + port + path, (res) => {
      let loc = res.headers.location || '-';
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => resolve({ port, path, status: res.statusCode, loc, body: body.substring(0, 100) }));
    }).on('error', e => resolve({ port, path, err: e.message }));
  });
}

function tryWS(url) {
  return new Promise(resolve => {
    const ws = new WS(url);
    let opened = false;
    ws.on('open', () => { opened = true; resolve({ url, ok: true }); ws.close(); });
    ws.on('error', e => resolve({ url, ok: false, err: e.message }));
    setTimeout(() => { if (!opened) { ws.terminate(); resolve({ url, ok: false, err: 'timeout' }); } }, 3000);
  });
}

async function main() {
  console.log('=== HTTP 9420 /auto ===');
  console.log(await tryHttp(9420, '/auto'));

  console.log('\n=== 50798 ===');
  for (const p of ['/', '/ws', '/auto', '/__miniprogram', '/__wx_devtools']) {
    const r = await tryHttp(50798, p);
    console.log(r.status, r.path, r.loc || '');
  }

  console.log('\n=== WebSocket 尝试 ===');
  for (const port of [50798, 9420]) {
    for (const p of ['', '/ws', '/auto', '/__miniprogram']) {
      const r = await tryWS('ws://127.0.0.1:' + port + p);
      if (r.ok) console.log('✅', r.url);
    }
  }

  console.log('\n=== 扫描 Electron 所有端口 ===');
  const { execSync } = require('child_process');
  const out = execSync('lsof -i -P -n 2>/dev/null | grep LISTEN | grep -E "Electron|wechatweb"', { encoding: 'utf8' });
  console.log(out);
}

main();
