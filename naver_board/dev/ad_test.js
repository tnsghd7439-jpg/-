// 광고 관리 점검: 가짜 변경이력 파일 → 보고문, 메모 저장·삭제, 권한(팀장만), 광고센터 바로가기, 시트 읽기 횟수, 390px 가로 넘침
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const dir = path.resolve(process.argv[2]); const b = await chromium.launch(); const log = []; let bad = 0;
  const ok = (name, cond, more) => { if (!cond) bad++; log.push((cond ? '통과 ' : '실패 ') + name + (more ? ' · ' + more : '')); };
  const day = (n) => { const d = new Date(Date.now() + 9 * 3600e3 + n * 864e5); return d.toISOString().slice(0, 10); };
  const T = day(0);
  // 광고센터 변경이력 다운로드 모양(report.py 가 읽는 칸 이름). 위에 안내 줄 2개, 변경 내용은 여러 줄.
  const rows = [['네이버 검색광고 변경이력'], ['조회기간', T + ' ~ ' + T], [],
    ['변경일자', '변경 유형', '변경자', '캠페인', '광고그룹', '변경 내용']];
  const D = (id, b, a) => id + '\n변경 전\n· ' + b + '\n변경 후\n· ' + a;
  for (let i = 1; i <= 3; i++) rows.push([T + ' 10:0' + i, '키워드 수정', 'tester', '쇼핑검색_주력상품', '그룹A', D('nkw-a001-01-00000' + i, '입찰가: ' + (500 + i * 100), '입찰가: ' + (400 + i * 80))]);
  rows.push([T + ' 10:10', '키워드 수정', 'tester', '파워링크_브랜드', '브랜드', D('nkw-a001-02-000001', '입찰가: 300', '입찰가: 360')]);
  rows.push([T + ' 10:12', '캠페인 수정', 'tester', '파워링크_브랜드', '', D('cmp-a001-02', '하루예산: 50,000', '하루예산: 70,000')]);
  rows.push([T + ' 10:20', '소재 수정', 'tester', '파워링크_일반키워드', '일반', D('nad-a001-03-000001', '상태: ON', '상태: OFF')]);
  rows.push([T.replace(/-/g, '.') + '. 10:30', '키워드 변경', 'tester', '쇼핑검색_신상품', '신상', '캠핑의자\n변경 전\n입찰가: 200\n변경 후\n입찰가: 260']);
  rows.push([T + ' 10:40', '키워드 등록', 'tester', '파워링크_브랜드', '브랜드', 'nkw-a001-02-000009 등록']);
  rows.push([T + ' 08:58', '계정 비즈머니 중단', 'SYSTEM', '', '', '가상_캠핑용품\n설정 값']);   // 자동 기록은 빠져야 함
  rows.push([day(-3) + ' 09:00', '키워드 수정', 'tester', '파워링크_브랜드', '브랜드', D('nkw-a001-02-000002', '입찰가: 300', '입찰가: 250')]);
  const csv = '﻿' + rows.map(r => r.map(c => /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(',')).join('\r\n');

  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', e => { bad++; log.push('PAGEERR ' + e.message); });
  await p.goto('file://' + dir + '/board_lead.html'); await p.waitForTimeout(900);
  await p.evaluate(() => { closeModal(); go('ad'); }); await p.waitForTimeout(600);

  const r = await p.evaluate(({ csv, rows }) => {
    const L = 'lead@mymp.co.kr', A = 'a@mymp.co.kr', out = {};
    const run = (u, a, pl) => { window.__USER = u; return JSON.parse(api(a, pl || {})); };
    window.__USER = L; window.__CALLS = 0; api('adList', {}); out.reads = window.__CALLS;
    const d = run(L, 'adList').data;
    out.accounts = d.accounts.map(a => a.name).join(',');
    out.order = [...document.querySelectorAll('.ad-card .ad-name')].map(e => e.textContent.trim().replace(/\s+/g, ' ')).join(' | ');
    out.links = [...document.querySelectorAll('.ad-card .ad-name a')].map(e => e.getAttribute('href'));
    out.campLink = (document.querySelector('.ad-look a') || { getAttribute() { return ''; } }).getAttribute('href');
    out.memberTab = (() => { window.__USER = A; const t = JSON.parse(api('bootstrap', {})).data.tabs.some(t => t.id === 'ad'); return t; })();
    out.memberList = run(A, 'adList').error; out.memberSave = run(A, 'adMemoSave', { cid: '3000007', kind: '통화', text: 'x' }).error;
    const id = run(L, 'adMemoSave', { cid: '3000002', name: '가상_꽃집', kind: '통화', text: '=충전 요청드림' }).data;
    out.memoSaved = run(L, 'adList').data.memos.filter(m => m.id === id).map(m => m.kind + ':' + m.text).join('');
    out.badKind = run(L, 'adMemoSave', { cid: '3000002', kind: '아무거나', text: 'x' }).error;
    out.empty = run(L, 'adMemoSave', { cid: '3000002', kind: '통화', text: ' ' }).error;
    out.memberDelete = run(A, 'adMemoDelete', { id }).error;
    out.deleted = run(L, 'adMemoDelete', { id }).data + '줄, 남은 것 ' + run(L, 'adList').data.memos.filter(m => m.id === id).length;
    run(L, 'adMemoSave', { cid: '3000001', kind: '기준효율', text: 450 }); run(L, 'adMemoSave', { cid: '3000001', kind: '기준효율', text: 400 });
    out.target = JSON.stringify(run(L, 'adList').data.targets) + ' 줄수 ' + rows_('광고메모').filter(x => x['분류'] === '기준효율').length;
    window.__USER = L;
    // 변경이력 읽기: csv(직접 읽기) + xlsx(SheetJS, 불러와졌을 때만)
    const ch = chRead(new TextEncoder().encode(csv).buffer, '변경이력.csv');
    out.parsed = ch.map(c => c.campaign + ':' + c.target + ':' + c.action + (c.delta ? '(' + c.delta.join('→') + ')' : '')).join(' / ');
    if (window.XLSX) {
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), '변경이력');
      const x = chRead(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), '변경이력.xlsx');
      out.xlsx = JSON.stringify(x) === JSON.stringify(ch) ? '같음' : '다름: ' + x.length + '건';
    } else out.xlsx = '건너뜀(엑셀 도구를 못 받아옴 — 네트워크)';
    try { chRead(new TextEncoder().encode('이름,값\n1,2').buffer, 'x.csv'); out.wrongFile = '오류 없음'; } catch (e) { out.wrongFile = e.message.slice(0, 22); }
    // 보고문
    const a = d.accounts.find(x => x.customerId === '3000001'), ms = d.memos.filter(m => m.cid === '3000001');
    const base = { seed: 0, target: 400, changes: ch, reasons: {}, memos: ms, today: B.today, base: d.baseDate, now: new Date(B.today + 'T10:00:00'), me: '팀장' };
    const mk = (o) => adReportText(a, Object.assign({}, base, o));
    const day = mk({ type: 'day' }), day2 = mk({ type: 'day', seed: 1 }), typed = mk({ type: 'day', reasons: { [day.ask[0] ? day.ask[0].key : 'x']: '신상품 노출 확보' } });
    out.dayText = day.text; out.dayAsk = day.ask.map(g => g.campaign + ' ' + g.what).join(' / ');
    out.dayUsed = day.used + '건(' + day.day + ')'; out.varies = day.text !== day2.text; out.typedIn = typed.text.indexOf('신상품 노출 확보로') >= 0 && typed.ask.length === day.ask.length - 1;
    out.basis = day.groups.map(g => g.action + '=' + g.basis).join(', ');
    out.noFile = mk({ type: 'day', changes: null }).text;
    out.week = mk({ type: 'week', fmt: 'kakao' }).text; out.weekMail = mk({ type: 'week', fmt: 'mail' }).text;
    out.month = mk({ type: 'month', month: 'this', fmt: 'kakao' }).text; out.monthLast = mk({ type: 'month', month: 'last', fmt: 'mail' }).text;
    const old = d.accounts.find(x => x.customerId === '3000004');   // 새 합계 항목이 없는 예전 수집분
    const ow = adReportText(old, Object.assign({}, base, { type: 'week', changes: null, memos: [] })), om = adReportText(old, Object.assign({}, base, { type: 'month', month: 'this', changes: null, memos: [] }));
    out.oldData = (ow.text.match(/- 광고비 : .*/) || [''])[0] + ' / ' + (om.text.match(/- 효율 : .*/) || [''])[0] + ' / 안내 ' + (ow.note.length + om.note.length) + '개';
    // 변경이력을 모르면 "조정 없음"이라고 말하지 않음(미수정 12일로 보이는 계정이라도). 알리미가 읽어 왔고 비어 있을 때만 말함
    const quiet = { type: 'week', changes: null, memos: [] };
    out.noClaim = adReportText(old, Object.assign({}, base, quiet)).text; out.claim = adReportText(old, Object.assign({}, base, quiet, { changes: [], auto: true })).text;
    // 맺음말은 줄마다 붙이지 않고 맨 끝에 한 번만 / 종류 모르는 변경은 같은 말이 겹치지 않게
    const only = adReportText(a, Object.assign({}, base, { type: 'day', memos: [], changes: ch.filter(c => c.action === '입찰가 하향' && c.date === B.today) }));
    out.onceText = only.text; out.followCount = (day.text.match(/지켜보|체크하겠|체크해보/g) || []).length;
    const odd = adReportText(a, Object.assign({}, base, { type: 'day', memos: [], changes: [
      { date: B.today, campaign: '쇼핑검색_주력상품', adgroup: '', id: '', target: '설정', action: '기타', delta: null, kind: '설정 변경' },
      { date: B.today, campaign: '쇼핑검색_주력상품', adgroup: '', id: 'nkw-1', target: '키워드', action: '기타', delta: null, kind: '키워드 변경' },
      { date: B.today, campaign: '쇼핑검색_주력상품', adgroup: '', id: 'nkw-2', target: '키워드', action: '기타', delta: null, kind: '키워드 수정' }] }));
    out.oddText = odd.text;
    out.all = [day.text, day2.text, out.noFile, out.week, out.weekMail, out.month, out.monthLast, ow.text, om.text].join('\n');
    return out;
  }, { csv, rows });

  ok('시트 읽기 2번 이하', r.reads <= 2, r.reads + '번');
  ok('내 담당만(팀원A 계정 제외)', r.accounts.indexOf('팀원A') < 0 && r.accounts.split(',').length === 6, r.accounts);
  ok('급한 순서(비즈머니 → 급감 → 예산 → 미수정 → 나머지)', /^가상_꽃집.*\| 가상_반려용품.*\| 가상_캠핑용품.*\| 가상_커피원두.*\| 가상_가구/.test(r.order), r.order);
  ok('계정 바로가기 주소', r.links[0] === 'https://ads.naver.com/manage/ad-accounts/900002/dashboard?accessManagerAccountNo=77001' && r.links[1] === 'https://ads.naver.com/manage/ad-accounts/900003/dashboard', r.links.slice(0, 2).join(' , '));
  ok('캠페인 바로가기 주소', r.campLink === 'https://ads.naver.com/manage/ad-accounts/900001/sa/campaigns/cmp-a001-02?accessManagerAccountNo=77001', r.campLink);
  ok('팀원에게 메뉴 안 보임', r.memberTab === false);
  ok('팀원 요청 막힘', /팀장만/.test(r.memberList) && /팀장만/.test(r.memberSave) && /팀장만/.test(r.memberDelete), r.memberList);
  ok('메모 저장(수식 실행 방지)', r.memoSaved === '통화:=충전 요청드림', r.memoSaved);
  ok('잘못된 분류·빈 메모 거절', !!r.badKind && !!r.empty, r.badKind + ' / ' + r.empty);
  ok('메모 삭제', r.deleted === '1줄, 남은 것 0', r.deleted);
  ok('기준 효율은 계정당 한 줄', r.target === '{"3000001":400} 줄수 1', r.target);
  ok('변경이력 읽기(9줄)', r.parsed.split(' / ').length === 9 && /입찰가 하향\(600→480\)/.test(r.parsed) && /캠페인:예산 상향\(50000→70000\)/.test(r.parsed) && /소재:OFF/.test(r.parsed) && /키워드:등록/.test(r.parsed), r.parsed);
  ok('엑셀로 읽어도 같은 결과', r.xlsx === '같음' || /^건너뜀/.test(r.xlsx), r.xlsx);
  ok('다른 파일은 안내', /변경이력 칸/.test(r.wrongFile), r.wrongFile);
  ok('당일: 오늘 변경만 사용', r.dayUsed === '8건(' + T + ')', r.dayUsed);
  ok('당일: 원인 → 조치 → 다음 계획', /쇼핑검색_주력상품\n- 캠페인 기준 최근 7일 .*310%.*키워드 3개 입찰가 평균 \d+% 하향 조정하였습니다\.\n/.test(r.dayText) && /일예산이 최근 7일 중 4일 일찍 소진되어 노출 확보를 위해 캠페인 예산 상향 조정하였습니다/.test(r.dayText));
  ok('당일: 메모가 이유로 들어감', /시즌 종료 대비로 소재 OFF 처리하였습니다/.test(r.dayText) && /주말 데이터 좀더 지켜보고/.test(r.dayText));
  ok('숫자로 모르는 입찰가 조정은 팀장 기본 이유', /쇼핑검색_신상품\n- 효율이 올라(가|온) .*매출 상승 테스트.* 키워드 입찰가 30% 상향 조정하였습니다/.test(r.dayText) && /상향=기본 문구/.test(r.basis), r.basis);
  ok('입찰가가 아닌 조정은 지어내지 않고 물음', /키워드 등록/.test(r.dayAsk) && !/신상품/.test(r.dayAsk), r.dayAsk);
  ok('직접 적은 이유 반영', r.typedIn); ok('다른 표현으로 누르면 문장이 바뀜', r.varies);
  ok('엑셀 없이도 작성', /네이버 검색광고\n- /.test(r.noFile) && /400% 후반대/.test(r.noFile) && /시즌 종료 대비/.test(r.noFile));
  ok('주간: 숫자 줄·전주 비교·조정·계획', /- 광고비 : 910,150원/.test(r.week) && /- 효율 : 482%/.test(r.week) && /전주 대비 광고비는/.test(r.week) && /이번주 조정 내용\n- /.test(r.week) && /다음주 계획\n- 주말 데이터/.test(r.week) && /감사합니다!$/.test(r.week));
  ok('주간 메일: 제목·번호', /^제목: \[네이버 검색광고\] 주간 보고/.test(r.weekMail) && /\n1\. 성과/.test(r.weekMail) && /\n3\. 다음주 계획/.test(r.weekMail) && /감사합니다\.$/.test(r.weekMail));
  ok('월간: 누적 광고비·효율·전월 대비·제안', /- 효율 : 470%/.test(r.month) && /지난달 대비 일평균 광고비는/.test(r.month) && /주요 조정\n- /.test(r.month) && /제안드릴 내용\n- /.test(r.month));
  ok('월간(지난달 마감)', /- 광고비 : 3,720,000원/.test(r.monthLast) && /- 효율 : 520%/.test(r.monthLast));
  ok('예전 수집분은 "약"·최근 7일로 표시', /약 91만원/.test(r.oldData) && /최근 7일 640%/.test(r.oldData) && /안내 2개/.test(r.oldData), r.oldData);
  ok('변경이력을 모르면 "조정 없음"이라 하지 않음', !/별도 조정 없이/.test(r.noClaim) && /\(이번주 조정 내용을 적어주세요/.test(r.noClaim) && /별도 조정 없이/.test(r.claim));
  ok('다음 계획은 줄마다 반복하지 않고 맨 끝에 한 번', r.followCount <= 2 && !/하였습니다\. (효율|노출|데이터|반응|정리|소진)/.test(r.dayText) && /하향 조정하였습니다\.\n\n(효율 회복되는지|데이터 지켜보면서|효율 올라오는지)[^\n]*$/.test(r.onceText), '횟수 ' + r.followCount);
  ok('같은 말 겹침 없음(설정 설정·키워드 키워드)', !/설정 설정|키워드 키워드/.test(r.oddText) && /- 설정 변경 1건 진행하였습니다\./.test(r.oddText) && /- 키워드 변경 2건 진행하였습니다\./.test(r.oddText), r.oddText.split('\n').filter(x => /진행/.test(x)).join(' | '));
  ok('이상한 글자 없음(undefined·NaN·null)', !/undefined|NaN|null|\[object/.test(r.all));
  ok('소재 ID·입찰가 원 단위는 문장에 안 넣음', !/n(ad|kw)-|cmp-|\d+원으로/.test(r.dayText));

  // 알리미가 가져온 변경이력(광고센터 조회 응답 모양을 흉내 낸 가짜) → 원보드 저장 → 보고문 창에 자동으로
  const { histToChanges } = require('../alerter/sahist.js');
  const ev = (type, det, before, after, id, name) => ({ eventType: type, '@timestamp': T + 'T01:00:00.000Z', actorDisplayName: 'abcd****:naver',
    objects: [{ id, displayName: name, data: { heroes: { nccCampaignName: '쇼핑검색_주력상품', nccAdgroupName: '그룹A', detailEventType: det, before, after } } }] });
  const conv = histToChanges([
    ev('ncc.heroes.KEYWORD.MODIFY', 'NCC_KEYWORD_MODIFY_BID_AMT', { bidAmt: '600' }, { bidAmt: '480' }, 'nkw-a001-01-1', '캠핑의자'),
    ev('ncc.heroes.AD.MODIFY', 'NCC_AD_MODIFY_AD_ATTR_JSON', { adAttr: '{"bidAmt":1630,"useGroupBidAmt":false}' }, { adAttr: '{"bidAmt":1590,"useGroupBidAmt":false}' }, 'nad-a001-02-1'),
    ev('ncc.heroes.CAMPAIGN.MODIFY', 'X', { dailyBudget: 50000 }, { dailyBudget: 70000 }, 'cmp-a001-01'),
    ev('ncc.heroes.ADGROUP.MODIFY', 'X', { userLock: false }, { userLock: true }, 'grp-a001-01-1'),
    { eventType: 'ncc.charge.ACCOUNT_LOCK', '@timestamp': T + 'T01:00:00.000Z', objects: [{ id: '1', displayName: '가****' }] }]);
  ok('알리미: 조회 응답 → 변경 줄', conv.map(c => c.target + ':' + c.action + (c.delta ? '(' + c.delta.join('→') + ')' : '')).join(' / ') === '키워드:입찰가 하향(600→480) / 소재:입찰가 하향(1630→1590) / 캠페인:예산 상향(50000→70000) / 광고그룹:OFF' && conv[0].date === T && !JSON.stringify(conv).includes('abcd'), conv.length + '줄');
  const hz = await p.evaluate((conv) => {
    const L = 'lead@mymp.co.kr', A = 'a@mymp.co.kr'; const code = (u) => { window.__USER = u; return JSON.parse(api('alertCode', {})).data.code; };
    const lc = code(L), ac = code(A), before = settings_()['마지막수집'];
    const run = (u, a, pl) => { window.__USER = u; return JSON.parse(api(a, pl || {})); };
    const none = JSON.parse(doGet({ parameter: { api: 'adAccounts', code: lc } }).text).accounts.length;
    run(L, 'adWatchSave', { cid: '3000001', on: true }); run(L, 'adWatchSave', { cid: '3000001', on: true }); run(L, 'adWatchSave', { cid: '3000003', on: true }); run(L, 'adWatchSave', { cid: '3000005', on: true }); run(L, 'adWatchSave', { cid: '3000005', on: false });
    const wrows = rows_('광고메모').filter(x => x['분류'] === '변경이력읽기').length, wmem = run(A, 'adWatchSave', { cid: '3000007', on: true }).error;
    const list = JSON.parse(doGet({ parameter: { api: 'adAccounts', code: lc } }).text);
    const post = (c) => JSON.parse(doPost({ postData: { contents: JSON.stringify({ code: c, saHist: { from: 'x', to: 'y', accounts: { '3000001': conv, '3000007': conv } } }) } }).text);
    const mem = post(ac), res = post(lc);
    window.__USER = L; MEMO_ = {}; window.__CALLS = 0; const d = JSON.parse(api('adList', {})).data; const reads = window.__CALLS;
    return { list: JSON.stringify(list.accounts), memList: JSON.parse(doGet({ parameter: { api: 'adAccounts', code: ac } }).text).ok, mem: mem.error || 'ok', res: JSON.stringify(res),
      hist: d.hist ? Object.keys(d.hist.rows).join(',') + ':' + d.hist.rows['3000001'].length : '없음', reads, none, wrows, wmem, watch: JSON.stringify(d.watch), kept: settings_()['마지막수집'] === before, flag: alerts_(lc).adHist === true && alerts_(ac).adHist === undefined };
  }, conv);
  ok('알리미는 체크한 계정만 읽음(체크 전 0개, 번호만 보냄)', hz.none === 0 && hz.list === '[{"cid":"3000001","mgr":"77001"},{"cid":"3000003","mgr":""}]' && hz.memList === false, hz.list);
  ok('체크는 계정당 한 줄 · 해제하면 지움 · 팀원 막힘', hz.wrows === 2 && hz.watch === '{"3000001":1,"3000003":1}' && /팀장만/.test(hz.wmem), hz.wrows + '줄 ' + hz.watch);
  ok('변경이력 저장은 팀장 알리미만', /맞지 않습니다/.test(hz.mem) && /"saHist":2/.test(hz.res), hz.mem);
  ok('내 계정 변경이력만 화면으로(팀원A 계정 제외) · 시트 읽기 그대로', hz.hist === '3000001:4' && hz.reads <= 2, hz.hist + ' / ' + hz.reads + '번');
  ok('매출 수집 시각은 그대로 · 알리미 신호는 팀장만', hz.kept && hz.flag);
  await p.evaluate(() => { cclear(); go('ad'); }); await p.waitForTimeout(600);
  ok('화면 체크박스 상태', await p.evaluate(() => [...document.querySelectorAll('.ad-watch input')].filter(x => x.checked).length) === 2);
  await p.evaluate(() => { const i = AD.list.findIndex(a => a.customerId === '3000002'); document.querySelectorAll('.ad-watch input')[i].click(); }); await p.waitForTimeout(400);
  ok('화면에서 체크하면 저장', await p.evaluate(() => rows_('광고메모').some(x => x['분류'] === '변경이력읽기' && x['계정'] === '3000002')), await p.textContent('#toast'));
  await p.screenshot({ path: dir + '/ad_watch_pc.png' });
  await p.evaluate(() => adReport(AD.list.findIndex(a => a.customerId === '3000001'))); await p.waitForTimeout(300);
  await p.waitForTimeout(300);
  ok('파일 없이 보고문에 자동 반영', /알리미가 가져온 변경이력/.test(await p.textContent('.rp-opt')) && /키워드 입찰가 20% 하향 조정하였습니다/.test(await p.inputValue('#rp_text')) && /캠페인 예산 상향 조정하였습니다/.test(await p.inputValue('#rp_text')), (await p.textContent('.rp-opt')).replace(/\s+/g, ' ').slice(0, 70));
  await p.screenshot({ path: dir + '/ad_auto_pc.png' });
  // 화면에 예전 목록이 남아 있어도(알리미가 방금 보낸 것을 아직 못 받은 상태) 창을 열면 새로 받아 반영
  await p.evaluate(() => { closeModal(); AD.hist = null; adReport(AD.list.findIndex(a => a.customerId === '3000001')); });
  const first = await p.textContent('.rp-opt'); await p.waitForTimeout(400);
  ok('창을 열면 방금 가져온 변경이력을 새로 받아 반영', !/알리미가 가져온/.test(first) && /알리미가 가져온 변경이력/.test(await p.textContent('.rp-opt')));
  await p.evaluate(() => closeModal());

  // 변경 효과 추적: 수집기가 보낸 판정(dev/out/tracker.json = tracker_test.py 가 만든 가짜 결과) → 광고 관리 카드·원래 화면·보고문
  const tj = require('fs').existsSync(dir + '/tracker.json') ? JSON.parse(require('fs').readFileSync(dir + '/tracker.json', 'utf8')) : null;
  if (!tj) { ok('변경 효과 가짜 결과 있음(먼저 python3 naver_board/dev/tracker_test.py)', false); }
  else {
    const tpl = require('fs').readFileSync(require('path').resolve(__dirname, '../tracker/template.html'), 'utf8');
    const tr = await p.evaluate(({ tj, tpl }) => {
      const L = 'lead@mymp.co.kr', A = 'a@mymp.co.kr', tok = settings_()['수집토큰'], before = settings_()['마지막인트라넷수집'];
      const post = (b) => JSON.parse(doPost({ postData: { contents: JSON.stringify(b) } }).text);
      window.__USER = L; const lc = JSON.parse(api('alertCode', {})).data.code;
      const viaLead = post({ code: lc, tracker: { data: tj, template: tpl } }), res = post({ token: tok, tracker: { data: tj, template: tpl } });
      const q = JSON.parse(doGet({ parameter: { api: 'saTrack', token: tok } }).text), badq = JSON.parse(doGet({ parameter: { api: 'saTrack', token: 'x' } }).text);
      window.__USER = L; MEMO_ = {}; window.__CALLS = 0; const d = JSON.parse(api('adList', {})).data; const reads = window.__CALLS;
      const v = JSON.parse(api('adTrackView', {})).data; window.__USER = A; const mv = JSON.parse(api('adTrackView', {})).error; window.__USER = L;
      const rows = (d.track && d.track.rows['3000001']) || [];
      const a = d.accounts.find(x => x.customerId === '3000001'), done = rows.find(t => /성장|하락|보합/.test(t.verdict) && t.metric);
      const base = { seed: 0, target: 400, changes: null, reasons: {}, memos: [], today: B.today, base: d.baseDate, now: new Date(B.today + 'T10:00:00'), me: '팀장', track: rows.map(t => Object.assign({}, t, { date: B.today })) };
      return { viaLead: JSON.stringify(viaLead), res: JSON.stringify(res), q: q.ok && q.accounts.map(x => x.cid).sort().join(','), names: q.accounts.every(x => x.name), evKeys: Object.keys(q.events).join(','), badq: badq.error, kept: settings_()['마지막인트라넷수집'] === before,
        reads, n: rows.length, keys: Object.keys(d.track.rows).join(','), verdicts: rows.map(t => t.verdict).join(','), view: !v.empty && v.data.accounts.length + '/' + v.data.actions.length + '/' + tj.actions.length, onlyMine: !v.empty && v.data.actions.every(x => x.customer_id === '3000001'), mv,
        week: adReportText(a, Object.assign({}, base, { type: 'week', fmt: 'kakao' })).text, month: adReportText(a, Object.assign({}, base, { type: 'month', month: 'this', fmt: 'kakao' })).text, hasDone: !!done };
    }, { tj, tpl });
    ok('판정 결과 저장은 수집토큰으로만', /"tracker":\d+/.test(tr.res) && !/"tracker"/.test(tr.viaLead) && tr.kept, tr.res);
    ok('수집기에 주는 목록 = 체크한 계정(이름 포함)·알리미 변경', tr.q === '3000001,3000002,3000003' && tr.names && tr.badq === 'token', tr.q + ' / 변경 ' + tr.evKeys);
    ok('광고 관리에 내 계정 판정만 · 시트 읽기 그대로', tr.n > 0 && tr.keys === '3000001' && tr.reads <= 2, tr.n + '건 ' + tr.verdicts + ' / ' + tr.reads + '번');
    ok('원래 화면은 내 계정만 · 팀원 막힘', tr.onlyMine && /팀장만/.test(tr.mv), tr.view);
    ok('주간·월간 보고문에 조정 결과', tr.hasDone && /조정 결과\n- .*조정 후 \d+일간 하루 평균 (전환매출|클릭)이 /.test(tr.week) && /조정 결과\n- /.test(tr.month) && !/undefined|NaN|null/.test(tr.week + tr.month), (tr.week.match(/조정 결과\n(- .*)/) || ['', ''])[1].slice(0, 90));
    await p.evaluate(() => { cclear(); go('ad'); }); await p.waitForTimeout(700);
    ok('카드에 최근 조정 결과', await p.evaluate(() => document.querySelectorAll('.ad-trk .trk').length) > 0, await p.evaluate(() => (document.querySelector('.ad-trk .trk') || {}).textContent || ''));
    await p.screenshot({ path: dir + '/ad_track_pc.png', fullPage: true });
    await p.evaluate(() => adTrackOpen(AD.list.findIndex(a => a.customerId === '3000001'))); await p.waitForTimeout(1500);
    ok('변경 효과 화면이 창에 뜸', await p.evaluate(() => { const f = document.getElementById('trkFrame'); return !!f && f.contentDocument.body.textContent.length > 200; }));
    await p.screenshot({ path: dir + '/ad_track_view.png' });
    for (const w of [1440, 1000, 390]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(300);
      const m = await p.evaluate(() => { const d = document.getElementById('trkFrame').contentDocument, th = d.querySelector('#thead th:nth-child(2)'); if (th) th.scrollIntoView(); return [th ? th.offsetWidth : 0, d.documentElement.scrollWidth - d.documentElement.clientWidth, document.documentElement.scrollWidth - innerWidth]; });
      ok('변경 효과 창 ' + w + 'px: 대상 칸이 좁게 꺾이지 않고 넘침 없음', m[0] >= (w < 861 ? 160 : 250) && m[1] <= 0 && m[2] <= 0, m.join('/'));
      await p.screenshot({ path: dir + '/ad_track_view_' + w + '.png' }); }
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.evaluate(() => closeModal());
  }

  // 화면: 목록 → 메모 저장 → 보고문 창(파일 올리기·복사)
  await p.screenshot({ path: dir + '/ad_pc.png', fullPage: true });
  await p.fill('#am_t1', '옆 카드에 쓰던 글');
  await p.fill('#am_t0', '충전 요청 드림'); await p.press('#am_t0', 'Enter');
  ok('메모는 응답 전에 바로 보이고 다른 카드에 쓰던 글이 남음', await p.evaluate(() => /충전 요청 드림/.test(document.querySelector('.ad-card').textContent) && document.getElementById('am_t1').value === '옆 카드에 쓰던 글' && document.getElementById('am_t0').value === ''));
  await p.waitForTimeout(500); await p.fill('#am_t1', '');
  ok('화면에서 메모 저장', await p.evaluate(() => AD.memos.some(m => m.text === '충전 요청 드림' && m.id) && rows_('광고메모').some(x => x['내용'] === '충전 요청 드림')), await p.textContent('#toast'));
  const idx = await p.evaluate(() => AD.list.findIndex(a => a.customerId === '3000001'));
  await p.evaluate((i) => adReport(i), idx); await p.waitForTimeout(300);
  await p.setInputFiles('#rp_file', { name: '변경이력.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') }); await p.waitForTimeout(500);
  ok('창에서 파일 읽기', /변경 9건/.test(await p.textContent('.rp-opt')) && /하향 조정하였습니다/.test(await p.inputValue('#rp_text')), (await p.textContent('.rp-opt')).replace(/\s+/g, ' ').slice(0, 60));
  await p.screenshot({ path: dir + '/ad_report_pc.png' });
  await p.fill('.rp-ask input', '신상품 노출 확보'); await p.press('.rp-ask input', 'Tab'); await p.waitForTimeout(300);
  ok('창에서 이유 입력', /신상품 노출 확보로/.test(await p.inputValue('#rp_text')));
  { // 직접 고친 글은 묻고 나서만 덮어씀
    let asked = 0, yes = false; const h = d => { asked++; yes ? d.accept() : d.dismiss(); }; p.on('dialog', h);
    const before = await p.inputValue('#rp_text');
    await p.fill('#rp_text', before + '\n직접 고친 줄'); await p.click('text=다른 표현으로'); await p.waitForTimeout(200);
    const kept = /직접 고친 줄/.test(await p.inputValue('#rp_text'));
    yes = true; await p.click('text=다른 표현으로'); await p.waitForTimeout(200);
    const gone = !/직접 고친 줄/.test(await p.inputValue('#rp_text'));
    await p.click('text=다른 표현으로'); await p.waitForTimeout(200);
    p.off('dialog', h);
    ok('고친 글은 확인 뒤에만 바뀌고, 안 고쳤으면 묻지 않음', kept && gone && asked === 2, kept + '/' + gone + '/' + asked);
  }
  await p.click('text=복사'); await p.waitForTimeout(300);
  ok('복사 버튼', /복사했어요|직접 선택/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  await p.click('text=조정 내용 메모로 남기기'); await p.waitForTimeout(500);
  await p.click('.chip:has-text("주간")'); await p.waitForTimeout(300);
  ok('남긴 조정 메모가 있어도 엑셀과 겹쳐 쓰지 않음', await p.evaluate((T) => AD.memos.some(m => m.kind === '변경 요약') && !new RegExp('- ' + Number(T.slice(5, 7)) + '/' + Number(T.slice(8)) + ' 쇼핑검색').test(document.getElementById('rp_text').value), T));
  await p.click('.chip:has-text("메일용")'); await p.waitForTimeout(200); await p.screenshot({ path: dir + '/ad_week_pc.png' });
  await p.close();

  // 휴대폰(390px): 목록·보고문 창 가로 넘침
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  m.on('pageerror', e => { bad++; log.push('PAGEERR(mobile) ' + e.message); });
  await m.goto('file://' + dir + '/board_lead.html'); await m.waitForTimeout(900);
  await m.evaluate(() => { closeModal(); go('ad'); }); await m.waitForTimeout(600);
  const ov = () => m.evaluate(() => Math.max(document.documentElement.scrollWidth - window.innerWidth, (document.querySelector('.sheet') || { scrollWidth: 0, clientWidth: 0 }).scrollWidth - (document.querySelector('.sheet') || { clientWidth: 0 }).clientWidth));
  ok('휴대폰 목록 가로 넘침 없음', (await ov()) <= 0, (await ov()) + 'px');
  ok('휴대폰 더보기에 메뉴 있음', await m.evaluate(() => B.tabs.some(t => t.id === 'ad')));
  await m.screenshot({ path: dir + '/ad_mobile.png', fullPage: true });
  await m.evaluate((i) => adReport(i), idx); await m.waitForTimeout(300);
  await m.setInputFiles('#rp_file', { name: '변경이력.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') }); await m.waitForTimeout(500);
  ok('휴대폰 보고문 창 가로 넘침 없음', (await ov()) <= 0, (await ov()) + 'px');
  await m.screenshot({ path: dir + '/ad_report_mobile.png' });
  await m.close();

  console.log(log.join('\n'));
  console.log('\n── 당일 보고문(가짜 데이터) ──\n' + r.dayText + '\n\n── 주간(카톡) ──\n' + r.week + '\n\n── 월간(카톡) ──\n' + r.month);
  console.log(bad ? '\n실패 ' + bad + '건' : '\n모두 통과');
  await b.close(); process.exit(bad ? 1 : 0);
})();
