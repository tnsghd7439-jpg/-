// 광고세팅서포터(보고서 받기) 점검: 요청 → 수집기에 주는 목록 → 조각 받기 → 화면에서 엑셀 저장, 권한·기간 제한·지우기·시트 읽기·390px 넘침
// 가짜 결과 dev/out/report.json 은 report_test.py 가 만든다.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const dir = path.resolve(process.argv[2]); const b = await chromium.launch(); const log = []; let bad = 0;
  const ok = (name, cond, more) => { if (!cond) bad++; log.push((cond ? '통과 ' : '실패 ') + name + (more ? ' · ' + more : '')); };
  if (!fs.existsSync(dir + '/report.json')) { console.log('실패 가짜 결과 없음(먼저 python3 naver_board/dev/report_test.py)'); process.exit(1); }
  const text = fs.readFileSync(dir + '/report.json', 'utf8');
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
  ok('수집기에 주는 것 = 번호·기간·항목만(이름 없음), 한 번만 가져감', r.q === '1|byDay,cid,from,id,kinds,to|camp,kw' && r.q2 === 0 && r.badTok === 'token', r.q);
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
  await p.close();

  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  m.on('pageerror', e => { bad++; log.push('PAGEERR(mobile) ' + e.message); });
  await m.goto('file://' + dir + '/board_lead.html'); await m.waitForTimeout(900);
  await m.evaluate(() => { closeModal(); update_('설정', '키', '깃허브토큰', { '값': 'github_pat_test' }); MEMO_ = {};
    const day = (n) => { const t = new Date(today_() + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
    api('rptSave', { cid: '3000001', from: day(30), to: day(1), kinds: ['camp', 'kw'] }); go('set'); }); await m.waitForTimeout(600);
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
