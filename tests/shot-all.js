const WebSocket = require('ws');
const automator = require('miniprogram-automator');
const fs = require('fs');
const path = require('path');

const wsUrl = 'ws://127.0.0.1:9420/v2/auto?project=/Users/chuangyang/project/todo/client';

console.log('Testing WebSocket...');
console.log('URL:', wsUrl);

const ws = new WebSocket(wsUrl);
ws.on('open', () => {
  console.log('✅ Raw WebSocket connected!');
  ws.close();
  tryAutomator();
});
ws.on('error', (e) => {
  console.log('❌ WebSocket error:', e.message);
  tryAutomator();
});
ws.on('close', () => console.log('WebSocket closed'));

async function tryAutomator() {
  console.log('\nTrying miniprogram-automator connect...');
  try {
    const miniProgram = await automator.connect({ wsEndpoint: wsUrl });
    console.log('✅ automator connected!');
    
    const shotDir = path.join(__dirname, 'shots');
    if (!fs.existsSync(shotDir)) fs.mkdirSync(shotDir, { recursive: true });
    
    const pages = [
      { url: '/pages/login/login', name: '01-login' },
      { url: '/pages/publish/publish', name: '02-publish' },
      { url: '/pages/pending/pending', name: '03-pending' },
      { url: '/pages/my-orders/my-orders', name: '04-my-orders' },
      { url: '/pages/profile/profile', name: '05-profile' },
    ];
    
    for (const p of pages) {
      try {
        console.log(`→ ${p.url}`);
        const page = await miniProgram.reLaunch({ url: p.url });
        await page.waitFor(1500);
        await page.screenshot({ path: path.join(shotDir, `${p.name}.png`) });
        console.log(`  ✅ ${p.name}.png`);
      } catch (e) {
        console.log(`  ❌ ${p.name}: ${e.message}`);
      }
    }
    
    await miniProgram.close();
    console.log('\n✅ Done!');
  } catch (e) {
    console.log('❌ automator failed:', e.message);
  }
}

setTimeout(() => { console.log('Timeout'); process.exit(1); }, 15000);
