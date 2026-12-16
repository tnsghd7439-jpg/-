// 광고세팅서포터(보고서 받기) 점검: 요청 → 수집기에 주는 목록 → 조각 받기 → 화면에서 엑셀 저장, 권한·기간 제한·지우기·시트 읽기·390px 넘침
// 가짜 결과 dev/out/report.json 은 report_test.py 가 만든다.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const dir = path.resolve(process.argv[2]); const b = await chromium.launch(); const log = []; let bad = 0;
  const ok = (name, cond, more) => { if (!cond) bad++; log.push((cond ? '통과 ' : '실패 ') + name + (more ? ' · ' + more : '')); };
  if (!fs.existsSync(dir + '/report.json')) { console.log('실패 가짜 결과 없음(먼저 python3 naver_board/dev/report_test.py)'); process.exit(1); }
  const text = fs.readFileSync(dir + '/report.json', 'utf8');
  const stext = fs.readFileSync(dir + '/struct.json', 'utf8');
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  p.on('pageerror', e => { bad++; log.push('PAGEERR ' + e.message); });
  await p.goto('file://' + dir + '/board_lead.html'); await p.waitForTimeout(900);

  const r = await p.evaluate((text) => {
    const L = 'lead@mymp.co.kr', A = 'a@mymp.co.kr', tok = settings_()['수집토큰'], out = {};
    const post = (b) => JSON.parse(doPost({ postData: { contents: JSON.stringify(b) } }).text);
    const run = (u, a, pl) => { window.__USER = u; MEMO_ = {}; return JSON.parse(api(a, pl || {})); };
    const jobs = (t) => JSON.parse(doGet({ parameter: { api: 'rptJobs', token: t } }).text);
    const day = (n) => { const t = new Date(today_() + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
    out.tabLead = JSON.parse(api('bootstrap', {})).data.tabs.some(t => t.id === 'set');
    out.tabMember = run(A, 'bootstrap').data.tabs.some(t => t.id === 'set');
    out.memberErr = run(A, 'rptList').error || '';
    update_('설정', '키', '깃허브토큰', { '값': '' }); MEMO_ = {};
    out.noToken = run(L, 'rptSave', { cid: '3000001', from: day(7), to: day(1), kinds: ['camp'] }).error || '';
    update_('설정', '키', '깃허브토큰', { '값': 'github_pat_test' }); MEMO_ = {};
    window.__USER = L; MEMO_ = {}; window.__CALLS = 0; const l = JSON.parse(api('rptList', {})).data; out.reads = window.__CALLS;
    out.accounts = l.accounts.length; out.ready = l.ready;
    out.eToday = run(L, 'rptSave', { cid: '3000001', from: day(3), to: day(0), kinds: ['camp'] }).error || '';
    out.eLong = run(L, 'rptSave', { cid: '3000001', from: day(120), to: day(1), kinds: ['camp'] }).error || '';
    out.eKind = run(L, 'rptSave', { cid: '3000001', from: day(7), to: day(1), kinds: ['nope'] }).error || '';
    out.eCid = run(L, 'rptSave', { cid: '999', from: day(7), to: day(1), kinds: ['camp'] }).error || '';
    window.__FETCH.length = 0;
    const s = run(L, 'rptSave', { cid: '3000001', from: day(30), to: day(1), kinds: ['camp', 'kw', 'nope', 'camp'], byDay: true });
    out.saved = !!(s.data && s.data.id); out.kick = window.__FETCH.filter(f => /board-report\.yml\/dispatches$/.test(f.url)).length;
    const id = s.data.id;
    out.badTok = jobs('x').error;
    const q = jobs(tok); out.q = q.jobs.length + '|' + Object.keys(q.jobs[0]).sort().join(',') + '|' + q.jobs[0].kinds.join(',');
    out.q2 = jobs(tok).jobs.length;
    out.early = run(L, 'rptFile', { id: id, n: 0 }).error || '';
    const lc = (window.__USER = L, JSON.parse(api('alertCode', {})).data.code);
    out.viaLead = JSON.stringify(post({ code: lc, report: { id: id, n: 0, text: 'x' } }));
    const cut = Math.floor(text.length / 2);
    out.p0 = post({ token: tok, report: { id: id, n: 0, text: text.slice(0, cut) } }).part; out.p1 = post({ token: tok, report: { id: id, n: 1, text: text.slice(cut) } }).part;
    out.unknown = post({ token: tok, report: { id: 'zzz', n: 0, text: 'x' } }).error || '';
    post({ token: tok, report: { id: id, done: true, parts: 2, rows: 40, sheets: 15, failed: 0 } });
    const j = run(L, 'rptList').data.jobs[0]; out.job = j.status + '|' + j.parts + '|' + j.rows + '|' + j.name;
    out.file = run(L, 'rptFile', { id: id, n: 0 }).data + run(L, 'rptFile', { id: id, n: 1 }).data === text;
    update_('설정', '키', '세팅서포터_대상', { '값': '전체' }); MEMO_ = {};
    out.open = run(A, 'bootstrap').data.tabs.some(t => t.id === 'set') + '|' + run(A, 'rptList').data.jobs.length + '|' + (run(A, 'rptFile', { id: id, n: 0 }).error || '') + '|' + (run(A, 'rptSave', { cid: '3000001', from: day(7), to: day(1), kinds: ['camp'] }).error || '') + '|' + (run(A, 'rptDelete', { id: id }).error || '');
    const f = run(L, 'rptSave', { cid: '3000002', from: day(1), to: day(1), kinds: ['camp'] }).data.id; jobs(tok);
    post({ token: tok, report: { id: f, fail: '네이버 응답 없음' } });
    const fj = run(L, 'rptList').data.jobs[0]; out.fail = fj.status + '|' + fj.error;
    out.del = run(L, 'rptDelete', { id: f }).data + '|' + run(L, 'rptList').data.jobs.length;
    update_('설정', '키', '세팅서포터_대상', { '값': '팀장' }); MEMO_ = {}; window.__USER = L;
    return out;
  }, text);
  ok('탭: 팀장에게만(설정 기본 팀장) · 팀원 요청 차단', r.tabLead && !r.tabMember && /시험 운영/.test(r.memberErr), r.memberErr);
  ok('깃허브토큰 없으면 안내', /깃허브토큰/.test(r.noToken), r.noToken);
  ok('목록 시트 읽기 ' + r.reads + '번(2번 이하) · 계정 ' + r.accounts + '개', r.reads <= 2 && r.accounts > 0 && r.ready);
  ok('기간·항목·계정 확인', /어제까지/.test(r.eToday) && /93일/.test(r.eLong) && /하나 이상/.test(r.eKind) && /내 담당 계정이 아니/.test(r.eCid), [r.eToday, r.eLong, r.eKind, r.eCid].join(' / '));
  ok('요청하면 수집기를 부름', r.saved && r.kick === 1, 'dispatch ' + r.kick);
  ok('수집기에 주는 것 = 번호·기간·항목만(이름 없음), 한 번만 가져감', r.q === '1|byDay,cid,from,id,kinds,to,type|camp,kw' && r.q2 === 0 && r.badTok === 'token', r.q);
  ok('다 되기 전에는 못 받음 · 조각 저장은 수집토큰으로만', /아직 다 만들어지지/.test(r.early) && !/"part"/.test(r.viaLead) && r.p0 === 0 && r.p1 === 1 && /모르는 요청/.test(r.unknown), r.viaLead);
  ok('끝나면 상태·줄 수', /^done\|2\|40\|/.test(r.job), r.job);
  ok('조각을 붙이면 원래 내용', r.file);
  ok("설정 '전체': 팀원도 탭이 보이지만 남의 보고서·남의 계정은 못 씀", /^true\|0\|보고서를 찾을 수 없습니다\.\|내 담당 계정이 아니.*\|보고서를 찾을 수 없습니다\.$/.test(r.open), r.open);
  ok('실패 사유 표시 · 지우기', r.fail === 'fail|네이버 응답 없음' && r.del === 'true|1', r.fail + ' / ' + r.del);

  await p.evaluate(() => { closeModal(); go('set'); window.__NAMES = []; const w = XLSX.writeFile; XLSX.writeFile = function (wb, n) { window.__NAMES.push(n); return w.apply(this, arguments); }; }); await p.waitForTimeout(600);
  const v = await p.evaluate(() => { const t = document.getElementById('view').textContent; return { t, checks: document.querySelectorAll('#view .set-grid input').length, chips: [].map.call(document.querySelectorAll('#view .chips .chip'), c => c.textContent + (c.classList.contains('on') ? '*' : '')).join(' '), nav: !!document.querySelector('#nav button.on, .nav button.on') }; });
  ok('화면: 계정·기간 칩·항목 20칸', v.checks === 20 && /지난 30일\*/.test(v.chips) && /보고서 받기/.test(v.t) && !/undefined|NaN/.test(v.t), v.chips + ' / ' + v.checks);
  ok('만든 보고서 목록: 엑셀 받기 버튼', await p.evaluate(() => /지난30일/.test(document.getElementById('rp_jobs').textContent) && !!document.querySelector('#rp_jobs button.pri')));
  await p.screenshot({ path: dir + '/set.png', fullPage: true });
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('#rp_jobs button.pri')]);
  await p.waitForTimeout(300); const fname = await p.evaluate(() => window.__NAMES[0] || '');   // 파일로 연 시험 화면은 저장 이름이 'download'로 나와 저장 함수에 넘긴 이름을 본다
  ok('엑셀 저장: 파일 이름 = 네이버SA_계정_기간', /^네이버SA_.+_지난30일\.xlsx$/.test(fname), fname);
  if (dl) {
    const f = dir + '/set_download.xlsx'; await dl.saveAs(f);
    const sheets = await p.evaluate(async (b64) => { const wb = XLSX.read(b64, { type: 'base64' }); const kw = XLSX.utils.sheet_to_json(wb.Sheets['키워드'], { header: 1 }); return { names: wb.SheetNames, kw0: kw[0], kw1: kw[1], info: XLSX.utils.sheet_to_json(wb.Sheets['안내'], { header: 1 })[0] }; }, fs.readFileSync(f).toString('base64'));
    ok('엑셀 안: 안내 + 항목별 시트, 첫 줄은 칸 제목', sheets.names[0] === '안내' && sheets.names.length === 16 && sheets.kw0[3] === '키워드' && sheets.kw1[3] === '운동화' && sheets.info[0] === '계정', sheets.names.join(','));
  }
  // 계정 찾기: 담당자 칩·검색이 두 계정 목록을 같이 줄인다
  {
    const cnt = () => p.evaluate(() => document.querySelectorAll('#rp_acc option').length - 1);
    const all = await cnt(); const chips = await p.evaluate(() => [].map.call(document.querySelectorAll('#set_find .chip'), (b) => b.textContent));
    ok('계정 찾기: 담당자 칩이 보인다(팀장)', chips.length >= 3 && /^전체/.test(chips[0]), chips.join(' | '));
    await p.click('#set_find .chip[data-own] >> nth=0'); await p.waitForTimeout(200);
    const own = await p.evaluate(() => ({ n: document.querySelectorAll('#rp_acc option').length - 1, who: SETS.own, bad: setAccs().filter((a) => a.owner.split('·').indexOf(SETS.own) < 0).length, fm: document.querySelectorAll('#fm_acc option').length - 1 }));
    ok('담당자 칩: 그 담당자 계정만(보고서·양식 둘 다)', own.n > 0 && own.n < all && own.bad === 0 && own.fm === own.n, JSON.stringify(own) + ' / 전체 ' + all);
    await p.click('#set_find .chip >> nth=0'); await p.fill('#set_q', '3000001'); await p.waitForTimeout(200);
    const one = await p.evaluate(() => ({ n: setAccs().length, cid: SETS.cid, sel: document.getElementById('rp_acc').value, focus: document.activeElement.id, txt: document.getElementById('set_n').textContent }));
    ok('번호로 찾기: 하나만 남으면 바로 고르고 입력 칸은 그대로', one.n === 1 && one.sel === '3000001' && one.focus === 'set_q', JSON.stringify(one));
    await p.fill('#set_q', '없는계정zz'); await p.waitForTimeout(150);
    ok('없는 이름: 고른 계정은 남고 안내가 보인다', await p.evaluate(() => /찾는 계정이 없어요/.test(document.getElementById('rp_acc').options[0].textContent) && document.getElementById('rp_acc').value === '3000001'));
    await p.fill('#set_q', ''); await p.waitForTimeout(150);
    ok('하나만 남으면 양식 쪽 계정도 같이 고름', await p.evaluate(() => FM.cid === '3000001')); await p.evaluate(() => fmAcc(''));
    ok('지우면 전체로 돌아온다', (await cnt()) === all, String(await cnt()));
  }
  // 새로 요청 → 만드는 중 → 끝나면 알아서 저장
  await p.selectOption('#rp_acc', '3000001'); await p.click('button.chip:has-text("지난 7일")'); await p.waitForTimeout(300);
  await p.click('#rp_go'); await p.waitForTimeout(700);
  ok('요청 직후: 만드는 중 표시', await p.evaluate(() => /만드는 중/.test(document.getElementById('rp_jobs').textContent)));
  const auto = p.waitForEvent('download', { timeout: 9000 }).catch(() => null);
  await p.evaluate((text) => { const tok = settings_()['수집토큰']; const q = JSON.parse(doGet({ parameter: { api: 'rptJobs', token: tok } }).text).jobs[0];
    const post = (b) => doPost({ postData: { contents: JSON.stringify(b) } }); post({ token: tok, report: { id: q.id, n: 0, text: text } }); post({ token: tok, report: { id: q.id, done: true, parts: 1, rows: 40 } }); rptPoll(); }, text);
  const a = await auto;
  const an = await p.evaluate(() => window.__NAMES[1] || '');
  ok('다 되면 알아서 저장(지난7일)', !!a && /^네이버SA_.+_지난7일\.xlsx$/.test(an), an || '저장 안 됨');
  await p.click('button.chip:has-text("직접 고르기")'); await p.waitForTimeout(300);
  ok('직접 고르기: 날짜 칸 2개(어제까지)', await p.evaluate(() => !!document.getElementById('rp_from') && !!document.getElementById('rp_to') && document.getElementById('rp_to').max < B.today));

  // ── 대량 등록 양식 만들기
  const f = await p.evaluate(() => {
    const L = 'lead@mymp.co.kr', A = 'a@mymp.co.kr', out = {};
    const run = (u, a, pl) => { window.__USER = u; MEMO_ = {}; return JSON.parse(api(a, pl || {})); };
    const dec = (b64) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    const G = 'grp-a001-02-000000000000021', N = 'nad-a001-02-000000000000210';
    const a = run(L, 'setFileMake', { kind: 'promoAdd', rows: [[G, '무료배송', '오늘 주문, 내일 도착'], [G, '쿠폰', '']] }); out.cs = window.__CHARSET;
    const t = dec(a.data.b64).split('\r\n'); out.add = t.length + '|' + t[5] + '|' + t[6] + '|' + t[7] + '|' + (t[8] === '');
    const d = dec(run(L, 'setFileMake', { kind: 'promoDel', rows: [[G]] }).data.b64).split('\r\n'); out.del = d[5] + '|' + d[6];
    const e = dec(run(L, 'setFileMake', { kind: 'extraAdd', rows: [[N]] }).data.b64).split('\r\n'); out.extra = e.length + '|' + e[2] + '|' + e[5] + '|' + e[6];
    const h = dec(run(L, 'setFileMake', { kind: 'headAdd', rows: [['grp-a001-01-000000000000011', '', '', '위치 1에만 노출 가능', '내일도착! 평점 4.9 제품']] }).data.b64); out.head = h; out.headCs = window.__CHARSET;
    out.e1 = run(L, 'setFileMake', { kind: 'promoAdd', rows: [[G, '열한글자가넘는홍보문구', '']] }).error || '';
    out.e2 = run(L, 'setFileMake', { kind: 'promoAdd', rows: [['=cmd', '문구', '']] }).error || '';
    out.e3 = run(L, 'setFileMake', { kind: 'headAdd', rows: [[G, '', '', '아무 위치', '제목']] }).error || '';
    out.e4 = run(L, 'setFileMake', { kind: 'extraAdd', rows: [[G]] }).error || '';
    out.e5 = run(L, 'setFileMake', { kind: 'promoDel', rows: [] }).error || '';
    out.member = (run(A, 'setFileMake', { kind: 'promoDel', rows: [[G]] }).error || '') + '|' + (run(A, 'setGroupsSave', { cid: '3000001' }).error || '');
    out.badCid = run(L, 'setGroupsSave', { cid: '999' }).error || '';
    window.__USER = L; return out;
  });
  ok('홍보문구 등록 양식: 머리말 6줄 + 7행부터 내용, 쉼표는 따옴표', f.cs === 'MS949' && f.add === '9|광고그룹ID(필수),추가 홍보문구1(필수/10자),추가 홍보문구2(선택/30자)|grp-a001-02-000000000000021,무료배송,"오늘 주문, 내일 도착"|grp-a001-02-000000000000021,쿠폰,|true', f.add);
  ok('홍보문구 삭제 양식', f.del === '광고그룹 또는 소재 ID (필수)|grp-a001-02-000000000000021', f.del);
  ok('부가정보 등록 양식(셋째 줄 빈 줄 유지)', f.extra === '8||소재ID(필수)|nad-a001-02-000000000000210', f.extra);
  ok('추가제목 등록 양식: 첫 줄 칸 제목, 처리결과·기간 빈칸', f.headCs === 'UTF-8' && f.head === '﻿처리결과,광고그룹ID,기간 시작일,기간 종료일,노출 가능 위치 지정,추가 제목\n,grp-a001-01-000000000000011,,,위치 1에만 노출 가능,내일도착! 평점 4.9 제품\n', JSON.stringify(f.head));
  ok('잘못된 내용은 막음(글자 수·번호 모양·위치·빈 파일)', /1~10자/.test(f.e1) && /광고그룹 번호가 아닙니다/.test(f.e2) && /노출 위치/.test(f.e3) && /소재 번호가 아닙니다/.test(f.e4) && /넣을 내용이 없어요/.test(f.e5), [f.e1, f.e2, f.e3, f.e4, f.e5].join(' / '));
  ok('팀원(시험 중)·남의 계정 차단', /시험 운영.*\|.*시험 운영/.test(f.member) && /내 담당 계정이 아니/.test(f.badCid), f.member);

  await p.evaluate(() => { window.__SAVED = []; const o = fmSave; fmSave = function (n, b) { window.__SAVED.push([n, new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0)))]); }; go('set'); }); await p.waitForTimeout(600);
  ok('양식 만들기 칸: 계정을 고르기 전에는 버튼 꺼짐', await p.evaluate(() => { const b = document.querySelector('#fm_box button'); return /광고그룹 불러오기/.test(b.textContent) && b.disabled; }));
  await p.selectOption('#fm_acc', '3000001'); await p.waitForTimeout(200);
  await p.click('#fm_box button:has-text("광고그룹 불러오기")'); await p.waitForTimeout(700);
  ok('불러오는 중 표시 · 만든 보고서 목록에는 안 섞임', await p.evaluate(() => /불러오는 중/.test(document.getElementById('fm_box').textContent) && !/항목 1개/.test(document.getElementById('rp_jobs').textContent)));
  await p.evaluate((stext) => { const tok = settings_()['수집토큰']; const q = JSON.parse(doGet({ parameter: { api: 'rptJobs', token: tok } }).text).jobs[0]; window.__Q = q.type + '|' + q.kinds.join(',');
    const post = (b) => doPost({ postData: { contents: JSON.stringify(b) } }); post({ token: tok, report: { id: q.id, n: 0, text: stext } }); post({ token: tok, report: { id: q.id, done: true, parts: 1, rows: 4 } }); rptPoll(); }, stext);
  await p.waitForTimeout(900);
  const g1 = await p.evaluate(() => ({ q: window.__Q, rows: document.querySelectorAll('#fm_tbl tr[data-q]').length, t: document.getElementById('fm_box').textContent }));
  ok('수집기에 type=struct 로 전달 · 쇼핑 광고그룹 2개 표시', g1.q === 'struct|struct' && g1.rows === 2 && /쇼핑검색 광고그룹 2개 중 0개 선택/.test(g1.t), g1.q + ' ' + g1.rows);
  ok('광고그룹 표에 캠페인 유형 표시 · 유형별 개수 안내', await p.evaluate(() => { const r = document.querySelector('#fm_tbl tr[data-q] td:nth-child(2)'); return r && r.textContent === '쇼핑검색' && /쇼핑검색 \d+개 · 파워링크 \d+개/.test(document.getElementById('fm_types').textContent); }));
  ok('아무것도 안 고르면 삭제용 버튼 꺼짐', await p.evaluate(() => document.getElementById('fm_del').disabled));
  await p.click('#fm_tbl tr[data-q] input[type=checkbox] >> nth=0'); await p.waitForTimeout(100);
  await p.click('#fm_del'); await p.waitForTimeout(400);
  ok('삭제만: 문구 없이 체크한 그룹으로 삭제용 파일', await p.evaluate(() => { const x = window.__SAVED.pop() || ['', '']; return /_홍보문구_삭제\.csv$/.test(x[0]) && /^grp-[^;]+;$/.test(x[1].split('\r\n').slice(6).join(';')) && /1개 그룹/.test(document.getElementById('fm_del').textContent); }));
  await p.fill('#fm_a', '무료배송'); await p.click('#fm_tbl tr[data-q] input[type=checkbox] >> nth=1'); await p.waitForTimeout(100);
  ok('체크를 바꿔도 적던 문구가 남는다', (await p.inputValue('#fm_a')) === '무료배송');
  await p.click('#fm_tbl tr[data-q] input[type=checkbox] >> nth=1'); await p.waitForTimeout(100);
  await p.fill('#fm_a', '무료배송'); await p.fill('#fm_b', '첫 구매 10% 할인'); await p.click('button:has-text("선택한 그룹에 넣기")'); await p.waitForTimeout(150);
  await p.click('#fm_tbl tr[data-q] input[type=checkbox] >> nth=1'); await p.waitForTimeout(100);
  await p.fill('#fm_a', '당일출고'); await p.click('button:has-text("선택한 그룹에 넣기")'); await p.waitForTimeout(150);
  // 줄에서 바로 적기 · 캠페인 단위 선택
  await p.fill('#fm_tbl tr[data-q] .fm-in input >> nth=1', '바로적은문구2'); await p.waitForTimeout(100);
  ok('줄에서 바로 적기: 다시 그리지 않고 저장(적는 자리 유지) · 문구1 없으면 개수에 안 들어감', await p.evaluate(() => { const g = fmGroups()[0][0]; return FM.promo[g][1] === '바로적은문구2' && FM.promo[g][0] === '무료배송' && document.activeElement.closest('.fm-in') && document.getElementById('fm_n').textContent === '2'; }));
  await p.fill('#fm_tbl tr[data-q] .fm-in input >> nth=1', '첫 구매 10% 할인');
  { const r = await p.evaluate(() => { const c = fmGroups()[0][2]; fmCamp(c); const n1 = fmPicked().length, want = fmGroups().filter((g) => g[2] === c).length; fmCamp(c); return [n1, want, fmPicked().length]; });
    ok('캠페인 이름 누르기: 그 캠페인 그룹 전체 선택·해제', r[0] === r[1] && r[0] > 0 && r[2] === 0, r.join('|')); }
  await p.screenshot({ path: dir + '/set_form.png', fullPage: true });
  await p.click('button:has-text("① 삭제용 파일")'); await p.waitForTimeout(400); await p.click('button:has-text("② 등록용 파일")'); await p.waitForTimeout(400);
  const s1 = await p.evaluate(() => window.__SAVED.map(x => x[0] + '>' + x[1].split('\r\n').slice(6).join(';')));
  ok('그룹마다 다른 홍보문구 → 삭제용·등록용 파일', s1.length === 2 && /^네이버SA_.+_홍보문구_삭제\.csv>grp-[^;]+1;grp-[^;]+2;$/.test(s1[0]) && /_홍보문구_등록\.csv>grp-[^,]+,무료배송,첫 구매 10% 할인;grp-[^,]+,당일출고,;$/.test(s1[1]), s1.join(' // '));
  // 보관이 지워진 목록은 한 번만 시도하고 멈춘다(되풀이 요청 금지)
  const loop = await p.evaluate(async () => { const keep = { st: FM.st, id: FM.stId }; let n = 0; const o = net; net = function (a) { if (a === 'rptFile') { n++; return Promise.reject(new Error('보관 기간이 지나 지워졌어요')); } return o.apply(this, arguments); };
    FM.st = null; FM.stId = ''; FM.seen = ''; fmSync(); await new Promise(r => setTimeout(r, 400)); fmSync(); await new Promise(r => setTimeout(r, 300));
    const t = document.getElementById('fm_box').textContent; net = o; FM.bad = ''; FM.st = keep.st; FM.stId = keep.id; FM.seen = ''; fmSync(); return n + '|' + /열지 못했어요/.test(t); });
  ok('목록을 못 열면 한 번만 시도하고 안내', loop === '1|true', loop);
  await p.click('button.chip:has-text("쇼핑 부가정보")'); await p.waitForTimeout(150);
  await p.click('button:has-text("전체 선택")'); await p.waitForTimeout(150); await p.click('#fm_box button:has-text("등록용 파일")'); await p.waitForTimeout(400);
  const s2 = await p.evaluate(() => { const x = window.__SAVED[2]; return x[0] + '>' + x[1].split('\r\n').slice(6).filter(String).length; });
  ok('부가정보: 고른 그룹의 소재 번호 전부', /_부가정보_등록\.csv>6$/.test(s2), s2);
  await p.click('button.chip:has-text("파워링크 추가제목")'); await p.waitForTimeout(150);
  await p.click('button:has-text("전체 선택")'); await p.waitForTimeout(100);
  await p.fill('#fm_a', '내일도착! 평점 4.9'); await p.selectOption('#fm_pos', '위치 2에만 노출 가능'); await p.click('button:has-text("선택한 그룹에 추가")'); await p.waitForTimeout(150);
  await p.click('#fm_tbl tr[data-q] input[type=checkbox] >> nth=0'); await p.fill('#fm_a', '온도 유지기능'); await p.click('button:has-text("선택한 그룹에 추가")'); await p.waitForTimeout(150);
  await p.click('#fm_box button:has-text("등록용 파일")'); await p.waitForTimeout(400);
  const s3 = await p.evaluate(() => { const x = window.__SAVED[3]; return x[0] + '>' + x[1].split('\n').slice(1).filter(String).map(l => l.split(',').slice(4).join(',')).join(';'); });
  ok('추가제목: 한 그룹에 여러 개, 위치 지정', /_추가제목_등록\.csv>위치 2에만 노출 가능,내일도착! 평점 4.9;모든 위치에 노출 가능,온도 유지기능;위치 2에만 노출 가능,내일도착! 평점 4.9$/.test(s3), s3);
  await p.close();

  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  m.on('pageerror', e => { bad++; log.push('PAGEERR(mobile) ' + e.message); });
  await m.goto('file://' + dir + '/board_lead.html'); await m.waitForTimeout(900);
  await m.evaluate(() => { closeModal(); update_('설정', '키', '깃허브토큰', { '값': 'github_pat_test' }); MEMO_ = {};
    const day = (n) => { const t = new Date(today_() + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
    api('rptSave', { cid: '3000001', from: day(30), to: day(1), kinds: ['camp', 'kw'] }); go('set'); }); await m.waitForTimeout(600);
  await m.evaluate((stext) => { FM.cid = '3000001'; FM.st = JSON.parse(stext).struct; FM.stId = 'x'; FM.promo[FM.st.groups[2][0]] = ['무료배송', '첫 구매 10% 할인 쿠폰 증정 이벤트 진행 중']; fmDraw(); }, stext); await m.waitForTimeout(200);
  const ov = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('휴대폰 가로 넘침 없음', ov <= 0, ov + 'px');
  await m.screenshot({ path: dir + '/set_mobile.png', fullPage: true });
  await m.close();
  const a2 = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await a2.goto('file://' + dir + '/board_a.html'); await a2.waitForTimeout(900);
  ok('팀원 화면: 메뉴에 광고세팅서포터 없음(시험 중)', await a2.evaluate(() => { const t = [].map.call(document.querySelectorAll('.nav-item'), x => x.textContent).join('|'); return t.length > 10 && !/세팅서포터/.test(t); }));
  await a2.close();
  console.log(log.join('\n')); console.log(bad ? '실패 ' + bad + '건' : '모두 통과');
  await b.close(); process.exit(bad ? 1 : 0);
})();
