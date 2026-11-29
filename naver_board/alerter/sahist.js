// 네이버 검색광고 변경이력 가져오기 — 팀장 알리미만 사용합니다(광고 관리 탭 보고문용).
//
// 변경이력은 공식 API에 없고 광고센터(ads.naver.com) 화면에서만 볼 수 있습니다.
// 그래서 팀장 크롬에 열려 있는 광고센터 탭 안에서, 변경이력 화면이 부르는 것과 같은 "조회"를 실행합니다.
//  - 조회만 합니다. 광고 설정을 바꾸는 요청은 보내지 않습니다.
//  - 탭 안에서 실행하므로 팀장의 로그인 상태가 그대로 쓰입니다. 로그인 정보는 어디에도 저장하지 않습니다.
//  - 파일 다운로드(문자 인증 필요)는 하지 않습니다. 화면 목록과 같은 내용이라 변경자 아이디는 가려진 채로 오고, 원보드로 보내지도 않습니다.
//  - 네이버가 화면 구조를 바꾸면 멈출 수 있습니다. 그때는 원보드 보고문 창의 '변경이력 엑셀 올리기'를 쓰면 됩니다.

const ADS_ORIGIN = 'https://ads.naver.com';
const HIST_DAYS = 7;          // 최근 며칠치를 가져올지
const HIST_EVERY_MIN = 15;    // 광고센터 탭이 열려 있을 때 자동으로 가져오는 간격

const HIST_TARGET = { KEYWORD: '키워드', AD: '소재', ADGROUP: '광고그룹', CAMPAIGN: '캠페인' };

