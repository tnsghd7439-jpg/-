/**
 * 원보드 자동 배포기 — 원보드와 별도의 앱스 스크립트 프로젝트에 한 번만 넣어 둡니다(팀장 계정).
 *
 * 하는 일: 10분마다 GitHub 기본 브랜치의 naver_board/Code.gs · Index.html 이 바뀌었는지 보고,
 * 바뀌었으면 원보드 프로젝트에 덮어쓴 뒤 활성 배포(보드용·외부연결용)를 각각 새 버전으로 올립니다.
 * 손으로 하던 "붙여넣기 → 연필 → 새 버전 → 배포"와 같은 일입니다. 배포 주소는 바뀌지 않습니다.
 *
 * 안전장치
 *  - 새 Code.gs 가 문법 오류면 올리지 않습니다. 파일이 비정상적으로 작아도 올리지 않습니다.
 *  - 배포마다 원래 설정(실행 사용자·액세스 권한)을 그대로 지킵니다.
 *  - 실패하면 팀장 메일로 한 번 알리고, 같은 내용은 다시 시도하지 않습니다(새 수정이 올라오면 다시 시도).
 *  - 원보드와 다른 프로젝트라서, 원보드 코드가 잘못돼도 배포기는 멈추지 않습니다.
 *
 * 설치: README 의 '자동 배포' 를 보세요. 고칠 곳 없이 그대로 붙여넣고 setup 을 한 번 실행하면 끝입니다.
 */
const BOARD = 'https://script.google.com/u/0/home/projects/1Hl5Nfk7KpMyP6MYRJSr1VCzgtulbZaz3sMEnwLDW_ECeIhZ1hqFyfRBa/edit';   // 원보드 앱스 스크립트 편집기 주소
const REPO = 'tnsghd7439-jpg/-';
const BRANCH = 'claude/intranet-weekly-data-collection-dbpzld';
const FILES = { Code: 'naver_board/Code.gs', Index: 'naver_board/Index.html' };   // 원보드 파일 이름 → 저장소 경로
const API = 'https://script.googleapis.com/v1/projects/';

function boardId_() {
  const m = /projects\/([\w-]{20,})/.exec(BOARD) || /^([\w-]{20,})$/.exec(BOARD.trim());
  if (!m) throw new Error("맨 위 BOARD 에 원보드 편집기 주소(https://script.google.com/.../projects/…/edit)를 붙여넣어 주세요.");
  return m[1];
}

function call_(method, path, body) {
  const r = UrlFetchApp.fetch(API + boardId_() + path, {
    method: method, muteHttpExceptions: true, contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: body ? JSON.stringify(body) : undefined,
  });
  const code = r.getResponseCode(), text = r.getContentText();
  if (code >= 300) {
    let msg = text.slice(0, 300);
    try { msg = JSON.parse(text).error.message; } catch (e) { /* 그대로 */ }
    // 구글이 보낸 원문을 그대로 보여 줍니다(설정을 켠 직후 몇 분은 같은 오류가 날 수 있고, 원인이 다른 경우도 있어서)
    if (code === 403 && /Apps Script API/.test(msg)) msg = 'Apps Script API 사용이 막혀 있습니다. 구글 원문 → ' + msg;
    throw new Error(method + ' ' + (path || '/') + ' 실패(' + code + '): ' + msg);
  }
  return text ? JSON.parse(text) : {};
}

/** 활성 웹 앱 배포(버전이 붙은 것). '테스트 배포(HEAD)'는 뺍니다 */
function deployments_() {
  return (call_('get', '/deployments').deployments || []).filter(function (d) {
    return d.deploymentConfig && d.deploymentConfig.versionNumber && (d.entryPoints || []).some(function (e) { return e.entryPointType === 'WEB_APP'; });
  }).map(function (d) {
    const w = d.entryPoints.filter(function (e) { return e.entryPointType === 'WEB_APP'; })[0].webApp;
    return { id: d.deploymentId, version: d.deploymentConfig.versionNumber, desc: d.deploymentConfig.description || '', config: w.entryPointConfig, url: w.url };
  });
}

/** 처음 한 번 실행: 접근이 되는지 확인하고 10분 예약을 겁니다. 원보드는 건드리지 않습니다. */
function setup() {
  const files = call_('get', '/content').files || [];
  const names = files.map(function (f) { return f.name; });
  Object.keys(FILES).forEach(function (n) { if (names.indexOf(n) < 0) throw new Error("원보드 프로젝트에 '" + n + "' 파일이 없습니다. BOARD 주소가 원보드가 맞는지 확인해 주세요."); });
  const deps = deployments_();
  if (!deps.length) throw new Error('원보드에 활성 웹 앱 배포가 없습니다.');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'run') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('run').timeBased().everyMinutes(10).create();
  const msg = '준비 완료 · 원보드 파일 ' + names.join(', ') + ' · 활성 배포 ' + deps.length + '개(' + deps.map(function (d) { return d.config.access + ' v' + d.version; }).join(', ') + ') · 10분마다 확인합니다.';
  console.log(msg);
  return msg;
}

