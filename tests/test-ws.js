const http = require('http');
const crypto = require('crypto');

const key = crypto.randomBytes(16).toString('base64');
const project = '/Users/chuangyang/project/todo/client';
const path = '/v2/auto?project=' + encodeURIComponent(project);

console.log('Test WS upgrade to:', path);

const req = http.request({
  hostname: '127.0.0.1',
  port: 9420,
  path: path,
  method: 'GET',
  headers: {
    'Upgrade': 'websocket',
    'Connection': 'Upgrade',
    'Sec-WebSocket-Key': key,
    'Sec-WebSocket-Version': '13',
  },
}, (res) => {
  console.log('HTTP status:', res.statusCode);
  console.log('headers:', JSON.stringify(res.headers));
  let body = '';
  res.on('data', d => body += d);
  res.on('end', () => console.log('body:', body.substring(0, 300)));
});

req.on('upgrade', (res, socket, head) => {
  console.log('✅ WS UPGRADED! status:', res.statusCode);
  console.log('headers:', JSON.stringify(res.headers));
  socket.destroy();
});

req.on('error', e => console.log('❌ error:', e.message));
req.end();

setTimeout(() => process.exit(0), 3000);
