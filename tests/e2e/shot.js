const automator = require('miniprogram-automator');
const path = require('path');
const fs = require('fs');

const SS = path.join(__dirname, 'screenshots');
if (!fs.existsSync(SS)) fs.mkdirSync(SS, { recursive: true });

async function main() {
  console.log('🚀 连接 ws://127.0.0.1:9420 ...');
  const mp = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:9420' });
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
    console.log('📸', name, '...');
    try {
      await mp.reLaunch(route);
      await new Promise(r => setTimeout(r, 2500));
      const p = path.join(SS, name + '.png');
      await mp.screenshot({ path: p });
      const size = fs.statSync(p).size;
      console.log('   ✓ ' + p + ' (' + (size/1024).toFixed(0) + 'KB)');
    } catch (e) {
      console.log('   ✗ 失败:', e.message);
    }
  }

  await mp.close();
  console.log('\n✅ 全部完成！');
}

main().catch(e => console.error('❌', e.message));
