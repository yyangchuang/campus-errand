const http = require('http');
const WS = require('./node_modules/ws');
const PROJ = '/Users/chuangyang/project/todo/client';

// 1. HTTP /v2/auto 状态
http.get('http://127.0.0.1:9420/v2/auto?project=' + encodeURIComponent(PROJ), (res) => {
  console.log('HTTP status:', res.statusCode);
  console.log('HTTP headers:', JSON.stringify(res.headers));
  let body = '';
  res.on('data', d => body += d);
  res.on('end', () => console.log('HTTP body:', body.substring(0, 500)));
}).on('error', e => console.log('HTTP ERR:', e.message));

// 2. WebSocket
setTimeout(() => {
  const url = 'ws://127.0.0.1:9420/v2/auto?project=' + encodeURIComponent(PROJ);
  console.log('\nWS connect to:', url);
  const ws = new WS(url, { handshakeTimeout: 5000 });
  ws.on('open', () => { console.log('✅ WS OPEN!'); ws.close(); });
  ws.on('message', msg => console.log('📨 msg:', msg.toString().substring(0, 200)));
  ws.on('error', e => console.log('❌ WS err:', e.message));
  ws.on('close', () => { console.log('WS closed'); process.exit(0); });
  setTimeout(() => { console.log('⏰ 6s 超时'); process.exit(1); }, 6000);
}, 1500);
