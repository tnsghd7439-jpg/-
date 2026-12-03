// 휴면 계정 엑셀(팀장 전용): 연락처 보관·권한·내려받기
const { chromium } = require('playwright');
(async () => {
  const dir = process.argv[2];
  const b = await chromium.launch(); const p = await b.newPage({ acceptDownloads: true });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + require('path').resolve(dir) + '/board_lead.html'); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const out = {}; window.__USER = 'lead@mymp.co.kr'; MEMO_ = {};
    update_('설정', '키', '수집토큰', { '값': 'TOK' }); MEMO_ = {};
    const sa = { baseDate: '2026-12-02', accounts: [
      { name: 'live:naver', adAccountNo: 1, owners: ['팀원A'], yesterday: 100, avg7: 100 },
      { name: 'sleep1:naver', adAccountNo: 111111, accessManagerAccountNo: 9, customerId: 7, owners: ['팀원A'], bizmoney: 5000 },
      { name: 'sleep2:naver', adAccountNo: 222222, owners: ['팀장'], bizmoney: 0 }] };
    const post = (body) => JSON.parse(doPost({ postData: { contents: JSON.stringify(body) } }).text);
    out['저장'] = post({ token: 'TOK', sa: { data: sa }, contacts: { at: '2026-12-01', months: 36, dormant: 2, rows: { 111111: { '광고주명': '가나상사', '마지막매출월': '2026-03', '월매출': 120000, '업체담당자': '홍길동', '일반전화': '02-000-0000', '휴대전화': '', '이메일': 'a@b.c', '홈페이지': 'example.com' } } } }).contacts;
    out['잘못된 토큰'] = post({ token: 'X', contacts: { rows: {} } }).ok;
    MEMO_ = {}; const d = JSON.parse(api('dormantExport', {})).data;
    out['휴면'] = d.rows.length + '/' + d.total; out['연락처 붙음'] = d.rows.filter(x => x.tel).map(x => x.name + '|' + x.lastMonth + '|' + x.link.split('ad-accounts/')[1]).join();
    out['시트에 없음'] = !Object.keys(SCHEMA).some(n => { try { return JSON.stringify(rows_(n)).indexOf('02-000-0000') >= 0; } catch (e) { return false; } });
    window.__USER = 'a@mymp.co.kr'; MEMO_ = {}; out['팀원 권한'] = JSON.parse(api('dormantExport', {})).error; window.__USER = 'lead@mymp.co.kr'; MEMO_ = {};
    return out;
  });
  Object.keys(r).forEach(k => console.log(k + ': ' + JSON.stringify(r[k])));
  await p.evaluate(() => { cclear(); go('admin'); }); await p.waitForTimeout(1500);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(e => e.textContent === '휴면 계정 엑셀'); x && x.click(); return !!x; })]);
  console.log('엑셀: ' + (dl ? dl.suggestedFilename() : '안 받아짐'));
  console.log('이 PC 저장분에 연락처: ' + (await p.evaluate(() => Object.keys(localStorage).some(k => (localStorage[k] || '').indexOf('02-000-0000') >= 0))));
  await b.close();
})();
