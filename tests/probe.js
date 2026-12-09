const WebSocket = require('ws');
const automator = require('miniprogram-automator');

async function test() {
  const urls = [
    'ws://127.0.0.1:27149',
    'ws://127.0.0.1:27149/v2/auto',
    'ws://127.0.0.1:9420/v2/auto?project=/Users/chuangyang/project/todo/client',
  ];

  for (const url of urls) {
    await new Promise((resolve) => {
      const ws = new WebSocket(url);
      ws.on('open', async () => {
        console.log('✅ WS:', url);
        ws.close();
        try {
          const mp = await automator.connect({ wsEndpoint: url });
          console.log('   → automator OK!');
          await mp.close();
        } catch (e) { console.log('   → FAIL:', e.message); }
        resolve();
      });
      ws.on('error', (e) => { console.log('❌', url, '→', e.message); resolve(); });
      ws.on('close', resolve);
    });
  }
}

test().then(() => process.exit(0));
