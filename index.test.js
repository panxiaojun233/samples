const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

test('index.html 包含页面标题与四阶段文案', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.match(html, /<title>关灯软件工厂运行状态<\/title>/);
  for (const stage of ['需求进场', '云端接管', '编码测试', '软件出厂']) {
    assert.ok(html.includes(stage), `缺少阶段文案：${stage}`);
  }
});
