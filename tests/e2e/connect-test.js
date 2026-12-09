const automator = require('miniprogram-automator');
const path = require('path');

const PROJECT_PATH = '/Users/chuangyang/project/todo/client';
const CLI_PATH = '/Applications/wechatwebdevtools.app/Contents/MacOS/cli';

async function main() {
  console.log('🚀 启动微信自动化...');
  console.log('项目:', PROJECT_PATH);

  let miniProgram;
  try {
    miniProgram = await automator.launch({
      cliPath: CLI_PATH,
      projectPath: PROJECT_PATH,
      port: 9420,
    });
    console.log('✅ 自动化已连接');
  } catch (e) {
    console.log('❌ launch 失败:', e.message);
    console.log('试试 connect 模式...');
    try {
      miniProgram = await automator.connect({ port: 9420 });
      console.log('✅ connect 已连接');
    } catch (e2) {
      console.log('❌ connect 也失败:', e2.message);
      process.exit(1);
    }
  }

  console.log('\n📋 小程序信息:');
  console.log('  appId:', miniProgram.appId);

  const pages = await miniProgram.pages();
  console.log('  当前页面栈:', pages.map(p => p.route));

  await miniProgram.reLaunch('/pages/login/login');
  await miniProgram.waitFor(1500);

  console.log('\n📸 截图保存到 tests/screenshots/login.png');
  const fs = require('fs');
  const ssDir = path.join(__dirname, 'screenshots');
  if (!fs.existsSync(ssDir)) fs.mkdirSync(ssDir, { recursive: true });
  await miniProgram.screenshot({ path: path.join(ssDir, '01-login.png') });

  await miniProgram.close();
  console.log('\n✅ 完成');
}

main().catch(e => { console.error(e); process.exit(1); });
