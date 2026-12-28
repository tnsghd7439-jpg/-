// 오늘 묶음·이용 기록·목표 자동 집계 + (2026-12-01) 할일·영업노트 제거, 오늘 점검의 월 요약·중요 공지, 공지 확인 즉시 닫힘 점검
const { chromium } = require('playwright');
(async () => {
  const dir = require('path').resolve(process.argv[2]); const b = await chromium.launch(); const log = []; let bad = 0;
  const ok = (n, c, m) => { if (!c) bad++; log.push((c ? '통과 ' : '실패 ') + n + (m ? ' · ' + m : '')); };
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', e => { bad++; log.push('PAGEERR ' + e.message); });
  await p.goto('file://' + dir + '/board_a.html'); await p.waitForTimeout(900);
  const r = await p.evaluate(() => {
    const A = 'a@mymp.co.kr', L = 'lead@mymp.co.kr', out = {};
    const run = (u, a, pl) => { window.__USER = u; return JSON.parse(api(a, pl || {})); };
    const bs = run(A, 'bootstrap').data;
    out.tabs = bs.tabs.map(t => t.id).join(',');
    const t = run(A, 'today').data;
    out.today = JSON.stringify({ calls: t.calls.length, tasks: t.tasks.length, goals: t.goals.length });
    // 영업노트_DB·할일 시트를 읽지 않는지: 가짜 드라이브 조회 횟수와 시트 읽기 횟수
    let drive = 0; const orig = DriveApp.getFilesByName; DriveApp.getFilesByName = function (n) { if (n === '영업노트_DB') drive++; return orig.apply(this, arguments); };
    delete window.__CACHE.noteDb; MEMO_ = {}; window.__USER = A; window.__CALLS = 0; api('today', {}); api('calendar', { month: today_().slice(0, 7) }); out.noteReads = drive;
    DriveApp.getFilesByName = orig;
    out.flushed = rows_('이용기록').length + '줄';
    const us = run(L, 'usageStats', {}).data.members.find(m => m.email === A);
    out.usage = JSON.stringify({ days: us.usage.days, opens: us.usage.opens });
    window.__USER = A; const code = JSON.parse(api('alertCode', {})).data.code; const al = alerts_(code);
    out.alerts = 'calls=' + al.calls.length + ' tasks=' + al.tasks.length + ' ok=' + al.ok;
    const ev = run(L, 'evaluation', { email: A }).data;
    out.eval = JSON.stringify({ calls: ev.calls.length, usageDays: ev.usage.days });
    { window.__USER = L; MEMO_ = {}; run(L, 'goalSave', { email: A, period: '분기', base: today_(), category: '신규 계약', title: '신규 계약', target: 12, unit: '건', plan: '매일 콜' });
      run(L, 'goalSave', { email: A, period: '분기', base: today_(), category: '계정 맵핑', title: '맵핑', target: 12, unit: '건', plan: '콜' });
      run(L, 'goalSave', { email: A, period: '월', base: addDays_(today_(), -1), category: '광고매출', title: '월 매출', target: 3000, unit: '만원', plan: '증액 제안' });
      run(L, 'goalList', { email: A }).data.filter(g => g.status === '대기').forEach(g => run(L, 'goalReview', { id: g.id, decision: '승인' }));
      const gl = run(A, 'goalList', { email: A }).data;
      const nb = gl.find(g => g.category === '신규 계약' && g.period === '분기'), sl = gl.find(g => g.title === '월 매출');
      const mp = gl.find(g => g.category === '계정 맵핑');
      out.autoGoal = JSON.stringify({ newbiz: [nb.auto, nb.achieved], map: [mp.auto, mp.achieved], sales: [sl.auto, sl.achieved > 0] }); }
    { const g0 = run(A, 'goalList', { email: A }).data.find(g => g.status === '승인');
      const denied = run(A, 'goalCommentSave', { id: g0.id, comment: '팀원이 씀' });
      run(L, 'goalCommentSave', { id: g0.id, comment: '이번 주는 콜 수부터 채워 봅시다' });
      run(L, 'goalReview', { id: g0.id, decision: '승인' });   // 의견 없이 승인해도 코멘트는 남아야 함
      const g1 = run(A, 'goalList', { email: A }).data.find(g => g.id === g0.id);
      out.cmt = JSON.stringify({ denied: denied.ok === false, seen: g1.comment, by: g1.reviewer, status: g1.status }); }
    { // 2026-12-04 점검에서 고친 것들
      window.__USER = 'stranger@mymp.co.kr'; MEMO_ = {}; out.setupNo = ''; try { setup(); } catch (e) { out.setupNo += 'x'; }
      window.__USER = A; MEMO_ = {}; try { setup(); } catch (e) { out.setupNo += 'm'; }
      window.__USER = L; MEMO_ = {}; try { setup(); out.setupNo += 'L'; } catch (e) {}
      MEMO_ = {}; out.stranger = rows_('팀원').some(m => m['이메일'] === 'stranger@mymp.co.kr');
      window.__USER = L; MEMO_ = {};
      insertMany_('공지확인', ['x1', 'x2', 'x3', 'x4', 'x5'].map(i => ({ '공지id': i, '이메일': 'rm@test', '확인시각': 't' })));
      const gone = remove_('공지확인', r => r['이메일'] === 'rm@test' && ['x1', 'x2', 'x4'].indexOf(r['공지id']) >= 0);
      MEMO_ = {}; out.rm = gone + ':' + rows_('공지확인').filter(r => r['이메일'] === 'rm@test').map(r => r['공지id']).join(',');
      remove_('공지확인', r => r['이메일'] === 'rm@test');
      const cnt = () => { const o = JSON.parse(PropertiesService.getScriptProperties().getProperty('U|' + today_() + '|' + A) || '{}'); return o['실적'] || 0; };
      window.__USER = A; const c0 = cnt(); api('perf', {}, true); const c1 = cnt(); api('perf', {}); const c2 = cnt();
      out.quiet = (c1 - c0) + '/' + (c2 - c1); }
    { // 솔루션 삭제(팀장만, 폴더 안 파일만, 휴지통으로)
      const mk = (id, name) => ({ id, name, gone: false, getId() { return this.id; }, getName() { return this.name; }, getLastUpdated: () => new Date(0), getSize: () => 2048, getUrl: () => 'u', getDescription: () => '', setTrashed(v) { this.gone = v; } });
      const it = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
      const top = [mk('s1', '도구_v1.zip'), mk('s2', '도구_v2.zip')], sub = [mk('s3', '안쪽.zip')];
      const old = DriveApp.getFolderById;
      DriveApp.getFolderById = () => ({ getUrl: () => 'fu', getFiles: () => it(top.filter(f => !f.gone)), getFolders: () => it([{ getName: () => '묶음', getFiles: () => it(sub.filter(f => !f.gone)) }]) });
      window.__USER = L; MEMO_ = {}; if (rows_('설정').some(x => x['키'] === '솔루션폴더ID')) update_('설정', '키', '솔루션폴더ID', { '값': 'FOLDER' }); else insert_('설정', { '키': '솔루션폴더ID', '값': 'FOLDER' });
      const n0 = run(L, 'solutions').data.list.reduce((t, x) => t + 1 + x.older.length, 0);
      const byA = run(A, 'solutionDelete', { id: 's1' }), out1 = run(L, 'solutionDelete', { id: 'zzz' }), d1 = run(L, 'solutionDelete', { id: 's1' }), d3 = run(L, 'solutionDelete', { id: 's3' });
      const n1 = run(L, 'solutions').data.list.reduce((t, x) => t + 1 + x.older.length, 0);
      out.sol = [n0, n1, byA.ok, out1.ok, d1.data, d3.data, top[0].gone, top[1].gone, sub[0].gone].join('|');
      update_('설정', '키', '솔루션폴더ID', { '값': '' }); DriveApp.getFolderById = old; MEMO_ = {}; }
    { // 교육자료: 폴더 = 분류, 구글 문서는 PDF로, 삭제는 팀장만
      const mk = (id, name, mime) => ({ id, name, gone: false, getId() { return this.id; }, getName() { return this.name; }, getMimeType: () => mime || 'application/pdf', getLastUpdated: () => new Date(0), getSize: () => 3 * 1048576, getUrl: () => 'https://drive/' + id, setTrashed(v) { this.gone = v; } });
      const it = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
      const top = [mk('e1', '신입 교육.pdf'), mk('e2', '네이버 검색광고 기초', 'application/vnd.google-apps.presentation'), mk('e9', '바로가기', 'application/vnd.google-apps.shortcut')], deep = [mk('e3', '심화 GFA.pptx', 'x')];
      const dir = (name, files, subs) => ({ getName: () => name, getUrl: () => 'fu', getFiles: () => it(files.filter(f => !f.gone)), getFolders: () => it(subs || []) });
      const old = DriveApp.getFolderById; DriveApp.getFolderById = () => dir('', top, [dir('심화', [], [dir('GFA', deep)])]);
      window.__USER = L; MEMO_ = {};
      const v = run(A, 'eduList').data, g2 = v.groups.find(g => /GFA/.test(g.name));
      const byA = run(A, 'eduDelete', { id: 'e1' }), bad = run(L, 'eduDelete', { id: 'zzz' }), d3 = run(L, 'eduDelete', { id: 'e3' });
      out.edu = [v.total, v.groups.length, g2 && g2.name, v.groups[0].files.find(f => f.id === 'e2').download, v.groups[0].files.find(f => f.id === 'e1').download, byA.ok, bad.ok, d3.data, run(A, 'eduList').data.total].join('|');
      // 폴더 여러 개: 폴더 이름이 분류 앞에 붙고, 안 열리는 폴더가 있어도 나머지는 보임. 둘째 폴더의 파일도 지울 수 있음
      const ref = [mk('r1', '제안서 A.html', 'text/html')];
      DriveApp.getFolderById = (id) => { if (id === 'bad') throw new Error('x'); return id === 'ref' ? dir('제안서 레퍼런스', [], [dir('HTML', ref)]) : dir('교육', top, []); };
      update_('설정', '키', '교육자료폴더ID', { '값': 'https://drive.google.com/drive/folders/edu?usp=sharing\nhttps://drive.google.com/drive/folders/bad, https://drive.google.com/drive/folders/ref' }); MEMO_ = {};
      const m = run(A, 'eduList').data, dr = run(L, 'eduDelete', { id: 'r1' });
      out.edu2 = [m.groups.map(g => g.name).join('/'), m.folders.length, m.failed.join(','), m.total, dr.data, ref[0].gone].join('|');
      update_('설정', '키', '교육자료폴더ID', { '값': 'https://drive.google.com/drive/folders/edu?usp=sharing' });
      // 제안서 레퍼런스: 별도 탭·별도 설정. 교육자료 쪽 삭제로는 제안서 파일을 못 지움
      ref[0].gone = false; update_('설정', '키', '제안서폴더ID', { '값': 'https://drive.google.com/drive/folders/ref' }); MEMO_ = {};
      const rv = run(A, 'refList').data, x1 = run(L, 'eduDelete', { id: 'r1' }), x2 = run(A, 'refDelete', { id: 'r1' }), x3 = run(L, 'refDelete', { id: 'r1' });
      update_('설정', '키', '제안서폴더ID', { '값': '' }); MEMO_ = {};
      out.ref = [rv.total, rv.groups[0].name, run(A, 'eduList').data.groups.some(g => /HTML/.test(g.name)), x1.ok, x2.ok, x3.data, run(A, 'refList').data.configured, TABS.some(t => t.id === 'ref')].join('|');
      DriveApp.getFolderById = old; MEMO_ = {}; }
    { // 인턴 3개월 목표: 팀원 탭에 인턴 Y + 입사일 → 본인과 팀장에게만, 입사일~3개월 합산
      const j = addDays_(today_(), -10);
      update_('팀원', '이메일', A, { '인턴': 'Y', '입사일': j.replace(/-/g, '.') }); MEMO_ = {};
      const mine = run(A, 'perf', {}).data.interns, c = run('c@mymp.co.kr', 'perf', {}).data.interns, all = run(L, 'perf', {}).data.interns, lc = run(L, 'perf', { email: 'c@mymp.co.kr' }).data.interns;
      const want = salesRows_(['팀원A', A]).daily.filter(x => x.date >= j).reduce((t, x) => t + x.amt, 0);
      window.__USER = A; const card = internCard({ interns: [Object.assign({}, mine[0], { sum: 1000000 })] }), doneCard = internCard({ interns: [Object.assign({}, mine[0], { sum: 16000000 })] }), late = internCard({ interns: [Object.assign({}, mine[0], { sum: 1000000, today: '2099-01-01' })] });
      out.intern = [mine.length, c.length, all.length, lc.length, mine[0].joined === j, mine[0].end === sameDayAfter_(j, 3), mine[0].target, mine[0].targets.join('/'), Math.round(mine[0].sum) === Math.round(want) && want > 0,
        sameDayAfter_('2026-10-26', 3), sameDayAfter_('2026-11-30', 3), joinDate_('26.10.26'), joinDate_('2026/1/5'), joinDate_('아무말'),
        /인턴 3개월 매출 목표/.test(card) && /1단계 · 기본/.test(card) && /3단계/.test(card) && /하루 /.test(card), /1,500만 달성/.test(doneCard) && !/전 단계/.test(doneCard), /기간 종료/.test(late), /전 단계 달성/.test(internCard({ interns: [Object.assign({}, mine[0], { sum: 31000000 })] }))].join('|');
      update_('팀원', '이메일', A, { '인턴': 'Y', '입사일': '' }); MEMO_ = {}; out.intern += '|' + run(A, 'perf', {}).data.interns.length;
      update_('팀원', '이메일', A, { '인턴': '', '입사일': '' }); MEMO_ = {}; }
    run(L, 'noticeSave', { type: '팀장 공지', title: '중요 고정 공지', body: '오늘 점검에 항상 보여야 함', important: true });
    window.__USER = A;
    return out;
  });
  ok('팀장 코멘트: 팀장만 쓰고 팀원이 봄, 승인해도 안 지워짐', /"denied":true/.test(r.cmt) && /콜 수부터/.test(r.cmt) && /"status":"승인"/.test(r.cmt), r.cmt);
  ok('setup 을 외부인이 불러도 팀원으로 들어가지 않음', r.stranger === false);
  ok('setup 은 팀원이 있으면 팀장만 실행(외부인·팀원 거절)', r.setupNo === 'xmL', r.setupNo);
  ok('솔루션 삭제: 팀장만, 폴더 안 파일만 휴지통으로', r.sol === '3|1|false|false|도구_v1.zip|안쪽.zip|true|false|true', r.sol);
  ok('교육자료: 팀원도 목록·내려받기, 구글 슬라이드는 PDF, 삭제는 팀장만', r.edu === '3|2|심화 › GFA|https://docs.google.com/presentation/d/e2/export?format=pdf|https://drive.google.com/uc?export=download&id=e1|false|false|심화 GFA.pptx|2', r.edu);
  ok('교육자료: 폴더 여러 개(이름이 분류 앞에), 안 열리는 폴더는 건너뜀, 둘째 폴더 파일 삭제', r.edu2 === '교육/제안서 레퍼런스 › HTML|2|2|3|제안서 A.html|true', r.edu2);
  ok('제안서 레퍼런스: 별도 탭·별도 폴더, 교육자료와 섞이지 않음, 삭제는 팀장만', r.ref === '1|HTML|false|false|false|제안서 A.html|false|true', r.ref);
  ok('인턴 3개월 목표: 본인·팀장만, 입사일~3개월 합산, 목표 3단계, 날짜 읽기, 달성·종료 표시, 입사일 없으면 안 보임', r.intern === '1|0|1|0|true|true|15000000|15000000/20000000/30000000|true|2027-01-26|2027-02-28|2026-10-26|2026-01-05||true|true|true|true|0', r.intern);
  ok('여러 줄 지우기(이어진 줄 묶음)가 정확함', r.rm === '3:x3,x5', r.rm);
  ok('뒤에서 미리 받는 요청은 이용 횟수에 안 들어감', r.quiet === '0/1', r.quiet);
  ok('메뉴에서 할일·영업노트 빠짐', !/sales|task/.test(r.tabs), r.tabs);
  ok('오늘 묶음은 목표만(연락·할일 없음)', /"calls":0,"tasks":0/.test(r.today), r.today);
  ok('영업노트_DB를 찾지도 읽지도 않음', r.noteReads === 0, r.noteReads + '번');
  ok('이용 기록 옮기기·접속 집계는 그대로', /줄/.test(r.flushed) && /"days":/.test(r.usage), r.flushed + ' ' + r.usage);
  ok('알리미 응답 정상(연락·할일 0)', r.alerts === 'calls=0 tasks=0 ok=true', r.alerts);
  ok('평가자료·목표 자동 집계 그대로', /"calls":0/.test(r.eval) && /자동 집계/.test(r.autoGoal) && /"newbiz":\["[^"]+",2\]/.test(r.autoGoal) && /"map":\["[^"]+",3\]/.test(r.autoGoal), r.eval + ' ' + r.autoGoal);

  // 오늘 점검: 중요 공지 고정 + 월 요약(본인 전월 대비 · 목표 달성률)
  await p.evaluate(() => { closeModal(); cclear(); go('check'); }); await p.waitForTimeout(900);
  const c = await p.evaluate(() => ({ pin: [...document.querySelectorAll('.pin .t')].map(e => e.textContent).join('|'), stats: [...document.querySelectorAll('#view .stats .stat')].map(e => e.textContent.replace(/\s+/g, ' ').slice(0, 60)) }));
  ok('오늘 점검에 중요 공지 고정', /중요 고정 공지/.test(c.pin), c.pin);
  ok('팀원: 본인 이번 달 누적·지난달 같은 기간', /팀원A 이번 달 누적/.test(c.stats[0] || '') && /지난달 같은 기간/.test(c.stats[0] || ''), c.stats[0]);
  ok('팀원: 이번 달 매출 목표 달성률', /목표 달성률[\d.]+%/.test(c.stats[1] || ''), c.stats[1]);
  await p.screenshot({ path: dir + '/s_check_member.png', fullPage: true });
  // 공지 팝업(2026-12-28 팀원 건의): 묶음(팀·회사 / 광고 / 스마트스토어)으로 나누고 5건씩 넘겨 봄
  const pop = await p.evaluate(() => {
    const mk = (i, product) => ({ id: 'm:t' + i, media: i % 2 ? '네이버' : '구글', title: '공지' + i, summary: '요약', published: '2026-12-01', impact: '참고', product });
    POP.g = { team: [{ id: 'n1', type: '팀장 공지', title: '팀 공지', body: '본문', author: '팀장', at: '12-01' }], ad: Array.from({ length: 12 }, (_, i) => mk(i, '쇼핑광고')), store: Array.from({ length: 3 }, (_, i) => mk(100 + i, '판매자운영')) };
    POP.ids = [].concat(POP.g.team, POP.g.ad, POP.g.store).map((n) => n.id); POP.tab = 'team'; POP.page = 0;
    openModal('<div id="pop_box"></div>'); popDraw();
    const chips = [...document.querySelectorAll('#pop_box .chip')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' | ');
    popGo('ad'); const n1 = document.querySelectorAll('#pop_list .pop').length, nav1 = document.getElementById('pop_nav').textContent.replace(/\s+/g, ' ');
    popGo('', 2); const n3 = document.querySelectorAll('#pop_list .pop').length, nav3 = document.getElementById('pop_nav').textContent.replace(/\s+/g, ' ');
    popGo('store'); const ns = document.querySelectorAll('#pop_list .pop').length, navS = !!document.getElementById('pop_nav');
    const btn = document.querySelector('#pop_box .btn.pri').textContent, kinds = [popKind({ product: '판매자운영' }), popKind({ product: '정산·수수료' }), popKind({ product: '쇼핑광고' }), popKind({})].join(',');
    closeModal(); return { chips, n1, nav1, n3, nav3, ns, navS, btn, kinds };
  });
  ok('공지 팝업: 묶음 나눔 · 5건씩 넘김 · 모두 확인은 전체 건수', /팀·회사 공지 1 \| 광고 12 \| 스마트스토어 3/.test(pop.chips) && pop.n1 === 5 && /1 \/ 3/.test(pop.nav1) && pop.n3 === 2 && /3 \/ 3/.test(pop.nav3) && pop.ns === 3 && !pop.navS && /16건/.test(pop.btn) && pop.kinds === 'store,store,ad,ad', JSON.stringify(pop));
  // 공지 확인: 누르면 바로 닫힘(서버 응답 1.5초를 기다리지 않음), 확인한 중요 공지도 오늘 점검에 계속 보임
  await p.evaluate(() => { window.__DELAY = 1500; noticePopup(); }); await p.waitForTimeout(3600);
  const open = await p.evaluate(() => !document.getElementById('modal').hidden);
  if (open) { await p.click('text=모두 확인했어요'); await p.waitForTimeout(150); }
  ok('공지 확인을 누르면 바로 닫힘', open && await p.evaluate(() => document.getElementById('modal').hidden), '창 열림 ' + open);
  await p.waitForTimeout(3800); await p.evaluate(() => { window.__DELAY = 5; });
  ok('확인 저장됨 · 중요 공지는 계속 보임', await p.evaluate(() => B.badges.unread === 0 && /중요 고정 공지/.test(document.getElementById('view').textContent)));
  await p.evaluate(() => go('plan')); await p.waitForTimeout(600);
  ok('팀원 화면: 목표 카드에 팀장 코멘트 보임, 쓰기 버튼은 없음', await p.evaluate(() => /콜 수부터/.test((document.querySelector('.gcmt') || {}).textContent || '') && !/코멘트 (쓰기|수정)/.test(document.getElementById('view').textContent)));
  await p.screenshot({ path: dir + '/s_plan.png', fullPage: true });

  const q = await b.newPage({ viewport: { width: 1280, height: 900 } }); q.on('pageerror', e => { bad++; log.push('PAGEERR(lead) ' + e.message); });
  await q.goto('file://' + dir + '/board_lead.html'); await q.waitForTimeout(900);
  await q.evaluate(() => { closeModal(); go('check'); }); await q.waitForTimeout(900);
  const lc = await q.evaluate(() => [...document.querySelectorAll('#view .stats .stat')].map(e => e.textContent.replace(/\s+/g, ' ').slice(0, 70)));
  ok('팀장: 팀 전체 이번 달 누적·지난달 같은 기간', /팀 전체 이번 달 누적/.test(lc[0] || '') && /지난달 같은 기간/.test(lc[0] || ''), lc[0]);
  const gf = await q.evaluate(() => { const v = document.getElementById('view'), f = [...v.querySelectorAll('details.fold')].find(e => /GFA 매출/.test(e.textContent));
    return { head: v.querySelector('.head').textContent.replace(/\s+/g, ' ').slice(0, 60), sum: f ? f.querySelector('summary').textContent.replace(/\s+/g, ' ').slice(0, 90) : '',
      rows: f ? f.querySelectorAll('tr').length - 1 : 0, links: f ? [...f.querySelectorAll('a[href*="ads.naver.com/manage/ad-accounts/"]')].map(x => x.getAttribute('href').replace(/^.*ad-accounts\//, '')) : [], onlyGfa: f ? [...f.querySelectorAll('tr')].length > 1 : false }; });
  ok('오늘 점검 제목에 (네이버/GFA) 범위 표시', /\(네이버\/GFA\)/.test(gf.head) && /네이버 검색광고·GFA 계정만/.test(gf.head), gf.head);
  ok('팀장: GFA 매출 요약 + 계정별 증감', /팀 전체 GFA 매출/.test(gf.sum) && /지난달 같은 기간/.test(gf.sum) && gf.rows > 0, gf.sum + ' · 계정 ' + gf.rows + '줄');
  ok('GFA 계정 이름을 누르면 광고센터 계정으로', gf.links.length > 0 && gf.links.every(l => /^\d+\/dashboard/.test(l)), gf.links.length + '개, 예: ' + (gf.links[0] || ''));
  await q.screenshot({ path: dir + '/s_check_lead.png' });
  await q.evaluate(() => { ST.checkWho = 'a@mymp.co.kr'; viewCheck(); }); await q.waitForTimeout(700);
  ok('팀장: 팀원을 고르면 그 팀원 수치', /팀원A 이번 달 누적/.test(await q.evaluate(() => (document.querySelector('#view .stats .stat') || {}).textContent || '')));
  await q.evaluate(() => { ST.checkWho = ''; go('admin'); }); await q.waitForTimeout(700);
  ok('이용 현황 표에서 할일·가망건 칸 빠짐', await q.evaluate(() => !/할일 완료|가망건|밀린 연락/.test(document.getElementById('view').textContent)));
  await q.screenshot({ path: dir + '/s_admin.png', fullPage: true });
  const m = await b.newPage({ viewport: { width: 390, height: 844 } }); m.on('pageerror', e => { bad++; log.push('PAGEERR(mobile) ' + e.message); });
  await m.goto('file://' + dir + '/board_a.html'); await m.waitForTimeout(900);
  for (const t of ['check', 'plan']) { await m.evaluate(t => { closeModal(); go(t); }, t); await m.waitForTimeout(700);
    const ov = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok('휴대폰 ' + t + ' 가로 넘침 없음', ov <= 0, ov + 'px'); }
  ok('휴대폰 아래 탭', await m.evaluate(() => [...document.querySelectorAll('#tabbar button')].map(b => b.textContent.replace(/\d+/g, '')).join('|')) === '점검|실적|액션플랜|공지|더보기');
  await m.screenshot({ path: dir + '/s_check_mobile.png' });
  console.log(log.join('\n')); console.log(bad ? '\n실패 ' + bad + '건' : '\n모두 통과'); await b.close(); process.exit(bad ? 1 : 0);
})();