/** 10분마다: 저장소가 바뀌었으면 원보드에 올리고 배포 */
function run() {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const head = JSON.parse(UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/commits?per_page=1&path=naver_board&sha=' + encodeURIComponent(BRANCH),
      { headers: { Accept: 'application/vnd.github+json' }, muteHttpExceptions: true }).getContentText());
    const sha = head && head[0] && head[0].sha;
    if (!sha || sha === props.getProperty('SEEN')) return;       // 새 수정 없음(또는 GitHub 응답 없음 → 다음에 다시)
    const src = {};
    Object.keys(FILES).forEach(function (n) {
      src[n] = UrlFetchApp.fetch('https://raw.githubusercontent.com/' + REPO + '/' + sha + '/' + FILES[n]).getContentText('UTF-8');
    });
    const hash = digest_(src.Code + '\u0000' + src.Index);
    if (hash === props.getProperty('DEPLOYED')) { props.setProperty('SEEN', sha); return; }   // 알리미·문서만 바뀐 수정
    try {
      const n = deploy_(src, sha);
      props.setProperties({ SEEN: sha, DEPLOYED: hash, LAST: new Date().toISOString() + ' ' + sha.slice(0, 7) + ' 배포 ' + n + '개' });
      console.log('배포 완료 ' + sha.slice(0, 7) + ' · ' + n + '개');
    } catch (e) {
      props.setProperties({ SEEN: sha, LAST: new Date().toISOString() + ' ' + sha.slice(0, 7) + ' 실패: ' + e.message });
      console.error(e);
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '[원보드] 자동 배포 실패 (' + sha.slice(0, 7) + ')',
        '원보드 자동 배포가 실패했습니다. 원보드는 이전 상태 그대로입니다.\n\n사유: ' + e.message + '\n\n이 내용을 Claude 에게 그대로 전달해 주세요.');
    }
  } finally { lock.releaseLock(); }
}

function digest_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/** 올리기 전 점검: 문법 오류·잘린 파일이면 올리지 않습니다 */
function check_(src) {
  if (src.Code.length < 20000 || src.Code.indexOf('function doGet') < 0) throw new Error('Code.gs 내용이 이상합니다(너무 짧거나 doGet 없음).');
  if (src.Index.length < 20000 || src.Index.indexOf('</html>') < 0) throw new Error('Index.html 내용이 이상합니다(너무 짧거나 끝이 잘림).');
  try { new Function(src.Code); } catch (e) { throw new Error('Code.gs 문법 오류: ' + e.message); }
}

function deploy_(src, sha) {
  check_(src);
  const stamp = sha.slice(0, 7) + ' · ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM/dd HH:mm');
  src.Code = src.Code.replace("const BUILD = 'dev';", "const BUILD = '" + stamp + "';");
  const deps = deployments_();
  if (!deps.length) throw new Error('활성 웹 앱 배포가 없습니다.');
  const files = call_('get', '/content').files || [];
  const manifest = files.filter(function (f) { return f.name === 'appsscript'; })[0];
  if (!manifest) throw new Error('원보드의 appsscript 파일을 찾지 못했습니다.');
  files.forEach(function (f) { if (src[f.name] !== undefined) f.source = src[f.name]; });
  const clean = function () { return files.map(function (f) { return { name: f.name, type: f.type, source: f.source }; }); };
  // 배포마다 설정(실행 사용자·액세스)이 달라서, 설정이 같은 것끼리 묶어 한 버전씩 만듭니다
  const groups = {};
  deps.forEach(function (d) { const k = JSON.stringify(d.config); (groups[k] = groups[k] || []).push(d); });
  let n = 0;
  Object.keys(groups).forEach(function (k) {
    const m = JSON.parse(manifest.source);
    m.webapp = JSON.parse(k);
    manifest.source = JSON.stringify(m, null, 2);
    call_('put', '/content', { files: clean() });
    const v = call_('post', '/versions', { description: '자동 배포 ' + stamp });
    groups[k].forEach(function (d) {
      call_('put', '/deployments/' + d.id, { deploymentConfig: { scriptId: boardId_(), versionNumber: v.versionNumber, manifestFileName: 'appsscript', description: d.desc } });
      n++;
    });
  });
  return n;
}

/** 지금 바로 한 번 더 올리고 싶을 때(같은 내용이라도 다시): 실행 목록에서 고르세요 */
function redeploy() {
  const p = PropertiesService.getScriptProperties();
  p.deleteProperty('SEEN'); p.deleteProperty('DEPLOYED');
  run();
  return p.getProperty('LAST');
}

/** 마지막 결과 보기 */
function status() { const s = PropertiesService.getScriptProperties().getProperty('LAST') || '아직 배포한 적 없음'; console.log(s); return s; }
