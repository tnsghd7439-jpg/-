// 드라이브 링크 점검: 솔루션·교육자료·제안서 탭의 구글 링크(열기·내려받기·폴더)에 보는 사람 계정(authuser)이 빠짐없이 붙는지
// (2026-12-31 실제 발생: 크롬에 구글 계정이 여러 개면 계정 없는 링크가 다른 계정으로 열려 403. 화면에서 드라이브 링크를 만들 때는 반드시 gU() 를 거친다)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const dir = path.resolve(process.argv[2]); const log = []; let bad = 0;
  const ok = (name, cond, more) => { if (!cond) bad++; log.push((cond ? '통과 ' : '실패 ') + name + (more ? ' · ' + more : '')); };
  const b = await chromium.launch();
  for (const who of ['lead', 'a']) {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    p.on('pageerror', (e) => { bad++; log.push('PAGEERR ' + e.message); });
    await p.goto('file://' + dir + '/board_' + who + '.html'); await p.waitForTimeout(900);
    const r = await p.evaluate(async () => {
      const g = [gU('https://drive.google.com/uc?export=download&id=X'), gU('https://docs.google.com/document/d/X/export?format=pdf'), gU('https://drive.google.com/file/d/X/view'), gU('https://example.com/a'), gU(gU('https://drive.google.com/file/d/X/view')), gU('')];
      const tabs = {};
      for (const t of ['solution', 'edu', 'ref']) {
        go(t); await new Promise((r) => setTimeout(r, 700));
        const a = [...document.querySelectorAll('#view a[href*="google.com"]')];
        tabs[t] = { all: a.length, miss: a.filter((x) => !new RegExp('[?&]authuser=' + encodeURIComponent(B.me.email)).test(x.href)).map((x) => x.textContent.trim().slice(0, 20)) };
      }
      return { g, tabs, me: encodeURIComponent(B.me.email) };
    });
    const q = 'authuser=' + r.me;
    ok('[' + who + '] gU: 드라이브·문서 주소에만 계정을 붙이고 두 번 붙이지 않음', r.g[0].endsWith('&' + q) && r.g[1].endsWith('&' + q) && r.g[2].endsWith('?' + q) && r.g[3] === 'https://example.com/a' && r.g[4] === r.g[2] && r.g[5] === '');
    for (const t of Object.keys(r.tabs)) ok('[' + who + '] ' + t + ': 구글 링크 ' + r.tabs[t].all + '개 모두 계정 붙음', r.tabs[t].all > 0 && !r.tabs[t].miss.length, r.tabs[t].miss.join(', '));
    await p.close();
  }
  await b.close();
  console.log(log.join('\n')); process.exit(bad ? 1 : 0);
})();
