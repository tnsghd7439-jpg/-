// 자동 배포기(naver_board/deployer/Deployer.gs) 점검: 가짜 구글·GitHub 로 흐름만 확인
//  - 바뀐 게 없으면 아무것도 안 함 / 바뀌면 배포 설정별로 버전을 만들고 각 배포를 올림(설정 유지)
//  - 문법 오류·잘린 파일은 올리지 않고 메일 1번 / 같은 내용은 다시 시도 안 함
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.resolve(__dirname, '..');
const real = { Code: fs.readFileSync(dir + '/Code.gs', 'utf8'), Index: fs.readFileSync(dir + '/Index.html', 'utf8') };
let bad = 0; const ok = (n, c, m) => { if (!c) bad++; console.log((c ? '통과 ' : '실패 ') + n + (m ? ' · ' + m : '')); };

function world(repo) {
  const st = { props: {}, mails: [], triggers: [], calls: [], versions: 7,
    files: [{ name: 'appsscript', type: 'JSON', source: JSON.stringify({ timeZone: 'Asia/Seoul', webapp: { access: 'DOMAIN', executeAs: 'USER_DEPLOYING' } }) },
      { name: 'Code', type: 'SERVER_JS', source: 'old', lastModifyUser: { x: 1 } }, { name: 'Index', type: 'HTML', source: 'old' }],
    deps: [{ deploymentId: 'HEAD', deploymentConfig: {}, entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'u0', entryPointConfig: { access: 'MYSELF', executeAs: 'USER_DEPLOYING' } } }] },
      { deploymentId: 'D1', deploymentConfig: { versionNumber: 6, description: '보드용' }, entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'u1', entryPointConfig: { access: 'DOMAIN', executeAs: 'USER_DEPLOYING' } } }] },
      { deploymentId: 'D2', deploymentConfig: { versionNumber: 7, description: '외부연결용' }, entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'u2', entryPointConfig: { access: 'ANYONE_ANONYMOUS', executeAs: 'USER_DEPLOYING' } } }] }],
    snap: {} };
  const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)) });
  const ctx = {
    console: { log() {}, error() {} },
    ScriptApp: { getOAuthToken: () => 't', getProjectTriggers: () => st.triggers, deleteTrigger() {}, newTrigger: (f) => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => st.triggers.push({ getHandlerFunction: () => f }) }) }) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in st.props ? st.props[k] : null), setProperty: (k, v) => { st.props[k] = v; }, setProperties: (o) => Object.assign(st.props, o), deleteProperty: (k) => { delete st.props[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    MailApp: { sendEmail: (to, sub, body) => st.mails.push(sub + ' / ' + body) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'lead@example.com' }) },
    Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => [...require('crypto').createHash('sha256').update(s).digest()].map((b) => (b > 127 ? b - 256 : b)), formatDate: () => '11/30 09:00' },
    UrlFetchApp: { fetch: (url, o) => {
      o = o || {};
      if (url.indexOf('api.github.com') >= 0) return res(200, [{ sha: repo.sha }]);
      if (url.indexOf('raw.githubusercontent.com') >= 0) return res(200, url.endsWith('Code.gs') ? repo.Code : repo.Index);
      const p = url.split('/projects/BOARDIDBOARDIDBOARDID12345')[1] || '', m = (o.method || 'get').toLowerCase(), body = o.payload ? JSON.parse(o.payload) : null;
      st.calls.push(m + ' ' + p);
      if (p === '/content' && m === 'get') return res(200, { files: st.files });
      if (p === '/content' && m === 'put') { if (body.files.some((f) => Object.keys(f).sort().join() !== 'name,source,type')) return res(400, { error: { message: 'bad file' } }); st.files = body.files; return res(200, {}); }
      if (p === '/deployments') return res(200, { deployments: st.deps });
      if (p === '/versions') { st.versions++; st.snap[st.versions] = JSON.parse(JSON.stringify(st.files)); return res(200, { versionNumber: st.versions }); }
      if (p.indexOf('/deployments/') === 0 && m === 'put') { const d = st.deps.find((x) => x.deploymentId === p.slice(13)); d.deploymentConfig = body.deploymentConfig;
        d.entryPoints[0].webApp.entryPointConfig = JSON.parse(st.snap[body.deploymentConfig.versionNumber].find((f) => f.name === 'appsscript').source).webapp; return res(200, {}); }
      return res(404, 'x');
    } },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(dir + '/deployer/Deployer.gs', 'utf8').replace(/const BOARD = '[^']*';/, "const BOARD = 'https://script.google.com/u/0/home/projects/BOARDIDBOARDIDBOARDID12345/edit';") + '\nthis.__f = { setup, run, redeploy, status };', ctx);
  return { st, f: ctx.__f };
}

