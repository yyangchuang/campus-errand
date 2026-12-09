const automator = require('miniprogram-automator');
const path = require('path');
const fs = require('fs');

const SS = path.join(__dirname, 'screenshots');
if (!fs.existsSync(SS)) fs.mkdirSync(SS, { recursive: true });

const PROJ = '/Users/chuangyang/project/todo/client';
const wsUrl = 'ws://127.0.0.1:9420/v2/auto?project=' + encodeURIComponent(PROJ);

async function main() {
  console.log('🚀 连接:', wsUrl);
  const mp = await automator.connect({ wsEndpoint: wsUrl });
  console.log('✅ 连接成功！appId:', mp.appId);

  const pages = [
    ['login',    '/pages/login/login'],
    ['pending',  '/pages/pending/pending'],
    ['publish',  '/pages/publish/publish'],
    ['orders',   '/pages/my-orders/my-orders'],
    ['profile',  '/pages/profile/profile'],
    ['detail',   '/pages/detail/detail'],
  ];

  for (const [name, route] of pages) {
    console.log('📸', name, route);
    try {
      await mp.reLaunch(route);
      await new Promise(r => setTimeout(r, 3000));
      const p = path.join(SS, name + '.png');
      await mp.screenshot({ path: p });
      const sz = fs.statSync(p).size;
      console.log('   ✓ ' + (sz/1024).toFixed(0) + 'KB');
    } catch (e) {
      console.log('   ✗', e.message.substring(0, 80));
    }
  }

  await mp.close();
  console.log('\n✅ 全部截图完成！目录: tests/e2e/screenshots/');
}

main().catch(e => console.error('❌', e.message));
