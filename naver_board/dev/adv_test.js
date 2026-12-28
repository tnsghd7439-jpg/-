// 애드부스트 한도 알림 점검: ① 알리미의 광고센터 조회(가짜 응답으로 합계·관리계정 번호 바꿔 시도·자동 끄기)
// ② 원보드: 표 붙여넣기(6팀만·계좌 번호 저장 안 함)·권한·알리미에 주는 목록·결과 받기 → 구글챗 글·한 번만 알림·자동 끄기 보고 ③ 화면·390px
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const dir = path.resolve(process.argv[2]); const log = []; let bad = 0;
  const ok = (name, cond, more) => { if (!cond) bad++; log.push((cond ? '통과 ' : '실패 ') + name + (more ? ' · ' + more : '')); };

  // ① 알리미 조회 함수(광고센터 탭 안에서 도는 부분)를 가짜 응답으로
  const { advInPage } = require('../alerter/advoost.js');
  const calls = [];
  const camp = (id, type, status, won, sub) => ({ campaign: { campaignId: id, adPlatform: 'DA', type, status, subType: sub }, metrics: { grossCostMicros: won * 1e6 } });
  const DATA = {
    '100': [camp('1', 'GFA_PMAX', 'ENABLED', 40000), camp('2', 'GFA_PMAX', 'ENABLED', 25000.4, 'OFFSITE_CAMPAIGN'), camp('3', 'GFA_CATALOG', 'ENABLED', 900000), camp('4', 'GFA_PMAX', 'PAUSED', 1000)],
    '200': [camp('5', 'GFA_PMAX', 'ENABLED', 10000)],
    '300': [camp('6', 'GFA_CONVERSION', 'ENABLED', 99999)],
  };
  global.document = { cookie: 'a=1; XSRF-TOKEN=tok%3D1' };
  global.fetch = async (url, o) => {
    const m = url.match(/adAccounts\/(\d+)\/campaigns\/(search|update)$/), body = JSON.parse(o.body), via = o.headers.accessmanageraccountno || '';
    calls.push({ no: m[1], kind: m[2], via, body, xsrf: o.headers['x-xsrf-token'] });
    const res = (status, json) => ({ ok: status === 200, status, headers: { get: () => (json ? 'application/json' : 'text/html') }, json: async () => json });
    if (m[1] === '400') return res(403);
    if (m[1] === '200' && via !== '222') return res(403);            // 둘째 관리계정 번호로만 열리는 계정
    if (m[2] === 'update') return m[1] === '100' && body.resources[0].campaignId === '2' ? res(500) : res(200, { results: [{ campaignId: body.resources[0].campaignId }] });
    return res(200, { results: DATA[m[1]] || [], hasNext: false });
  };
  const T = [{ id: 'a', no: '100', from: '2026-12-01', vias: ['111'] }, { id: 'b', no: '200', from: '2026-12-05', vias: ['111', '222'] }, { id: 'c', no: '300', from: '2026-12-01', vias: [] }, { id: 'd', no: '400', from: '2026-12-01', vias: ['111'] }];
  const realSet = global.setTimeout; global.setTimeout = (f) => realSet(f, 0);
  let r1 = await advInPage(T, '2026-12-16', 60000, false);
  const by = (r) => Object.fromEntries(r.rows.map((x) => [x.id, x]));
  let g = by(r1);
  ok('조회만: ADVoost 쇼핑(GFA_PMAX)만 합산, 부스트 업 포함·다른 캠페인 제외', g.a.ok && g.a.cost === 66000 && g.a.camps === 3 && g.a.enabled === 2, JSON.stringify(g.a));
  ok('관리계정 번호를 바꿔 가며 시도', g.b.ok && g.b.via === '222' && g.b.cost === 10000, JSON.stringify(g.b));
  ok('ADVoost 캠페인이 없으면 0원 · 막힌 계정은 실패로 표시', g.c.ok && g.c.cost === 0 && g.c.camps === 0 && !g.d.ok && /403/.test(g.d.err), g.c.cost + ' / ' + g.d.err);
  ok('자동 끄기 끔: 바꾸는 요청을 보내지 않음', calls.filter((c) => c.kind === 'update').length === 0 && calls.every((c) => c.xsrf === 'tok=1'));
  ok('조회 기간 = 받은 첫날 ~ 오늘', calls[0].body.startDate === '2026-12-01' && calls[0].body.endDate === '2026-12-16' && calls[0].body.pageSize === 200);
  calls.length = 0;
  r1 = await advInPage(T, '2026-12-16', 60000, true); g = by(r1);
  const ups = calls.filter((c) => c.kind === 'update');
  ok('자동 끄기 켬: 한도 넘은 계정의 켜진 ADVoost 캠페인만 PAUSED(다시 켜지 않음), 실패는 따로 보고',
    ups.length === 2 && ups.every((c) => c.no === '100' && c.body.resources[0].status === 'PAUSED' && c.body.updateMask === 'status' && c.via === '111') && g.a.paused.join() === '1' && /500/.test(g.a.offErr) && !(g.b.paused || []).length,
    ups.map((c) => c.no + ':' + c.body.resources[0].campaignId).join(',') + ' / ' + JSON.stringify(g.a.paused) + ' ' + g.a.offErr);
  global.setTimeout = realSet;

  // ② 원보드 서버
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => { bad++; log.push('PAGEERR ' + e.message); });
  p.on('dialog', (d) => d.accept());
  await p.goto('file://' + dir + '/board_lead.html'); await p.waitForTimeout(900);
  // 프로모션 종료(2026-12-28): 기본은 꺼짐 — 탭 없음·알리미 확인 안 함·액션 거절. 그 뒤 스위치를 켜고 아래 점검을 그대로 돌린다(다시 켤 때 그대로 쓰이는지)
  const off = await p.evaluate(() => { window.__USER = 'lead@mymp.co.kr'; const d = JSON.parse(api('bootstrap', {})).data, v = JSON.parse(api('advView', {}));
    return { sw: OFF.promo, tab: d.tabs.some((t) => t.id === 'promo'), err: v.error || '' }; });
  ok('프로모션 종료: 탭 없음 · 액션 거절', off.sw === true && !off.tab && /꺼져/.test(off.err), JSON.stringify(off));
  await p.evaluate(() => { OFF.promo = false; });
  const r = await p.evaluate(() => {
    const L = 'lead@mymp.co.kr', A = 'a@mymp.co.kr', out = {};
    const run = (u, a, pl) => { window.__USER = u; MEMO_ = {}; return JSON.parse(api(a, pl || {})); };
    const post = (b) => JSON.parse(doPost({ postData: { contents: JSON.stringify(b) } }).text);
    const get = (q) => JSON.parse(doGet({ parameter: q }).text);
    window.__USER = L; const code = JSON.parse(api('alertCode', {})).data.code; const tok = settings_()['수집토큰'];
    update_('설정', '키', '깃허브토큰', { '값': 'github_pat_test' }); MEMO_ = {};
    const day = (n) => { const t = new Date(today_() + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
    const table = ['FALSE\t팀\t마케터\t광고주명\t광고계정ID\t은행명\t가상 계좌번호\t가상계좌 더블체크', '예시>\tmp팀\t홍길동\t엠피\t1234\t국민\t123123123\tFALSE',
      '1\t9팀\t남의팀\t다른팀업체\t2434897\t국민은행\t69699074001897\tFALSE', '2\t6팀\t팀원A\t가짜업체하나\t900001\t국민은행\t00809011006557', '\tFALSE\tFALSE\t0\t60000',
      '3\t6팀\t팀장\t가짜업체둘\t3000002\t농협\t79018883352530\tTRUE', '4\t 6팀 \t팀원A\t가짜업체셋\t5550001\t신한\t56208394375958\tTRUE', '5\t6팀\t팀원A\t번호없음\t\t\t\tFALSE'].join('\n');
    out.member = run(A, 'advView').error || ''; out.memberSave = run(A, 'advImportSave', { text: table, team: '6팀' }).error || '';
    out.empty = run(L, 'advImportSave', { text: 'abc', team: '6팀' }).error || '';
    window.__USER = L; MEMO_ = {}; window.__CALLS = 0;
    out.imp = run(L, 'advImportSave', { text: table, team: '6팀' }).data;
    out.oneRow = JSON.stringify(run(L, 'advImportSave', { text: '6팀\t팀원A\t한줄업체\t7770001\t기업은행\t48100368397920\tTRUE\n9\t6팀\t팀원A\t번호있는줄\t7770002\t국민\t111', team: '6팀' }).data);
    run(L, 'advRowDelete', { ids: '7770001,7770002' });
    const raw = blobRead_('advcfg'); out.noBank = !/00809011006557|79018883352530|국민|농협/.test(raw); out.onFlag = PropertiesService.getScriptProperties().getProperty('ADV_ON');
    window.__CALLS = 0; const v = run(L, 'advView').data; out.reads = window.__CALLS;
    out.view = v.list.map((x) => x.id + ':' + x.no + ':' + x.owner + ':' + (x.known ? 1 : 0)).join(' ');
    out.rule = v.rule.warn + '/' + v.rule.limit + '/' + v.rule.autoOff;
    out.badCode = get({ api: 'advList', code: 'x' }).error || '';
    const l = get({ api: 'advList', code: code }); out.list = l.targets.map((t) => t.id + '>' + t.no + '@' + t.from + '[' + t.vias.join('/') + ']').join(' ');
    out.listKeys = Object.keys(l.targets[0]).sort().join(','); out.listNoName = !/가짜업체/.test(JSON.stringify(l)); out.adv = get({ api: 'alerts', code: code }).adv;
    window.__FETCH.length = 0;
    const send = (results) => post({ code: code, adv: { v: '1.6.0', results: results } });
    out.tokenOnly = post({ token: tok, adv: { results: [{ id: '900001', ok: true, cost: 70000, enabled: 1 }] } }).adv === undefined;
    const kicks = () => window.__FETCH.filter((f) => /board-chat\.yml\/dispatches$/.test(f.url)).length;
    const a1 = send([{ id: '900001', ok: true, cost: 30000, camps: 2, enabled: 2 }, { id: '3000002', ok: true, cost: 100, camps: 1, enabled: 1 }, { id: '5550001', ok: false, err: '조회 403' }, { id: '999', ok: true, cost: 999999, enabled: 1 }]).adv;
    out.a1 = a1.seen + '|' + a1.alerts + '|' + kicks();
    const a2 = send([{ id: '900001', ok: true, cost: 46000, camps: 2, enabled: 2 }]).adv; out.a2 = a2.alerts + '|' + kicks() + '|' + a2.lines[0];
    const a3 = send([{ id: '900001', ok: true, cost: 47000, camps: 2, enabled: 2 }]).adv; out.a3 = a3.alerts;
    const a4 = send([{ id: '900001', ok: true, cost: 61000, camps: 2, enabled: 2 }]).adv; out.a4 = a4.alerts + '|' + a4.lines[0];
    const a5 = send([{ id: '900001', ok: true, cost: 62000, camps: 2, enabled: 2 }]).adv; out.a5 = a5.alerts;
    const a6 = send([{ id: '3000002', ok: true, cost: 65000, camps: 1, enabled: 0 }]).adv; out.a6 = a6.alerts;   // 이미 꺼져 있으면 알리지 않음
    out.badTok = get({ api: 'advMsg', token: 'x' }).error; const m = get({ api: 'advMsg', token: tok });
    out.msgs = m.texts.length; out.msg = m.texts.join('\n---\n'); out.msgs2 = get({ api: 'advMsg', token: tok }).texts.length;
    update_('설정', '키', '애드부스트_자동끄기', { '값': '켬' }); MEMO_ = {};
    out.autoOn = get({ api: 'advList', code: code }).autoOff;
    const a7 = send([{ id: '900001', ok: true, cost: 63000, camps: 2, enabled: 2, paused: ['11', '12'] }]).adv; out.a7 = a7.alerts + '|' + a7.lines[0];
    const v2 = run(L, 'advView').data, x = v2.list.find((t) => t.id === '900001'), e = v2.list.find((t) => t.id === '5550001');
    out.state = x.cost + '|' + x.enabled + '|' + (x.offAt ? 1 : 0) + '|' + e.err + '|' + (e.cost === null) + '|' + v2.last.seen + '/' + v2.last.asked;
    update_('설정', '키', '애드부스트_자동끄기', { '값': '끔' }); MEMO_ = {};
    out.month = l.targets.every((t) => t.from === today_().slice(0, 8) + '01') && v2.from === today_().slice(0, 8) + '01' && ACTIONS.advRowSave === undefined;
    { const st = JSON.parse(blobRead_('advst')); st['900001'].from = '2000-01-01'; blobWrite_('advst', JSON.stringify(st)); MEMO_ = {}; }   // 지난달에 한도를 넘었던 것으로
    out.reset = run(L, 'advView').data.list.find((t) => t.id === '900001').cost === null;
    out.ntMember = run(A, 'advNoticeSave', {}).error || '';
    send([{ id: '900001', ok: true, cost: 61000, camps: 2, enabled: 2 }, { id: '3000002', ok: true, cost: 0, camps: 0, enabled: 0 }]); get({ api: 'advMsg', token: tok });
    { const k0 = kicks(), n = run(L, 'advNoticeSave', {}).data, t = get({ api: 'advMsg', token: tok }).texts; out.nt = n.owners + '|' + (kicks() - k0) + '|' + t.join(' ## ').replace(/\n/g, ' / '); }
    { const a0 = advAuto_({}), a1 = advAuto_({ '애드부스트_자동공지': '9:30, 14:00,abc', '애드부스트_공지종료': '' }), a2 = advAuto_({ '애드부스트_자동공지': '' });
      let stale = ''; const stt = JSON.parse(blobRead_('advst')); const keep = stt._.at; stt._.at = '2000-01-01 10:00:00'; blobWrite_('advst', JSON.stringify(stt)); MEMO_ = {};
      try { advNotice_(settings_(), true); } catch (e) { stale = e.message; }
      stt._.at = keep; blobWrite_('advst', JSON.stringify(stt)); MEMO_ = {};
      const k0 = kicks(); const n = advNotice_(settings_(), true); get({ api: 'advMsg', token: tok });
      out.auto = a0.at.join('/') + '~' + a0.until + '|' + a1.at.join('/') + '~' + a1.until + '|' + a2.at.length + '|' + stale + '|' + n.owners + '|' + (kicks() - k0) + '|' + JSON.stringify(run(L, 'advView').data.auto.at); }
    out.del = run(L, 'advRowDelete', { ids: '5550001' }).data.total;
    const a8 = send([{ id: '900001', ok: true, cost: 61000, camps: 2, enabled: 2 }, { id: '3000002', ok: true, cost: 50000, camps: 1, enabled: 1 }]).adv; out.a8 = a8.alerts;
    return out;
  });
  ok('현황 보내기: 팀장만 · 담당자별 글 · 0원은 「현재 소진액은 0원입니다.」', /팀장만/.test(r.ntMember) && /^2\|1\|/.test(r.nt) && /팀원A \(2개\).*가짜업체하나 — 🔴 61,000원.*가짜업체셋 — 읽지 못함 ## .*팀장 \(1개\).*가짜업체둘 — 현재 소진액은 0원입니다\./.test(r.nt), r.nt);
  ok('자동 공지: 기본 10:00·16:00 12-31까지 · 설정으로 바꿈·끔 · 오늘 읽은 금액이 없으면 안 보냄 · 있으면 담당자별 발송', /^10:00\/16:00~2026-12-31\|09:30\/14:00~\|0\|오늘 읽어 온 금액이 없음\|2\|1\|\["10:00","16:00"\]$/.test(r.auto), r.auto);
  ok('머리줄 없이 한 줄만 붙여넣어도 들어감(앞 번호 칸 있든 없든)', /"added":2/.test(r.oneRow), r.oneRow);
  ok('팀장만(팀원 차단)', /팀장만/.test(r.member) && /팀장만/.test(r.memberSave));
  ok('빈 표 안내', /찾지 못했/.test(r.empty), r.empty);
  ok('표 붙여넣기: 6팀 줄만, 번호 없는 줄·다른 팀·예시 제외', r.imp && r.imp.added === 3 && r.imp.total === 3, JSON.stringify(r.imp));
  ok('계좌 번호·은행은 저장하지 않음 · 대상 있음 표시', r.noBank && r.onFlag === '3');
  ok('목록 보기 시트 읽기 2번 이하(설정·팀원)', r.reads <= 2, String(r.reads));
  ok('번호 맞추기: 광고계정 번호 그대로 / 검색광고 번호 → 광고계정 번호 / 모르는 번호는 그대로', r.view === '900001:900001:팀원A:1 3000002:900002:팀장:1 5550001:5550001:팀원A:0', r.view);
  ok('기준 기본값 45,000 / 60,000 · 자동 끄기 끔', r.rule === '45000/60000/false', r.rule);
  ok('알리미에 주는 목록: 팀장 코드로만, 번호·기간 첫날·관리계정 후보만(이름 없음)', /코드/.test(r.badCode) && r.listKeys === 'from,id,no,vias' && r.listNoName && r.adv === true, r.list);
  ok('수집토큰으로는 결과를 못 넣음(팀장 알리미만)', r.tokenOnly);
  ok('한도 아래: 알림 없음 · 목록에 없는 번호 무시', r.a1 === '2|0|0', r.a1);
  ok('45,000원 넘으면 곧 도달 알림 1번 + 구글챗 발송 작업 부름', /^1\|1\|🟡 가짜업체하나 \(팀원A\) — 46,000원/.test(r.a2) && r.a3 === 0, r.a2);
  ok('60,000원 넘으면 지금 꺼 주세요 알림, 바로 다음 확인에는 되풀이 안 함', /^1\|🔴 가짜업체하나/.test(r.a4) && r.a5 === 0 && r.a6 === 0, r.a4);
  ok('구글챗 글: 수집토큰으로만 가져가고 한 번 가져가면 비움, 광고센터 바로가기 포함', r.badTok === 'token' && r.msgs === 2 && r.msgs2 === 0 && /ads\.naver\.com\/manage\/ad-accounts\/900001\/all-campaigns/.test(r.msg), r.msg.replace(/\n/g, ' ⏎ '));
  ok('자동 끄기 켬: 알리미에 전달 · 끈 결과를 알림', r.autoOn === true && /^1\|⛔ 가짜업체하나 .*2개를 자동으로 껐습니다/.test(r.a7), r.a7);
  ok('상태 저장: 금액·켜진 캠페인·자동으로 끈 시각·읽지 못한 계정', r.state === '63000|0|1|조회 403|true|1/1', r.state);
  ok('기간 = 이번 달 1일부터(충전일 없음) · 달이 바뀌면 예전 금액을 보여 주지 않고 알림도 처음부터 · 빼기', r.month && r.reset && r.del === 2 && r.a8 === 1, r.month + ' ' + r.reset + ' ' + r.a8);

  // ③ 화면
  await p.evaluate(() => { window.__USER = 'lead@mymp.co.kr'; go('promo'); }); await p.waitForTimeout(900);
  const ui = await p.evaluate(() => { const t = document.getElementById('adv_tbl'); return { rows: t ? t.querySelectorAll('tr').length - 1 : 0, first: t ? t.querySelectorAll('tr')[1].textContent : '', tags: document.getElementById('adv_box').textContent, href: t ? t.querySelector('a').href : '' }; });
  ok('화면: 급한 순서(한도 도달 → 곧 도달), 금액·상태 표시', ui.rows === 2 && /가짜업체하나/.test(ui.first) && /61,000원/.test(ui.first) && /한도 도달 · 켜져 있음/.test(ui.first) && /지금 꺼야 함 1/.test(ui.tags) && /곧 도달 1/.test(ui.tags) && /자동 끄기 끔/.test(ui.tags), ui.first.slice(0, 80));
  ok('광고주 이름 → 광고센터 전체 캠페인', /ads\.naver\.com\/manage\/ad-accounts\/900001\/all-campaigns/.test(ui.href), ui.href);
  await p.screenshot({ path: dir + '/adv.png', fullPage: true });
  await p.evaluate(() => advDel('3000002')); await p.waitForTimeout(500);
  ok('빼기 → 목록에서 사라짐', await p.evaluate(() => document.querySelectorAll('#adv_tbl tr').length - 1 === 1));
  const m = await b.newPage({ viewport: { width: 390, height: 800 } });
  await m.goto('file://' + dir + '/board_lead.html'); await m.waitForTimeout(700);
  await m.evaluate(() => { OFF.promo = false; window.__USER = 'lead@mymp.co.kr'; go('promo'); }); await m.waitForTimeout(900);
  const over = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('휴대폰 가로 넘침 없음', over <= 1, over + 'px');
  await m.screenshot({ path: dir + '/adv_mobile.png', fullPage: true });
  await b.close();
  console.log(log.join('\n')); console.log(bad ? '실패 ' + bad + '건' : '모두 통과'); process.exit(bad ? 1 : 0);
})();
