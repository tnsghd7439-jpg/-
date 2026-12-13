// 계정 분석 점검: 가짜 분석 결과(dev/out/analyze.json = analyze_test.py 가 만듦) → 목록·계정 화면·바로가기·권한·목표 수익률·시트 읽기·390px 넘침
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const dir = path.resolve(process.argv[2]); const b = await chromium.launch(); const log = []; let bad = 0;
  const ok = (name, cond, more) => { if (!cond) bad++; log.push((cond ? '통과 ' : '실패 ') + name + (more ? ' · ' + more : '')); };
  if (!fs.existsSync(dir + '/analyze.json')) { console.log('실패 가짜 결과 없음(먼저 python3 naver_board/dev/analyze_test.py)'); process.exit(1); }
  const aj = JSON.parse(fs.readFileSync(dir + '/analyze.json', 'utf8'));
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', e => { bad++; log.push('PAGEERR ' + e.message); });
  await p.goto('file://' + dir + '/board_lead.html'); await p.waitForTimeout(900);
  await p.evaluate(() => { closeModal(); go('an'); }); await p.waitForTimeout(500);
  ok('결과가 없을 때 안내', await p.evaluate(() => /분석 결과가 아직 없어요/.test(document.getElementById('view').textContent)));

  const r = await p.evaluate((aj) => {
    const L = 'lead@mymp.co.kr', A = 'a@mymp.co.kr', tok = settings_()['수집토큰'], out = {};
    const post = (b) => JSON.parse(doPost({ postData: { contents: JSON.stringify(b) } }).text);
    const run = (u, a, pl) => { window.__USER = u; return JSON.parse(api(a, pl || {})); };
    window.__USER = L; const lc = JSON.parse(api('alertCode', {})).data.code;
    const before = settings_()['마지막SA수집'];
    out.viaLead = JSON.stringify(post({ code: lc, analysis: aj }));
    out.res = JSON.stringify(post({ token: tok, analysis: aj }));
    out.kept = settings_()['마지막SA수집'] === before;
    const q = JSON.parse(doGet({ parameter: { api: 'saAnalyze', token: tok } }).text);
    out.q = q.ok && q.accounts.map(x => x.cid).sort().join(','); out.qKeys = q.ok && Object.keys(q.accounts[0]).sort().join(','); out.rule = q.ok && q.rule.join('/');
    out.badq = JSON.parse(doGet({ parameter: { api: 'saAnalyze', token: 'x' } }).text).error;
    window.__USER = L; MEMO_ = {}; window.__CALLS = 0; const l = JSON.parse(api('anList', {})).data; out.readsList = window.__CALLS;
    MEMO_ = {}; window.__CALLS = 0; const v = JSON.parse(api('anView', { cid: '3000001' })).data; out.readsView = window.__CALLS;
    out.list = l.list.map(x => x.cid + ':' + x.name + ':' + x.flags.join('/')).join(','); out.via = v.via + '|' + v.adAccountNo + '|' + v.data.days;
    out.member = run(A, 'anList').data.list.length + '|' + (run(A, 'anView', { cid: '3000001' }).error || '') + '|' + (run(A, 'anTargetSave', { cid: '3000001', target: 500 }).error || '');
    out.badT = run(L, 'anTargetSave', { cid: '3000001', target: 10 }).error || '';
    const s1 = run(L, 'anTargetSave', { cid: '3000002', target: 450 }); out.t1 = s1.data + '|' + JSON.parse(doGet({ parameter: { api: 'saAnalyze', token: tok } }).text).accounts.find(x => x.cid === '3000002').target;
    const s0 = run(L, 'anTargetSave', { cid: '3000002', target: 0 }); out.t0 = s0.data + '|' + JSON.parse(doGet({ parameter: { api: 'saAnalyze', token: tok } }).text).accounts.find(x => x.cid === '3000002').target;
    window.__USER = L;
    return out;
  }, aj);
  ok('분석 결과 저장은 수집토큰으로만 · 수집 시각 기록 그대로', /"analysis":1/.test(r.res) && !/"analysis"/.test(r.viaLead) && r.kept, r.res + ' / ' + r.viaLead);
  ok('수집기에 주는 목록 = 팀장 담당 중 광고비 있는 계정(번호·목표만, 이름 없음)', r.q === '3000001,3000002,3000003,3000004,3000005' && r.qKeys === 'cid,target' && r.badq === 'token', r.q + ' / ' + r.qKeys + ' / 기준 ' + r.rule);
  ok('시트 읽기: 목록 ' + r.readsList + '번 · 계정 ' + r.readsView + '번(2번 이하)', r.readsList <= 2 && r.readsView <= 2);
  ok('목록에 결과가 있는 내 계정만', /^3000001:가상_캠핑용품:\d+\/\d+\/\d+\/175000$/.test(r.list), r.list);
  ok('팀원은 남의 계정을 못 봄·목표도 못 바꿈', /^0\|내 담당 계정이 아니거나.*\|내 담당 계정이 아니거나/.test(r.member), r.member);
  ok('목표 수익률 저장·지우기(수집기에 전달)', r.t1 === '450|450' && r.t0 === '0|0' && /50~5000/.test(r.badT), r.t1 + ' / ' + r.t0);

  await p.evaluate(() => { cclear(); go('an'); }); await p.waitForTimeout(600);
  ok('목록 화면: 계정·조치 태그·낭비 추정', await p.evaluate(() => { const t = document.getElementById('view').textContent; return /가상_캠핑용품/.test(t) && /끄기 검토 \d/.test(t) && /175,000원/.test(t) && /10일치/.test(t) && !/undefined|NaN/.test(t); }));
  await p.screenshot({ path: dir + '/an_list.png', fullPage: true });
  await p.evaluate(() => anOpen('3000001')); await p.waitForTimeout(600);
  const v = await p.evaluate(() => { const t = document.getElementById('view').textContent, a = [].map.call(document.querySelectorAll('#view a.btn.sm'), x => x.getAttribute('href'));
    return { t, chips: [].map.call(document.querySelectorAll('#view .chips')[0].children, c => c.textContent + (c.disabled ? '(X)' : '') + (c.classList.contains('on') ? '*' : '')).join(' '),
      camp: a.find(x => /\/sa\/campaigns\/cmp-1\?accessManagerAccountNo=\d+$/.test(x)) || '', grp: a.find(x => /\/sa\/adgroups\/grp-zero\?accessManagerAccountNo=\d+$/.test(x)) || '', top: (document.querySelector('#view h2 a') || { href: '' }).href }; });
  ok('계정 화면: 기간 칩(모인 날만 누를 수 있음, 처음은 7일)', v.chips === '전일 7일* 14일(X) 30일(X)', v.chips);
  ok('계정 화면: 요약·먼저 볼 것·판정', /387,100원|39만/.test(v.t) && /먼저 볼 것/.test(v.t) && /쓰고 구매 0건/.test(v.t) && /키워 볼 곳/.test(v.t) && /목표 수익률/.test(v.t) && !/undefined|NaN/.test(v.t));
  ok('광고센터 바로가기(계정·캠페인·광고그룹, 관리계정 번호 포함)', !!v.camp && !!v.grp && /\/dashboard\?accessManagerAccountNo=\d+$/.test(v.top), v.camp + ' ' + v.top);
  await p.screenshot({ path: dir + '/an_view.png', fullPage: true });
  for (const k of ['group', 'ad', 'media', 'gender', 'age', 'hour', 'dow']) {
    await p.evaluate((k) => { AN.dim = k; anDraw(); }, k); await p.waitForTimeout(80);
    const n = await p.evaluate(() => { const secs = document.querySelectorAll('#view .sec'); return secs[secs.length - 1].querySelectorAll('table.tbl tr').length - 1; });
    ok('나눠서 보기 · ' + k + ' ' + n + '줄', n > 0);
  }
  ok('요일 × 시간 색 표(7 × 24칸)', await p.evaluate(() => document.querySelectorAll('.an-heat td').length) === 168 && await p.evaluate(() => document.querySelectorAll('.an-heat td[style]').length) > 0);
  await p.screenshot({ path: dir + '/an_heat.png', fullPage: true });
  await p.evaluate(() => { AN.per = '1'; AN.dim = 'camp'; anDraw(); }); await p.waitForTimeout(100);
  ok('전일로 바꾸면 숫자가 바뀜', await p.evaluate(() => /55,300원|6만/.test(document.getElementById('view').textContent)));
  await p.fill('#an_tg', '500'); await p.click('button:has-text("저장")'); await p.waitForTimeout(500);
  ok('목표 수익률을 바꾸면 "다음 아침부터" 안내', await p.evaluate(() => /500%로 바꿨어요/.test(document.getElementById('view').textContent) && document.getElementById('an_tg').value === '500'));
  await p.evaluate(() => viewAnTop()); await p.waitForTimeout(400);
  ok('← 계정 목록으로 돌아감', await p.evaluate(() => /내 담당 네이버 검색광고를/.test(document.getElementById('view').textContent)));
  await p.close();

  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  m.on('pageerror', e => { bad++; log.push('PAGEERR(mobile) ' + e.message); });
  await m.goto('file://' + dir + '/board_lead.html'); await m.waitForTimeout(900);
  await m.evaluate((aj) => { closeModal(); doPost({ postData: { contents: JSON.stringify({ token: settings_()['수집토큰'], analysis: aj }) } }); cclear(); go('an'); }, aj); await m.waitForTimeout(600);
  const ov = () => m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('휴대폰 목록 가로 넘침 없음', (await ov()) <= 0, (await ov()) + 'px');
  await m.screenshot({ path: dir + '/an_list_mobile.png', fullPage: true });
  await m.evaluate(() => anOpen('3000001')); await m.waitForTimeout(600);
  ok('휴대폰 계정 화면 가로 넘침 없음', (await ov()) <= 0, (await ov()) + 'px');
  await m.evaluate(() => { AN.dim = 'hour'; anDraw(); }); await m.waitForTimeout(200);
  ok('휴대폰 시간·색 표 가로 넘침 없음(표 안에서만 밀림)', (await ov()) <= 0, (await ov()) + 'px');
  await m.screenshot({ path: dir + '/an_view_mobile.png', fullPage: true });
  await m.close();

  // 팀원 화면: 탭은 보이고, 본인 계정 결과가 없으면 안내
  const a = await b.newPage({ viewport: { width: 1280, height: 900 } });
  a.on('pageerror', e => { bad++; log.push('PAGEERR(member) ' + e.message); });
  await a.goto('file://' + dir + '/board_a.html'); await a.waitForTimeout(900);
  ok('팀원에게도 탭이 보임', await a.evaluate(() => B.tabs.some(t => t.id === 'an')));
  await a.evaluate((aj) => { closeModal(); const u = window.__USER; doPost({ postData: { contents: JSON.stringify({ token: settings_()['수집토큰'], analysis: aj }) } }); window.__USER = u; cclear(); go('an'); }, aj); await a.waitForTimeout(600);
  ok('팀원: 내 계정이 분석 대상이 아니면 안내', await a.evaluate(() => /내 담당 계정의 분석 결과가 없어요/.test(document.getElementById('view').textContent) && !/가상_캠핑용품/.test(document.getElementById('view').textContent)));
  await a.close();

  console.log(log.join('\n'));
  console.log(bad ? '\n실패 ' + bad + '건' : '\n모두 통과');
  await b.close(); process.exit(bad ? 1 : 0);
})();
