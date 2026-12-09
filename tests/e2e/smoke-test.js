const automator = require('miniprogram-automator');
const path = require('path');
const fs = require('fs');

const SS_DIR = path.join(__dirname, 'screenshots');
if (!fs.existsSync(SS_DIR)) fs.mkdirSync(SS_DIR, { recursive: true });

const CLI = '/Applications/wechatwebdevtools.app/Contents/MacOS/cli';
const PROJ = '/Users/chuangyang/project/todo/client';

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log('🚀 启动自动化...');
  let mp;

  try {
    mp = await automator.launch({
      cliPath: CLI,
      projectPath: PROJ,
      port: 61720,
    });
    console.log('✅ launch 成功');
  } catch (e) {
    console.log('launch 失败:', e.message);
    console.log('尝试 connect...');
    try {
      mp = await automator.connect({ port: 61720 });
      console.log('✅ connect 成功');
    } catch (e2) {
      console.log('connect 也失败:', e2.message);
      process.exit(1);
    }
  }

  console.log('appId:', mp.appId);

  const shots = [
    ['login',    '/pages/login/login'],
    ['pending',  '/pages/pending/pending'],
    ['publish',  '/pages/publish/publish'],
    ['orders',   '/pages/my-orders/my-orders'],
    ['profile',  '/pages/profile/profile'],
  ];

  for (const [name, route] of shots) {
    console.log('📸 打开 ' + name + ' (' + route + ')...');
    try {
      await mp.reLaunch(route);
      await sleep(2500);
      const ssPath = path.join(SS_DIR, name + '.png');
      await mp.screenshot({ path: ssPath });
      console.log('   ✓ ' + ssPath);
    } catch (e) {
      console.log('   ✗ 失败:', e.message);
    }
  }

  await mp.close();
  console.log('\n✅ 全部完成！截图在 tests/e2e/screenshots/');
}

main().catch(e => { console.error('❌', e); process.exit(1); });
