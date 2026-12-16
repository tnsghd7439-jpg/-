// 애드부스트 한도 알림 — 팀장 알리미만 사용합니다(원보드 광고세팅서포터의 '애드부스트 한도 알림').
//
// ADVoost 쇼핑(성과형 디스플레이) 광고비는 공식 API에 없어, 광고센터(ads.naver.com) '전체 캠페인' 화면이 부르는 것과 같은 조회를
// 팀장 크롬의 광고센터 탭 안에서 실행합니다(1시간마다). 광고센터 탭이 없으면 뒤에서 잠깐 열었다 닫습니다.
//  - 기본은 조회만 합니다. 원보드 설정 '애드부스트_자동끄기'가 '켬'일 때만, 한도를 넘은 계정의 켜져 있는 ADVoost 쇼핑 캠페인을 끕니다(화면의 ON/OFF 스위치와 같은 요청).
//  - 다시 켜는 일은 하지 않습니다. ADVoost 쇼핑(GFA_PMAX)이 아닌 캠페인은 건드리지 않습니다.
//  - 로그인 정보는 어디에도 저장하지 않고, 원보드에는 계정 번호·금액·캠페인 개수만 보냅니다.
//  - 네이버가 화면 구조를 바꾸면 멈출 수 있습니다. 멈추면 원보드 화면의 '마지막 확인' 시각이 멈춥니다.

const ADV_EVERY_MIN = 60;

/** 광고센터 탭 안에서 실행. targets = [{ id, no, from, vias[] }] → [{ id, ok, cost, camps, enabled, paused[], offErr, err, via }] */
async function advInPage(targets, today, limit, autoOff) {
  const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  const xsrf = m ? decodeURIComponent(m[1]) : '';
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const call = async (no, via, path, body) => {
    const headers = { accept: 'application/json, text/plain, */*', 'content-type': 'application/json' };
    if (via) headers.accessmanageraccountno = String(via);
    if (xsrf) headers['x-xsrf-token'] = xsrf;
    const r = await fetch('/apis/dashboard/v1/adAccounts/' + no + '/campaigns/' + path, { method: 'POST', credentials: 'same-origin', headers, body: JSON.stringify(body) });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || ct.indexOf('json') < 0) return { status: r.status };
    return { status: 200, json: await r.json() };
  };
  const out = [];
  let blocked = 0;
  for (const t of targets) {
    const row = { id: t.id, ok: false };
    try {
      const vias = (t.vias && t.vias.length ? t.vias : ['']).slice(0, 4);
      let list = null, used = '', last = 0;
      for (const via of vias) {
        const rows = [];
        let page = 1, good = true;
        while (page <= 5) {
          const r = await call(t.no, via, 'search', { startDate: t.from, endDate: today, orderBy: 'campaign.createdAt:desc', pageNumber: page, pageSize: 200 });
          if (r.status !== 200 || !r.json || !Array.isArray(r.json.results)) { good = false; last = r.status; break; }
          rows.push.apply(rows, r.json.results);
          if (!r.json.hasNext) break;
          page++;
        }
        if (good) { list = rows; used = via; break; }
        await wait(300);
      }
      if (!list) { row.err = '조회 ' + (last || '실패'); blocked++; }
      else {
        const pmax = list.filter((x) => x && x.campaign && x.campaign.type === 'GFA_PMAX');
        const micros = pmax.reduce((s, x) => s + Number((x.metrics || {}).grossCostMicros || 0), 0);
        const on = pmax.filter((x) => x.campaign.status === 'ENABLED');
        row.ok = true; row.cost = Math.round(micros / 1e6); row.camps = pmax.length; row.enabled = on.length; row.via = used; row.paused = [];
        blocked = 0;
        if (autoOff && row.cost >= limit && on.length) {
          for (const x of on) {
            const r = await call(t.no, used, 'update', { resources: [{ campaignId: String(x.campaign.campaignId), status: 'PAUSED', adPlatform: x.campaign.adPlatform || 'DA' }], updateMask: 'status' });
            if (r.status === 200) row.paused.push(String(x.campaign.campaignId)); else row.offErr = '끄기 ' + r.status;
            await wait(400);
          }
        }
      }
    } catch (e) { row.err = '연결 오류'; blocked++; }
    out.push(row);
    if (blocked >= 5 && !out.some((x) => x.ok)) break;   // 처음부터 계속 막히면 그만(로그인 문제)
    await wait(700);   // 광고센터에 부담 주지 않게 조회 사이 간격
  }
  return { rows: out, xsrf: !!xsrf };
}

async function syncAdvoost() {
  const { connect } = await chrome.storage.local.get('connect');
  if (!connect) throw new Error('연결 코드를 먼저 넣어주세요.');
  const [boardUrl, code] = connect.split('#');
  const r = await fetch(boardUrl + '?api=advList&code=' + encodeURIComponent(code), { redirect: 'follow', cache: 'no-store' });
  let list;
  try { list = JSON.parse(await r.text()); } catch (e) { throw new Error('원보드 응답을 읽지 못했어요. 외부 연결용 배포가 최신인지 확인해 주세요.'); }
  if (!list.ok) throw new Error(list.error || '원보드에서 목록을 받지 못했어요.');
  if (!list.targets.length) return { accounts: 0, none: true };
  let tabs = (await chrome.tabs.query({ url: ADS_ORIGIN + '/*' })).filter((t) => t.status === 'complete');
  let opened = null;
  if (!tabs.length) {
    opened = await chrome.tabs.create({ url: ADS_ORIGIN + '/manage', active: false });
    const t = await waitLoaded(opened.id);
    if (!t.url || !t.url.startsWith(ADS_ORIGIN)) {
      chrome.tabs.remove(opened.id).catch(() => {});
      throw new Error('광고센터 로그인이 필요해요. 크롬에서 광고센터에 로그인한 뒤 다시 눌러주세요.');
    }
    tabs = [t];
  }
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, world: 'MAIN', func: advInPage, args: [list.targets, list.today, list.limit, !!list.autoOff] });
    const out = res && res.result;
    if (!out) throw new Error('광고센터 조회 결과가 없어요.');
    const good = out.rows.filter((x) => x.ok).length;
    if (!good) throw new Error('사용액을 읽지 못했어요(' + ((out.rows[0] || {}).err || '알 수 없음') + '). 광고센터에 로그인돼 있는지 확인해 주세요.' + (out.xsrf ? '' : ' (확인값 없음)'));
    const save = await postBoard(boardUrl, { code, adv: { v: chrome.runtime.getManifest().version, results: out.rows } });
    if (!save.ok) throw new Error(save.error || '원보드 기록에 실패했어요.');
    const a = save.adv || {};
    return { accounts: good, failed: list.targets.length - good, alerts: a.alerts || 0, lines: a.lines || [], sent: a.sent || '',
      paused: out.rows.reduce((n, x) => n + ((x.paused || []).length), 0) };
  } finally {
    if (opened) chrome.tabs.remove(opened.id).catch(() => {});
  }
}

async function runAdvoost() {
  let out;
  try {
    out = Object.assign({ ok: true, at: Date.now() }, await syncAdvoost());
  } catch (e) {
    out = { ok: false, at: Date.now(), error: String((e && e.message) || e) };
  }
  await chrome.storage.local.set({ advStatus: out });
  return out;
}

if (typeof module !== 'undefined') module.exports = { advInPage };