const repo = { sha: 'aaaaaaa1111', Code: real.Code, Index: real.Index };
const w = world(repo);
ok('setup: 접근 확인 + 10분 예약, 원보드는 그대로', /활성 배포 2개/.test(w.f.setup()) && w.st.triggers.length === 1 && w.st.files[1].source === 'old' && !w.st.calls.some((c) => /^(put|post)/.test(c)));
w.f.run();
const cfg = (id) => JSON.stringify(w.st.deps.find((d) => d.deploymentId === id).entryPoints[0].webApp.entryPointConfig);
const ver = (id) => w.st.deps.find((d) => d.deploymentId === id).deploymentConfig.versionNumber;
ok('새 수정 → 원보드 파일 교체', w.st.files.find((f) => f.name === 'Index').source === real.Index && /const BUILD = 'aaaaaaa · 11\/30 09:00';/.test(w.st.files.find((f) => f.name === 'Code').source));
ok('배포 2개가 각각 새 버전으로, 설정은 그대로', ver('D1') === 8 && ver('D2') === 9 && cfg('D1') === '{"access":"DOMAIN","executeAs":"USER_DEPLOYING"}' && cfg('D2') === '{"access":"ANYONE_ANONYMOUS","executeAs":"USER_DEPLOYING"}' && w.st.deps[1].deploymentConfig.description === '보드용', 'v' + ver('D1') + ', v' + ver('D2'));
ok('테스트 배포(HEAD)는 안 건드림', !w.st.deps[0].deploymentConfig.versionNumber);
let n = w.st.calls.length; w.f.run();
ok('바뀐 게 없으면 아무것도 안 함', w.st.calls.length === n);
repo.sha = 'bbbbbbb2222'; n = w.st.calls.length; w.f.run();
ok('알리미·문서만 바뀐 수정은 배포 안 함', w.st.calls.length === n && w.st.props.SEEN === 'bbbbbbb2222');
repo.sha = 'ccccccc3333'; repo.Code = real.Code + '\nfunction broken( {'; w.f.run();
ok('문법 오류는 올리지 않고 메일 1번', ver('D1') === 8 && w.st.mails.length === 1 && /문법 오류/.test(w.st.mails[0]), (w.st.props.LAST || '').slice(25, 70));
w.f.run();
ok('같은 실패는 다시 시도·재알림 안 함', w.st.mails.length === 1);
repo.sha = 'ddddddd4444'; repo.Code = real.Code + '\n// 고침'; w.f.run();
ok('고친 수정이 올라오면 다시 배포', ver('D1') === 10 && ver('D2') === 11 && w.st.mails.length === 1);
repo.sha = 'eeeeeee5555'; repo.Index = '<html>'; w.f.run();
ok('잘린 파일은 올리지 않음', ver('D1') === 10 && w.st.mails.length === 2);
const w2 = world(repo); let err = ''; w2.st.deps = [w2.st.deps[0]]; try { w2.f.setup(); } catch (e) { err = e.message; }
ok('활성 배포가 없으면 setup 이 알려줌', /활성 웹 앱 배포가 없습니다/.test(err));
console.log(bad ? '\n실패 ' + bad + '건' : '\n모두 통과'); process.exit(bad ? 1 : 0);