/** 변경이력 조회 결과(이벤트 목록) → 원보드가 쓰는 변경 줄. 원보드 Index.html chParse 가 엑셀에서 만드는 것과 같은 모양 */
function histToChanges(events) {
  const out = [];
  (events || []).forEach((ev) => {
    const type = String(ev.eventType || '');
    if (type.indexOf('ncc.heroes.') !== 0) return;      // 비즈머니 중단·재개 같은 자동 기록은 뺌
    const parts = type.split('.');                       // ncc.heroes.KEYWORD.MODIFY
    const target = HIST_TARGET[parts[2]] || '설정', verb = parts[3] || '';
    const t = new Date(ev['@timestamp'] || 0);
    const date = isNaN(t) ? '' : new Date(t.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
    (ev.objects || []).forEach((o) => {
      const h = (o.data && o.data.heroes) || {};
      const flat = (side) => {
        const f = {};
        Object.keys(side || {}).forEach((k) => {
          let v = side[k];
          if (typeof v === 'string' && /^\s*\{/.test(v)) { try { v = JSON.parse(v); } catch (e) { /* 그대로 */ } }
          if (v && typeof v === 'object' && !Array.isArray(v)) Object.keys(v).forEach((k2) => { f[k2] = v[k2]; });
          else f[k] = v;
        });
        return f;
      };
      const b = flat(h.before), a = flat(h.after);
      const n = (v) => (v === undefined || v === null || v === '' || isNaN(Number(v)) ? null : Number(v));
      const on = (v) => (v === true || v === 'true' ? false : v === false || v === 'false' ? true : null);   // userLock: true = 꺼짐
      let action = '기타', delta = null;
      const bb = n(b.bidAmt), ba = n(a.bidAmt), db = n(b.dailyBudget), da = n(a.dailyBudget), lb = on(b.userLock), la = on(a.userLock);
      if (bb !== null && ba !== null && bb !== ba) { action = ba > bb ? '입찰가 상향' : '입찰가 하향'; delta = [bb, ba]; }
      else if (da !== null && db !== da) { action = (db || 0) < da ? '예산 상향' : '예산 하향'; delta = [db, da]; }
      else if (la !== null && lb !== la) action = la ? 'ON' : 'OFF';
      else if (/CREATE|ADD|REGIST|INSERT/.test(verb)) action = '등록';
      else if (/DELETE|REMOVE/.test(verb)) action = '삭제';
      out.push({ date, campaign: String(h.nccCampaignName || ''), adgroup: String(h.nccAdgroupName || ''), id: String(o.id || ''),
        target, action, delta, kind: target + ' ' + (action === '등록' || action === '삭제' ? action : '변경') });
    });
  });
  return out;
}

/** 광고센터 탭 안에서 실행: 계정마다 변경이력 조회(조회만). accounts = [{ cid, mgr }] */
async function adsHistoryInPage(accounts, since, until) {
  const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  const xsrf = m ? decodeURIComponent(m[1]) : '';
  const events = {}, errors = [];
  for (const a of accounts) {
    try {
      const headers = { accept: 'application/json, text/plain, */*', 'x-accept-language': 'ko', 'x-ad-customer-id': String(a.cid) };
      if (a.mgr) headers.accessmanageraccountno = String(a.mgr);
      if (xsrf) headers['x-xsrf-token'] = xsrf;
      const r = await fetch('/apis/sa/api/histories/_search?serviceId=james-rhodes&since=' + since + '&until=' + until + '&maxRowsPerPage=1000',
        { method: 'POST', credentials: 'same-origin', headers });
      const ct = r.headers.get('content-type') || '';
      if (!r.ok || ct.indexOf('json') < 0) {
        errors.push(r.status);
        if (errors.length >= 3 && !Object.keys(events).length) break;   // 처음부터 계속 막히면 그만(로그인·권한 문제)
      } else {
        const j = await r.json();
        if (j && j.success !== false) events[a.cid] = j.data || []; else errors.push('fail');
      }
    } catch (e) { errors.push('net'); }
    await new Promise((res) => setTimeout(res, 800));   // 광고센터에 부담 주지 않게 조회 사이 간격
  }
  return { events, errors, xsrf: !!xsrf };
}

/**
 * 변경이력을 모아 원보드로 보냅니다.
 * openIfNeeded=false(자동): 광고센터 탭이 이미 열려 있을 때만 조용히 실행. true(버튼): 없으면 뒤에서 열었다 닫음.
 */
async function syncHistory(openIfNeeded) {
  const { connect } = await chrome.storage.local.get('connect');
  if (!connect) throw new Error('연결 코드를 먼저 넣어주세요.');
  const [boardUrl, code] = connect.split('#');
  // 원보드 광고 관리에서 '변경이력 자동 읽기'를 체크한 계정만 읽습니다(목록은 아래에서 원보드에 물어봄)
  let tabs = (await chrome.tabs.query({ url: ADS_ORIGIN + '/*' })).filter((t) => t.status === 'complete');
  let opened = null;
  if (!tabs.length) {
    if (!openIfNeeded) return { skipped: true };
    opened = await chrome.tabs.create({ url: ADS_ORIGIN + '/manage', active: false });
    const t = await waitLoaded(opened.id);
    if (!t.url || !t.url.startsWith(ADS_ORIGIN)) {
      chrome.tabs.remove(opened.id).catch(() => {});
      throw new Error('광고센터 로그인이 필요해요. 크롬에서 광고센터에 로그인한 뒤 다시 눌러주세요.');
    }
    tabs = [t];
  }
  try {
    const r = await fetch(boardUrl + '?api=adAccounts&code=' + encodeURIComponent(code), { redirect: 'follow', cache: 'no-store' });
    const list = JSON.parse(await r.text());
    if (!list.ok) throw new Error(list.error || '원보드에서 내 담당 계정을 받지 못했어요.');
    if (!list.accounts.length) return { accounts: 0, changes: 0, none: true };   // 원보드에서 체크한 계정이 없음
    const today = kstToday();
    const since = Date.parse(shift(today, -(HIST_DAYS - 1)) + 'T00:00:00+09:00'), until = Date.parse(today + 'T23:59:59.999+09:00');
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, world: 'MAIN', func: adsHistoryInPage, args: [list.accounts, since, until] });
    const out = res && res.result;
    if (!out) throw new Error('광고센터 조회 결과가 없어요.');
    const got = Object.keys(out.events);
    if (!got.length) {
      throw new Error(out.errors.some((e) => e === 401 || e === 403)
        ? '광고센터가 조회를 막았어요(' + out.errors[0] + '). 광고센터에 로그인돼 있는지 확인해 주세요.' + (out.xsrf ? '' : ' (확인값 없음)')
        : '변경이력을 읽지 못했어요(' + (out.errors[0] || '알 수 없음') + '). 네이버 화면이 바뀌었을 수 있어요.');
    }
    const accounts = {}; let n = 0;
    got.forEach((cid) => { accounts[cid] = histToChanges(out.events[cid]); n += accounts[cid].length; });
    const save = await postBoard(boardUrl, { code, saHist: { from: shift(today, -(HIST_DAYS - 1)), to: today, accounts } });
    if (!save.ok) throw new Error(save.error || '원보드 기록에 실패했어요.');
    return { accounts: got.length, failed: list.accounts.length - got.length, changes: n };
  } finally {
    if (opened) chrome.tabs.remove(opened.id).catch(() => {});
  }
}

async function runHistory(manual) {
  let out;
  try {
    const r = await syncHistory(manual);
    if (r.skipped) return r;
    out = Object.assign({ ok: true, at: Date.now() }, r);
  } catch (e) {
    out = { ok: false, at: Date.now(), error: String((e && e.message) || e) };
  }
  await chrome.storage.local.set({ histStatus: out });
  return out;
}

if (typeof module !== 'undefined') module.exports = { histToChanges };
