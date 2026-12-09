const automator = require('miniprogram-automator');
const path = require('path');
const fs = require('fs');

const SS = path.join(__dirname, 'screenshots');
if (!fs.existsSync(SS)) fs.mkdirSync(SS, { recursive: true });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log('🚀 miniprogram-automator launch() 启动 IDE...');

  const mp = await automator.launch({
    cliPath: '/Applications/wechatwebdevtools.app/Contents/MacOS/cli',
    projectPath: '/Users/chuangyang/project/todo/client',
    port: 9420,
    timeout: 60000,
  });

  console.log('✅ IDE 已启动！appId:', mp.appId);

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
      await sleep(2500);
      const p = path.join(SS, name + '.png');
      await mp.screenshot({ path: p });
      const sz = fs.statSync(p).size;
      console.log('   ✓ ' + (sz/1024).toFixed(0) + 'KB');
    } catch (e) {
      console.log('   ✗', e.message.substring(0, 80));
    }
  }

  await mp.close();
  console.log('\n✅ 全部截图完成！tests/e2e/screenshots/');
}

main().catch(e => {
  console.error('❌ 失败:', e.message);
  console.error(e.stack);
  process.exit(1);
});
