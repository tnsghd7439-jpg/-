/**
 * 네이버 전담팀 원보드 — 서버 코드 (구글 앱스 스크립트)
 *
 * 설치 방법은 같은 폴더의 README.md 를 보세요.
 * 이 저장소는 공개입니다. 팀원 명단·매출·연결 코드는 코드에 넣지 말고 반드시 시트에만 둡니다.
 */

const TZ = 'Asia/Seoul';
/** 자동 배포기(naver_board/deployer)가 올릴 때 '커밋 · 시각'으로 바꿔 넣습니다. 화면 왼쪽 아래에 보입니다. 이 줄의 모양을 바꾸지 마세요. */
const BUILD = 'dev';

const SCHEMA = {
  '설정': ['키', '값', '설명'],
  '팀원': ['이메일', '이름', '역할', '담당자명', '사용', '알림코드', '인턴', '입사일'],
  '공지': ['id', '구분', '제목', '내용', '중요', '작성자', '작성일'],
  '공지확인': ['공지id', '이메일', '확인시각'],
  '목표': ['id', '이메일', '기간', '시작일', '종료일', '분류', '제목', '목표수치', '단위', '실행계획',
          '상태', '검토의견', '검토자', '검토일', '작성일'],
  '일일체크': ['id', '목표id', '이메일', '날짜', '결과', '실적', '메모', '실패사유', '소통완료', '소통메모',
              '소통시각', '기록시각'],
  '일정': ['id', '유형', '제목', '시작일', '종료일', '시간', '대상', '작성자', '메모'],
  '가이드': ['id', '매체', '구분', '제목', '내용', '링크', '순서', '수정일', '이미지'],
  '매체공지': ['id', '매체', '제목', '요약', '영업포인트', '링크', '게시일', '중요도', '유형', '상품', '신청시작', '마감일',
              '행사시작', '행사종료', '기간', '수집일'],
  '할일': ['id', '이메일', '분류', '제목', '메모', '반복', '반복값', '기한', '시간', '시작일', '상태', '작성일', '업체'],
  '할일완료': ['id', '할일id', '이메일', '날짜', '완료시각'],
  '이용기록': ['날짜', '이메일', '기록'],
  '광고메모': ['id', '이메일', '계정', '계정명', '날짜', '분류', '내용', '작성시각'],
  '실적_일별': ['날짜', '담당자', '매체', '광고주ID', '광고주명', '매출', '출처'],
  '실적_월별': ['월', '담당자', '매체', '광고주ID', '광고주명', '매출', '출처'],
};

const DEFAULT_SETTINGS = [
  ['솔루션폴더ID', '', '솔루션 파일을 올리는 구글 드라이브 폴더 주소에서 folders/ 뒤의 값'],
  ['교육자료폴더ID', '', '교육자료 탭에 보여 줄 구글 드라이브 폴더 주소(통째로 붙여넣어도 됨). 여러 폴더는 빈칸이나 쉼표로 이어 붙입니다. 폴더 안의 폴더는 분류가 됩니다'],
  ['제안서폴더ID', '', '제안서 레퍼런스 탭에 보여 줄 구글 드라이브 폴더 주소(통째로 붙여넣어도 됨). 여러 폴더는 빈칸이나 쉼표로 이어 붙입니다'],
  ['인턴_목표단계', '15000000,20000000,30000000', '인턴이 입사일부터 3개월 동안 채울 합산 매출 목표(원, 쉼표로 여러 단계. 첫 번째가 기본 목표). 원보드 매출 기준 = 공급가액. 팀원 탭의 인턴 칸에 Y, 입사일 칸에 날짜를 적은 사람에게만 보입니다'],
  ['계정분석_대상', '팀장', '계정 분석 탭에서 매일 분석할 계정의 담당자. 팀장 = 팀장 담당 계정만, 전체 = 팀 전체, 또는 담당자 이름을 쉼표로. 최근 7일 광고비가 있는 계정만 받습니다'],
  ['세팅서포터_대상', '팀장', '광고세팅서포터 탭(보고서 받기)을 쓸 수 있는 사람. 팀장 = 팀장만 시험, 전체 = 팀원 모두, 또는 이름을 쉼표로. 계정은 항상 본인 담당만 보입니다'],
  ['애드부스트_한도', '45000,60000', '애드부스트 한도 알림(광고세팅서포터): 곧 도달 알림 금액, 한도 금액(원). 이번 달 1일부터 누적한 ADVoost 쇼핑 광고비와 비교'],
  ['애드부스트_자동끄기', '끔', "한도를 넘은 계정의 ADVoost 쇼핑 캠페인을 팀장 알리미가 자동으로 끌지. '켬'으로 바꾸면 끕니다(알림이 며칠 정확한 것을 확인한 뒤에만)"],
  ['애드부스트_자동공지', '10:00,16:00', '애드부스트 소진 현황을 담당자별로 구글챗에 자동으로 보내는 시각(쉼표로 여러 개, 매일). 비우면 자동 공지 안 함'],
  ['애드부스트_공지종료', '2026-12-31', '애드부스트 자동 공지를 이 날짜까지만 보냅니다(YYYY-MM-DD). 비우면 계속'],
  ['계정분석_기준', '70,130,1.5,2', '계정 분석 판정 숫자: 효율 낮음(기준의 몇 % 미만), 키우기(기준의 몇 % 이상), 끄기 검토(구매 0건인데 구매 1건당 비용의 몇 배 이상), 키우기 최소 구매 건수'],
  ['보드주소', '', '배포한 원보드 웹 앱 주소(/exec 로 끝남). 알리미가 알림을 누르면 이 주소를 엽니다'],
  ['알림주소', '', '알리미 전용 배포 주소(/exec). 비워두면 보드주소를 씁니다'],
  ['VAT포함매체', '', 'MP AI가 공급가액을 주므로 보통 비워둡니다. 넣은 매체(이름 일부만 맞아도 적용)는 1.1로 나눠 저장'],
  ['제외계정', '', '실적에서 뺄 광고주ID (쉼표로 구분). 월간보고 제외 계정과 같게'],
  ['절반반영계정', '', 'MP AI 공유 비율과 별개로 50%만 반영할 광고주ID (쉼표로 구분). 보통 비워둡니다'],
  ['인트라넷보충매체', '11번가,카카오,에이블리', 'MP AI에 아직 없는 매체만 인트라넷에서 보충. MP AI에 들어오기 시작하면 여기서 지우세요(겹치는 기간은 자동으로 MP AI 우선)'],
  ['수집토큰', '', '인트라넷 보충 수집기(GitHub Actions)가 보낼 때 쓰는 비밀 문자열. BOARD_TOKEN 과 같은 값'],
  ['마지막인트라넷수집', '', '자동으로 기록됩니다'],
  ['마지막SA수집', '', '오늘 점검(네이버 SA) 마지막 수집. 자동으로 기록됩니다'],
  ['깃허브토큰', '', 'GitHub에서 만든 실행 전용 토큰(github_pat_로 시작). 넣으면 원보드가 정해진 시각에 오늘 점검·인트라넷 수집을 실행시킵니다'],
  ['깃허브저장소', 'tnsghd7439-jpg/-', '수집기가 있는 GitHub 저장소(소유자/이름)'],
  ['자동실행', '오늘점검 06:40 매일, 오늘점검 09:35 평일 공지, 오늘점검 15:15 평일 공지, 인트라넷 11:10 매일',
    "원보드가 GitHub 수집을 실행시키는 시각(한국시간). '공지'가 붙은 시각은 수집 뒤 구글챗 공지까지(BOARD_NOTIFY=1일 때)"],
  ['매체공지매체', '네이버,지마켓,카카오,11번가', 'MP AI 매체 공지 중 보드에 보여줄 매체(쉼표로 구분). 비우면 전부'],
  ['매체공지확인일', '7', "'조치필요' 매체 공지를 확인 대상으로 삼는 기간(게시 후 며칠). 신청 마감이 남아 있으면 기간이 지나도 대상"],
  ['매체공지팝업매체', '네이버', '이 매체의 공지는 중요도·유형과 관계없이 확인 팝업(1시간 재알림)으로 띄웁니다(최근 게시 또는 신청 마감이 남은 것). 쉼표로 구분'],
  ['매체공지확인제외유형', '프로모션·이벤트', "'조치필요'여도 확인 팝업 없이 목록·캘린더로만 보여줄 유형(쉼표로 구분). 비우면 조치필요 전부 확인 대상"],
  ['수집시각', '11', '팀장 알리미가 MP AI 매출을 가져오는 시각(0~23시). MP AI 전일 집계 이후로'],
  ['마지막수집', '', '자동으로 기록됩니다'],
  ['아침알림시각', '9','알리미가 오늘 할 일 알림을 띄우는 시각(0~23시)'],
  ['경고_비율하락', '5', '유지율·정착률·신규 매출 비중이 전월보다 몇 %p 이상 떨어지면 경고'],
  ['경고_성장률하락', '5', '동일 광고주 성장률이 전월보다 몇 %p 이상 떨어지면 경고'],
  ['경고_휴면상승', '3', '휴면 전환율이 전월보다 몇 %p 이상 오르면 경고'],
  ['경고_유효광고주감소', '10', '유효 광고주 수가 전월보다 몇 % 이상 줄면 경고'],
  ['경고_계정하락', '30', '어제 계정 매출이 직전 7일 평균보다 몇 % 이상 낮으면 하락 계정으로 표시'],
];

const NOTICE_TYPES = ['팀장 공지', '회사 공지'];
const GOAL_PERIODS = ['주', '월', '분기'];
const GOAL_CATEGORIES = ['광고매출', '계정 맵핑', '신규 계약', '영상 제작', '영상 편집', '블로그 포스팅',
  '교육·학습', '기타'];
const EVENT_TYPES = ['팀', '개인', '미팅', '프로모션'];
const GUIDE_SECTIONS = ['맵핑 방법', '세팅 방법', '문의 경로'];

/** 탭 목록. lead: true 는 팀장에게만 보입니다. 팀장 전용 탭은 여기에 한 줄 추가하면 됩니다.
 *  pilot: true 는 시험 운영 중이라 우선 팀장에게만 보이는 탭(메뉴 자리는 일반 탭과 같음). 팀원에게 열 때는 pilot 만 지웁니다. */
const TABS = [
  { id: 'perf', name: '계정별 실적' },
  { id: 'check', name: '오늘 점검' },
  { id: 'ad', name: '광고 관리', pilot: true },
  { id: 'an', name: '계정 분석' },
  { id: 'set', name: '광고세팅서포터' },
  { id: 'promo', name: '프로모션', lead: true },
  { id: 'plan', name: '개인별 액션플랜' },
  { id: 'notice', name: '공지사항' },
  { id: 'solution', name: '솔루션' },
  { id: 'edu', name: '교육자료' },
  { id: 'ref', name: '제안서 레퍼런스' },
  { id: 'guide', name: '매체별 가이드' },
  { id: 'calendar', name: '캘린더' },
  { id: 'admin', name: '팀 현황', lead: true },
];

/** 뺀 기능(사용자 지시 2026-12-01: 할일·영업노트는 쓰지 않고 자원만 든다). true 면 탭이 없고, 관련 시트·영업노트_DB 를 읽지 않습니다.
 *  되살리려면 false 로 바꾸고 TABS 에 { id: 'sales', name: '영업노트' }, { id: 'task', name: '할일' } 을 다시 넣습니다. */
/** promo(2026-12-28 사용자 지시 "애드부스트 프로모션 탭 삭제 (프로모션 종료)"): true 면 프로모션 탭이 없고, 알리미가 광고센터 사용액을 읽지 않으며, 한도 알림·자동 공지도 나가지 않습니다.
 *  코드와 드라이브의 목록은 남겨 두었습니다. 다음 프로모션 때 false 로 바꾸면 그대로 다시 씁니다. */
const OFF = { sales: true, task: true, promo: true };

/* ───────────────────────── 웹 앱 진입점 ───────────────────────── */

function doGet(e) {
  MEMO_ = {};
  const p = (e && e.parameter) || {};
  if (p.api === 'alerts') return json_(alerts_(p.code || ''));
  if (p.api === 'adAccounts') return json_(adAccounts_(p.code || ''));
  if (p.api === 'saTrack') return json_(saTrack_(p.token || ''));
  if (p.api === 'saAnalyze') return json_(saAnalyze_(p.token || ''));
  if (p.api === 'rptJobs') return json_(rptJobs_(p.token || ''));
  if (p.api === 'advList') return json_(advList_(p.code || ''));
  if (p.api === 'advMsg') return json_(advMsg_(p.token || ''));
  if (p.api === 'saPrev') {
    const tk = settings_()['수집토큰'];
    if (!tk || p.token !== tk) return json_({ ok: false, error: 'token' });
    return ContentService.createTextOutput(blobRead_('sa') || '{}').setMimeType(ContentService.MimeType.JSON);
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('네이버 전담팀 원보드')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** 화면에서 google.script.run.api(action, payload) 로 부르는 단일 창구 */
function api(action, payload, quiet) {
  MEMO_ = {};
  try {
    const fn = ACTIONS[action];
    if (!fn) throw new Error('알 수 없는 요청입니다: ' + action);
    const me = me_();
    const data = fn(me, payload || {});
    // quiet = 다른 화면이 뒤에서 미리 받는 요청(그 탭을 실제로 연 것이 아님) → 이용 횟수로 세지 않습니다
    if (USAGE_TAB_[action] && !quiet) useMark_(me.email, USAGE_TAB_[action]);
    return JSON.stringify({ ok: true, data: data });
  } catch (err) {
    return JSON.stringify({ ok: false, error: String(err && err.message || err) });
  }
}

/**
 * 매출을 받는 곳. 두 군데서 옵니다.
 *  - MP AI: 팀장 알리미(크롬 확장)가 팀장 연결 코드로 보냄
 *  - 인트라넷: 보충 수집기(mp_report/board_sync.py)가 수집토큰으로 보냄. '인트라넷보충매체'에 적힌 매체만 저장
 * 같은 출처·같은 날짜(월) 데이터는 지우고 다시 씁니다. 일별은 최근 120일만 남깁니다(월별에 이력이 남음).
 */
function doPost(e) {
  MEMO_ = {};
  try {
    const body = JSON.parse(e.postData.contents);
    const s = settings_();
    const lead = body.code ? members_().find(function (m) { return m.role === 'lead' && m.code && m.code === body.code; }) : null;
    const viaToken = !lead && !!s['수집토큰'] && body.token === s['수집토큰'];
    if (!lead && !viaToken) return json_({ ok: false, error: '팀장 알리미 연결 코드 또는 수집토큰이 맞지 않습니다.' });
    const source = viaToken ? '인트라넷' : 'MP AI';
    return json_(locked_(function () {
      const rule = salesRules_();
      const norm = function (rows) { return normalizeSales_(rows || [], rule, lead, source); };
      const out = { ok: true, source: source };
      if (body.daily) {
        const keep = addDays_(today_(), -120);
        out.daily = replaceRows_('실적_일별', '날짜', body.daily.dates || [], norm(body.daily.rows), source,
          function (v) { return v < keep; });
      }
      if (body.monthly) out.monthly = replaceRows_('실적_월별', '월', body.monthly.months || [], norm(body.monthly.rows), source);
      if (body.daily || body.monthly) PropertiesService.getScriptProperties().setProperty('SALES_VER', String(Date.now()));
      if (body.schedules && viaToken) out.schedules = replaceIntraEvents_(body.schedules);
      if (body.mediaNotices && lead) out.mediaNotices = upsertMediaNotices_(body.mediaNotices);
      if (body.saHist && lead) {
        // 팀장 알리미가 광고센터에서 읽은 변경이력(최근 7일). 광고 관리 보고문에서만 씁니다
        blobWrite_('sahist', JSON.stringify({ at: now_(), email: lead.email, from: body.saHist.from, to: body.saHist.to, accounts: body.saHist.accounts || {} }));
        out.saHist = Object.keys(body.saHist.accounts || {}).length;
        return out;   // 매출 수집 시각('마지막수집')은 건드리지 않음
      }
      if (body.adv && lead) { out.adv = OFF.promo ? { off: true } : advTake_(lead, body.adv); return out; }   // 애드부스트 사용액 확인 결과(매출 수집 시각은 건드리지 않음)
      if (body.sa && viaToken) {
        blobWrite_('sa', JSON.stringify(body.sa.data));
        if (body.sa.template) blobWrite_('sadash', String(body.sa.template));
        update_('설정', '키', '마지막SA수집', { '값': now_() + ' (기준일 ' + (body.sa.data && body.sa.data.baseDate || '?') + ')' });
        out.sa = { accounts: ((body.sa.data || {}).accounts || []).length };
      }
      if (body.tracker && viaToken) {
        // 변경 효과 추적(naver_board/tracker, GitHub Actions)이 보낸 판정 결과와 화면 틀
        blobWrite_('satrack', JSON.stringify(body.tracker.data || {}));
        if (body.tracker.template) blobWrite_('satracktpl', String(body.tracker.template));
        return { ok: true, tracker: ((body.tracker.data || {}).actions || []).length };   // 수집 시각 기록은 건드리지 않음
      }
      if (body.analysis && viaToken) {
        // 계정 분석(naver_board/analyze, GitHub Actions)이 보낸 계정별 결과와 목록. 수집 시각 기록은 건드리지 않음
        const acc = body.analysis.accounts || {};
        Object.keys(acc).forEach(function (cid) { if (/^\d+$/.test(cid)) blobWrite_('an_' + cid, JSON.stringify(acc[cid])); });
        if (body.analysis.index) blobWrite_('anidx', JSON.stringify(body.analysis.index));
        return { ok: true, analysis: Object.keys(acc).length };
      }
      if (body.report && viaToken) return rptTake_(body.report);   // 보고서 받기(naver_board/report)가 만든 표 조각
      if (body.intraChecks && viaToken) { blobWrite_('intra', JSON.stringify(body.intraChecks)); out.intra = true; }
      if (body.newbiz && viaToken) {
        const kinds = list_(s['목표_신규구분'] || '신규');
        const keep = kinds.concat(MAP_KINDS);   // '계정 맵핑' 목표는 설정과 상관없이 신규·이관을 모두 셉니다
        const nb = (body.newbiz.rows || []).filter(function (r) { return r['상태'] === '완료' && keep.indexOf(r['구분']) >= 0; })
          .map(function (r) { return { '날짜': r['날짜'], '구분': r['구분'], '마케터': r['마케터'] }; });
        blobWrite_('newbiz', JSON.stringify({ from: body.newbiz.from, to: body.newbiz.to, kinds: kinds, rows: nb }));
        out.newbiz = nb.length;
      }
      update_('설정', '키', viaToken ? '마지막인트라넷수집' : '마지막수집', { '값': now_() + (lead ? ' (' + lead.name + ')' : '') });
      return out;
    }));
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

/**
 * 인트라넷 근태·외근을 캘린더 '일정' 시트에 넣습니다. 작성자 '인트라넷' 행만 기간 안에서 지우고 다시 씁니다.
 * 대상(직원 이름)은 팀원 명단의 담당자명·이름으로 이메일을 찾아 저장합니다.
 */
function replaceIntraEvents_(sc) {
  const from = String(sc.from || ''), to = String(sc.to || '');
  if (!isDate_(from) || !isDate_(to)) throw new Error('일정 기간이 올바르지 않습니다.');
  const removed = remove_('일정', function (e) {
    return e['작성자'] === '인트라넷' && e['시작일'] <= to && (e['종료일'] || e['시작일']) >= from;
  });
  const mem = members_();
  const find = function (name) {
    const n = String(name || '').trim();
    const m = mem.find(function (x) { return x.manager === n || x.name === n; });
    return m ? m.email : '';
  };
  const rows = (sc.rows || []).filter(function (r) { return isDate_(r['시작일']); });
  insertMany_('일정', rows.map(function (r) {
    const type = ['외근', '근태', '개인'].indexOf(r['유형']) >= 0 ? r['유형'] : '근태';
    return {
      id: 'in' + uid_(), '유형': type, '제목': text_(r['제목'], 200), '시작일': r['시작일'],
      '종료일': isDate_(r['종료일']) ? r['종료일'] : r['시작일'], '시간': text_(r['시간'], 40),
      '대상': find(r['대상']), '작성자': '인트라넷', '메모': text_(r['메모'], 500),
    };
  }));
  return { removed: removed, added: rows.length };
}

/**
 * MP AI 매체 공지를 id 기준으로 덮어쓰고, 게시 180일이 지난 것(마감 남은 것 제외)은 지웁니다.
 * 수백 건을 한 줄씩 쓰면 느려서(알리미 연결이 끊김) 시트 전체를 한 번에 다시 씁니다.
 */
function upsertMediaNotices_(list) {
  forget_('매체공지');
  const sh = sheet_('매체공지');
  const head = SCHEMA['매체공지'];
  const vals = sh.getDataRange().getValues();
  const cur = vals.length > 1 ? vals.slice(1) : [];
  const col = function (name) { return head.indexOf(name); };
  const ids = {};
  list.forEach(function (n) { if (n && n.id) ids[String(n.id)] = true; });
  const old = addDays_(today_(), -180), day = today_();
  const kept = cur.filter(function (r) {
    const id = String(r[col('id')] || '');
    const pub = String(cell_(r[col('게시일')])), dl = String(cell_(r[col('마감일')]));
    return id && !ids[id] && !(pub < old && !(dl >= day));
  }).map(function (r) { return head.map(function (h, i) { return String(cell_(r[i])); }); });
  const d = function (v) { return isDate_(String(v || '').slice(0, 10)) ? String(v).slice(0, 10) : ''; };
  const add = list.filter(function (n) { return n && n.id; }).map(function (n) {
    const o = {
      id: String(n.id), '매체': text_(n.media, 30), '제목': text_(n.title, 300),
      '요약': text_([n.headline || ''].concat(n.summary || []).filter(String).join('\n'), 2000),
      '영업포인트': text_(n.sales, 1000), '링크': text_(n.url, 500), '게시일': d(n.published),
      '중요도': text_(n.impact, 20), '유형': text_(n.type, 30), '상품': text_(n.product, 30),
      '신청시작': d(n.apply_start), '마감일': d(n.deadline), '행사시작': d(n.event_start), '행사종료': d(n.event_end),
      '기간': text_(n.period || n.digest, 200), '수집일': day,
    };
    return head.map(function (h) { return safe_(o[h]); });
  });
  const all = kept.concat(add);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(head.length, sh.getLastColumn())).clearContent();
  if (all.length) {
    sh.getRange(2, 1, all.length, head.length).setNumberFormat('@');
    sh.getRange(2, 1, all.length, head.length).setValues(all);
  }
  return { saved: add.length, total: all.length };
}

/** 보드에 보여줄 매체 공지 (설정의 매체만) */
function mediaNotices_() {
  const media = list_(settings_()['매체공지매체']);
  return rows_('매체공지').filter(function (n) { return !media.length || media.indexOf(String(n['매체'])) >= 0; });
}

/** '조치필요'이면서 최근 게시됐거나 신청 마감이 남은 공지만 확인 대상 */
function needsAck_(n, s) {
  const days0 = num_(s['매체공지확인일'] || 7);
  const popup = s['매체공지팝업매체'] === undefined ? ['네이버'] : list_(s['매체공지팝업매체']);
  if (popup.indexOf(String(n['매체'])) >= 0) {
    // 팝업 매체(기본: 네이버)는 유형과 관계없이 최근 게시분, 또는 신청 마감이 남은 조치필요·영업기회
    return n['게시일'] >= addDays_(today_(), -days0) ||
      (n['마감일'] >= today_() && (n['중요도'] === '조치필요' || n['중요도'] === '영업기회'));
  }
  if (n['중요도'] !== '조치필요') return false;
  if (list_(s['매체공지확인제외유형']).indexOf(String(n['유형'])) >= 0) return false;
  const days = num_(s['매체공지확인일'] || 14);
  return n['게시일'] >= addDays_(today_(), -days) || n['마감일'] >= today_();
}

/** 이 사람이 아직 확인하지 않은 공지(팀장·회사 공지 + 확인 대상 매체 공지) */
function unreadAll_(email) {
  const acks = rows_('공지확인');
  const read = function (id) { return acks.some(function (a) { return a['공지id'] === id && low_(a['이메일']) === email; }); };
  const s = settings_();
  const internal = rows_('공지').filter(function (n) { return !read(n.id); }).map(function (n) {
    return { id: n.id, type: n['구분'], title: n['제목'], important: n['중요'] === 'Y', at: n['작성일'] };
  });
  const media = mediaNotices_().filter(function (n) { return needsAck_(n, s) && !read('m:' + n.id); }).map(function (n) {
    return { id: 'm:' + n.id, type: '매체 공지', title: '[' + n['매체'] + '] ' + n['제목'], important: true, at: n['게시일'] };
  });
  return internal.concat(media);
}

function list_(v) { return String(v || '').split(/[,\n]/).map(function (x) { return x.trim(); }).filter(String); }

/** 매체 이름 맞추기: 띄어쓰기 무시, 11번가전시입찰은 11번가로 (월간보고 규칙) */
function mediaKey_(name) {
  const k = String(name || '').replace(/\s+/g, '');
  return k.indexOf('11번가') === 0 ? '11번가' : k;
}

function salesRules_() {
  const s = settings_();
  return {
    vat: list_(s['VAT포함매체']), exclude: list_(s['제외계정']), half: list_(s['절반반영계정']),
    supplement: list_(s['인트라넷보충매체']).map(mediaKey_),
  };
}

/** 제외 계정은 빼고, (MP AI만) VAT 포함 매체는 1.1로 나누고, 수익쉐어 계정은 50%만. 인트라넷은 보충 매체만 남김 */
function normalizeSales_(rows, rule, lead, source) {
  const intra = source === '인트라넷';
  return rows.filter(function (r) {
    if (rule.exclude.indexOf(String(r['광고주ID'])) >= 0) return false;
    return !intra || rule.supplement.indexOf(mediaKey_(r['매체'])) >= 0;
  }).map(function (r) {
    let amt = num_(r['매출']);
    const media = String(r['매체'] || '');
    if (!intra && rule.vat.some(function (v) { return media.indexOf(v) >= 0; })) amt = amt / 1.1;
    // 알리미가 MP AI 공유 비율을 이미 적용한 행은 절반 규칙을 다시 적용하지 않습니다(이중 반영 방지)
    if (!r['공유비율'] && rule.half.indexOf(String(r['광고주ID'])) >= 0) amt = amt * 0.5;
    const o = {};
    Object.keys(r).forEach(function (k) { o[k] = r[k]; });
    o['매출'] = Math.round(amt);
    o['매체'] = intra ? mediaKey_(media) : media;
    // MP AI는 담당자 이메일(비어 있으면 보낸 팀장 본인), 인트라넷은 담당자 이름으로 저장합니다
    o['담당자'] = intra ? String(r['담당자'] || '').trim() : (low_(r['담당자']) || lead.email);
    o['출처'] = source;
    delete o['공유비율'];
    return o;
  });
}

function replaceRows_(name, keyCol, keys, rows, source, dropIf) {
  forget_(name);
  const sh = sheet_(name);
  const head = SCHEMA[name];
  const vals = sh.getDataRange().getValues();
  const cur = vals[0] && vals[0][0] !== '' ? vals.slice(1) : [];
  const k = head.indexOf(keyCol), src = head.indexOf('출처');
  const set = {};
  keys.forEach(function (x) { set[String(x)] = true; });
  const kept = cur.filter(function (r) {
    const v = String(cell_(r[k])).slice(0, keyCol === '월' ? 7 : 10);
    const rs = String(r[src] || 'MP AI');
    return v && !(set[v] && rs === source) && !(dropIf && dropIf(v));
  }).map(function (r) { return head.map(function (h, i) { return i === k ? String(cell_(r[i])) : (r[i] === undefined ? '' : r[i]); }); });
  const add = rows.map(function (o) { return head.map(function (h) { return h === '매출' ? num_(o[h]) : String(o[h] === undefined ? '' : o[h]); }); });
  const all = kept.concat(add);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(head.length, sh.getLastColumn())).clearContent();
  if (all.length) {
    sh.getRange(2, 1, all.length, head.length).setNumberFormat('@');
    sh.getRange(2, head.indexOf('매출') + 1, all.length, 1).setNumberFormat('#,##0');
    sh.getRange(2, 1, all.length, head.length).setValues(all);
  }
  return { added: add.length, total: all.length };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ───────────────────────── 설치 ───────────────────────── */

/** 처음 한 번 실행: 시트를 만들고, 실행한 사람을 팀장으로 등록합니다. 여러 번 실행해도 안전합니다. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  // 화면에서 누구나 부를 수 있는 함수라, 팀원이 이미 있으면 팀장만 실행할 수 있습니다(처음 설치는 그대로).
  const team = ss.getSheetByName('팀원');
  if (team && team.getLastRow() > 1) needLead_(me_());
  Object.keys(SCHEMA).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const head = SCHEMA[name];
    const cur = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
    head.forEach(function (h) {
      if (cur.indexOf(h) < 0) { cur.push(h); }
    });
    sh.getRange(1, 1, 1, cur.length).setValues([cur]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (name.indexOf('실적') < 0) sh.getRange('A:Z').setNumberFormat('@');
  });
  const settings = rows_('설정').map(function (r) { return r['키']; });
  DEFAULT_SETTINGS.forEach(function (s) {
    if (settings.indexOf(s[0]) < 0) insert_('설정', { '키': s[0], '값': s[1], '설명': s[2] });
  });
  if (!settings_()['수집토큰']) update_('설정', '키', '수집토큰', { '값': Utilities.getUuid().replace(/-/g, '') });
  const email = (Session.getActiveUser().getEmail() || '').toLowerCase();
  // 처음 설치(팀원이 한 명도 없을 때)에만 실행한 사람을 팀장으로 등록합니다.
  // 화면에서 누구나 부를 수 있는 함수라, 팀원이 이미 있으면 새 사람을 넣지 않습니다(외부인이 팀장이 되는 것 방지).
  if (email && !rows_('팀원').length) {
    insert_('팀원', { '이메일': email, '이름': email.split('@')[0], '역할': '팀장', '담당자명': '', '사용': 'Y' });
  }
  return '설치 완료';
}

/* ───────────────────────── 시트 도우미 ───────────────────────── */

function sheet_(name) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh && SCHEMA[name]) {
    // 새 기능의 시트는 처음 쓸 때 자동으로 만듭니다(setup 을 다시 돌리지 않아도 되게)
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (name.indexOf('실적') < 0) sh.getRange('A:Z').setNumberFormat('@');
  }
  if (!sh) throw new Error("'" + name + "' 시트가 없습니다. 앱스 스크립트에서 setup 을 먼저 실행하세요.");
  return sh;
}

function cell_(v) {
  if (v instanceof Date) {
    const hasTime = v.getHours() || v.getMinutes();
    return Utilities.formatDate(v, TZ, hasTime ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd');
  }
  return v === null || v === undefined ? '' : v;
}

/**
 * 한 번의 요청 안에서 같은 시트를 여러 번 읽지 않도록 기억해 둡니다(요청이 끝나면 사라짐).
 * 쓰기(insert_/update_/remove_/전체 다시 쓰기)를 하면 그 시트의 기억을 지웁니다.
 */
var MEMO_ = {};
function forget_(name) { delete MEMO_[name]; }

function rows_(name) {
  if (!MEMO_[name]) MEMO_[name] = readRows_(name);
  return MEMO_[name].map(function (o) { const c = {}; for (const k in o) c[k] = o[k]; return c; });
}

function readRows_(name) { return tableRows_(sheet_(name)); }

function tableRows_(sh) {
  if (!sh) return [];
  const vals = sh.getDataRange().getValues();
  const head = vals.shift() || [];
  return vals.filter(function (r) { return r.some(function (c) { return c !== ''; }); }).map(function (r) {
    const o = {};
    head.forEach(function (h, i) { if (h !== '') o[h] = cell_(r[i]); });
    return o;
  });
}

function safe_(v) {
  // 사용자가 쓴 글이 수식으로 실행되지 않게 막습니다
  if (typeof v === 'string' && /^[=+@]/.test(v)) return "'" + v;
  return v === undefined || v === null ? '' : v;
}

function insert_(name, obj) {
  forget_(name);
  const sh = sheet_(name);
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(head.map(function (h) { return safe_(obj[h]); }));
}

/** 여러 줄을 한 번에 씁니다(반복문 안에서 appendRow 하지 않게) */
function insertMany_(name, objs) {
  if (!objs.length) return 0;
  forget_(name);
  const sh = sheet_(name);
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.getRange(sh.getLastRow() + 1, 1, objs.length, head.length)
    .setValues(objs.map(function (o) { return head.map(function (h) { return safe_(o[h]); }); }));
  return objs.length;
}

function update_(name, key, id, patch) {
  forget_(name);
  const sh = sheet_(name);
  const vals = sh.getDataRange().getValues();
  const head = vals[0];
  const k = head.indexOf(key);
  for (let i = 1; i < vals.length; i++) {
    if (String(cell_(vals[i][k])) === String(id)) {
      // 붙어 있는 칸끼리 묶어 한 번에 씁니다(칸마다 따로 쓰면 느림)
      const cols = Object.keys(patch).map(function (p) { return [head.indexOf(p), safe_(patch[p])]; })
        .filter(function (x) { return x[0] >= 0; }).sort(function (a, b) { return a[0] - b[0]; });
      for (let a = 0; a < cols.length;) {
        let b = a;
        while (b + 1 < cols.length && cols[b + 1][0] === cols[b][0] + 1) b++;
        sh.getRange(i + 1, cols[a][0] + 1, 1, b - a + 1).setValues([cols.slice(a, b + 1).map(function (x) { return x[1]; })]);
        a = b + 1;
      }
      return true;
    }
  }
  return false;
}

function remove_(name, pred) {
  forget_(name);
  const sh = sheet_(name);
  const vals = sh.getDataRange().getValues();
  const head = vals[0];
  let n = 0, run = 0;   // run = 바로 아래부터 이어진 지울 줄 수(이어진 줄은 한 번에 지움)
  for (let i = vals.length - 1; i >= 0; i--) {
    let hit = false;
    if (i >= 1) {
      const o = {};
      head.forEach(function (h, j) { o[h] = cell_(vals[i][j]); });
      hit = !!pred(o);
    }
    if (hit) { run++; n++; continue; }
    if (run) { sh.deleteRows(i + 2, run); run = 0; }
  }
  return n;
}

function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function settings_() {
  const o = {};
  rows_('설정').forEach(function (r) { o[r['키']] = String(r['값']); });
  return o;
}

function low_(s) { return String(s || '').trim().toLowerCase(); }
function uid_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function num_(v) { const n = Number(String(v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; }
function text_(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 2000); }

/* ───────────────────────── 날짜 도우미 (문자열 yyyy-MM-dd 기준) ───────────────────────── */

function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function hour_() { return Number(Utilities.formatDate(new Date(), TZ, 'H')); }
function dt_(s) { const a = s.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2])); }
function ds_(d) { return d.toISOString().slice(0, 10); }
function addDays_(s, n) { const d = dt_(s); d.setUTCDate(d.getUTCDate() + n); return ds_(d); }
function isWorkday_(s) { const w = dt_(s).getUTCDay(); return w > 0 && w < 6; }
function workdays_(from, to) {
  let n = 0;
  for (let s = from; s <= to; s = addDays_(s, 1)) if (isWorkday_(s)) n++;
  return n;
}
function isDate_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s)); }
function monthOf_(s) { return String(s).slice(0, 7); }
function addMonths_(m, n) {
  const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7)) - 1 + n;
  const d = new Date(Date.UTC(y, mo, 1));
  return d.toISOString().slice(0, 7);
}
function monthEnd_(m) { return addDays_(addMonths_(m, 1) + '-01', -1); }

/** 기간 종류와 기준일로 시작일·종료일을 정합니다 (주: 월~일, 월: 1일~말일, 분기: 분기 첫날~끝날) */
function periodRange_(period, base) {
  if (period === '주') {
    const w = dt_(base).getUTCDay();
    const start = addDays_(base, w === 0 ? -6 : 1 - w);
    return { start: start, end: addDays_(start, 6) };
  }
  if (period === '월') return { start: monthOf_(base) + '-01', end: monthEnd_(monthOf_(base)) };
  const y = base.slice(0, 4), q = Math.floor((Number(base.slice(5, 7)) - 1) / 3);
  const sm = y + '-' + ('0' + (q * 3 + 1)).slice(-2);
  return { start: sm + '-01', end: monthEnd_(addMonths_(sm, 2)) };
}

/* ───────────────────────── 사용자·권한 ───────────────────────── */

function members_() {
  return rows_('팀원').filter(function (r) { return r['사용'] !== 'N' && r['이메일']; }).map(function (r) {
    return {
      email: low_(r['이메일']), name: String(r['이름'] || r['이메일']),
      role: r['역할'] === '팀장' ? 'lead' : 'member', manager: String(r['담당자명'] || r['이름'] || ''),
      code: String(r['알림코드'] || ''),
      intern: /^(y|yes|o|true|v|체크|인턴|예)$/i.test(String(r['인턴'] === true ? 'y' : r['인턴'] || '').trim()) ? joinDate_(r['입사일']) : '',
    };
  });
}

/** 입사일 칸: 2026-10-26 · 2026.10.26 · 2026/10/26 · 26.10.26 모두 읽습니다. 못 읽으면 '' */
function joinDate_(v) {
  const m = String(v || '').trim().match(/^(\d{2}|\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (!m) return '';
  const y = m[1].length === 2 ? 2000 + Number(m[1]) : Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
}
/** 같은 날짜의 n개월 뒤(10-26 → 01-26). 그 달에 그 날이 없으면 말일(11-30 → 02-28) */
function sameDayAfter_(date, n) {
  const m = addMonths_(date.slice(0, 7), n), end = monthEnd_(m), d = m + date.slice(7);
  return d > end ? end : d;
}

/**
 * 인턴 3개월 목표: 입사일 ~ 3개월 뒤 같은 날까지의 합산 매출(이미 읽은 일별 실적만 씀, 시트 읽기 없음).
 * 팀원 = 본인이 인턴일 때만, 팀장 = 보고 있는 범위(팀 전체 또는 고른 팀원)의 인턴.
 */
function interns_(me, p, daily) {
  const all = members_().filter(function (m) { return m.intern; });
  const scope = !isLead_(me) ? all.filter(function (m) { return m.email === me.email; })
    : p && p.email ? all.filter(function (m) { return m.email === low_(p.email); }) : all;
  if (!scope.length) return [];
  // 목표 단계(작은 것부터). 예전 설정 '인턴_목표매출'(한 단계)만 있는 시트도 그대로 읽습니다
  const st = settings_();
  let targets = String(st['인턴_목표단계'] || '').split(/[,\s]+/).map(num_).filter(function (n) { return n > 0; }).sort(function (a, b) { return a - b; });
  if (!targets.length) targets = [num_(st['인턴_목표매출']) || 15000000, 20000000, 30000000];
  const target = targets[0];
  const first = daily.reduce(function (a, r) { return !a || r.date < a ? r.date : a; }, '');
  const last = daily.reduce(function (a, r) { return r.date > a ? r.date : a; }, '');
  return scope.map(function (m) {
    const ids = ids_(m).map(low_), end = sameDayAfter_(m.intern, 3);
    let sum = 0;
    daily.forEach(function (r) { if (r.date >= m.intern && r.date <= end && ids.indexOf(low_(r.mgr)) >= 0) sum += r.amt; });
    return { name: m.name, joined: m.intern, end: end, target: target, targets: targets, sum: sum, today: today_(), latest: last,
      // 일별 실적이 입사일보다 늦게 시작하면 앞부분이 빠져 있다는 뜻
      partial: !!first && first > m.intern ? first : '' };
  });
}

function me_() {
  const email = low_(Session.getActiveUser().getEmail());
  if (!email) throw new Error('로그인 정보를 확인할 수 없습니다. 회사 구글 계정으로 로그인한 뒤 다시 열어주세요.');
  const m = members_().find(function (r) { return r.email === email; });
  if (!m) throw new Error(email + ' 계정은 원보드 팀원 명단에 없습니다. 팀장에게 등록을 요청하세요.');
  return m;
}

function isLead_(me) { return me.role === 'lead'; }
function needLead_(me) { if (!isLead_(me)) throw new Error('팀장만 할 수 있는 작업입니다.'); }
function nameOf_(email) {
  const m = members_().find(function (r) { return r.email === low_(email); });
  return m ? m.name : email;
}
/** 팀원은 항상 본인, 팀장은 지정한 사람(없으면 전원) */
function scopeEmails_(me, email) {
  if (!isLead_(me)) return [me.email];
  if (email) return [low_(email)];
  return members_().map(function (m) { return m.email; });
}

/* ───────────────────────── 요청 처리 ───────────────────────── */

const ACTIONS = {
  bootstrap: function (me) {
    if (isLead_(me)) ensureKick_();
    const mem = members_();
    return {
      me: { email: me.email, name: me.name, role: me.role, manager: me.manager },
      members: mem.map(function (m) { return { email: m.email, name: m.name, role: m.role, manager: m.manager }; }),
      tabs: TABS.filter(function (t) { return !OFF[t.id] && (!(t.lead || t.pilot) || isLead_(me)) && (t.id !== 'set' || setOk_(me)); }),
      today: today_(), build: BUILD,
      options: {
        noticeTypes: NOTICE_TYPES, goalPeriods: GOAL_PERIODS, goalCategories: GOAL_CATEGORIES,
        eventTypes: EVENT_TYPES, guideSections: GUIDE_SECTIONS,
        noteGrades: NOTE_GRADES, taskKinds: TASK_KINDS, taskRepeats: TASK_REPEATS, weekdays: WEEKDAYS,
      },
      badges: badges_(me),
    };
  },

  badges: function (me) { return badges_(me); },

  /* 공지사항 */
  noticeList: function (me) {
    const acks = rows_('공지확인');
    const mem = members_();
    return rows_('공지').sort(function (a, b) { return a['작성일'] < b['작성일'] ? 1 : -1; }).map(function (n) {
      const mine = acks.find(function (a) { return a['공지id'] === n.id && low_(a['이메일']) === me.email; });
      const o = {
        id: n.id, type: n['구분'], title: n['제목'], body: n['내용'], important: n['중요'] === 'Y',
        author: n['작성자'], at: n['작성일'], read: !!mine, readAt: mine ? mine['확인시각'] : '',
      };
      if (isLead_(me)) {
        o.readers = mem.map(function (m) {
          const a = acks.find(function (x) { return x['공지id'] === n.id && low_(x['이메일']) === m.email; });
          return { name: m.name, read: !!a, at: a ? a['확인시각'] : '' };
        });
      }
      return o;
    });
  },

  noticeSave: function (me, p) {
    needLead_(me);
    const rec = {
      '구분': NOTICE_TYPES.indexOf(p.type) >= 0 ? p.type : NOTICE_TYPES[0],
      '제목': text_(p.title, 200), '내용': text_(p.body, 5000), '중요': p.important ? 'Y' : '',
    };
    if (!rec['제목']) throw new Error('제목을 입력하세요.');
    return locked_(function () {
      if (p.id) {
        update_('공지', 'id', p.id, rec);
        if (p.resetRead) remove_('공지확인', function (a) { return a['공지id'] === p.id; });
        return p.id;
      }
      const id = uid_();
      rec.id = id; rec['작성자'] = me.name; rec['작성일'] = now_();
      insert_('공지', rec);
      insert_('공지확인', { '공지id': id, '이메일': me.email, '확인시각': now_() });
      return id;
    });
  },

  noticeDelete: function (me, p) {
    needLead_(me);
    return locked_(function () {
      remove_('공지', function (n) { return n.id === p.id; });
      remove_('공지확인', function (a) { return a['공지id'] === p.id; });
      return true;
    });
  },

  /** MP AI 매체 공지: 최근 60일 게시분 + 신청 마감이 남은 것 */
  mediaNoticeList: function (me) {
    const s = settings_(), acks = rows_('공지확인'), mem = members_();
    const from = addDays_(today_(), -60), day = today_();
    return mediaNotices_().filter(function (n) { return n['게시일'] >= from || n['마감일'] >= day; })
      .sort(function (a, b) { return a['게시일'] < b['게시일'] ? 1 : -1; }).map(function (n) {
        const id = 'm:' + n.id, need = needsAck_(n, s);
        const mine = acks.find(function (a) { return a['공지id'] === id && low_(a['이메일']) === me.email; });
        const o = {
          id: id, media: n['매체'], title: n['제목'], summary: n['요약'], sales: n['영업포인트'], url: n['링크'],
          published: n['게시일'], impact: n['중요도'], type: n['유형'], product: n['상품'], deadline: n['마감일'],
          period: n['기간'], needAck: need, read: !!mine, readAt: mine ? mine['확인시각'] : '',
        };
        if (need && isLead_(me)) {
          o.readers = mem.map(function (m) {
            const a = acks.find(function (x) { return x['공지id'] === id && low_(x['이메일']) === m.email; });
            return { name: m.name, read: !!a, at: a ? a['확인시각'] : '' };
          });
        }
        return o;
      });
  },

  noticeAck: function (me, p) {
    return locked_(function () {
      const ids = [].concat(p.ids || p.id || []);
      const acks = rows_('공지확인');
      const seen = {}, add = [], at = now_();
      acks.forEach(function (a) { if (low_(a['이메일']) === me.email) seen[a['공지id']] = 1; });
      ids.forEach(function (id) { if (!seen[id]) { seen[id] = 1; add.push({ '공지id': id, '이메일': me.email, '확인시각': at }); } });
      insertMany_('공지확인', add);
      return badges_(me);
    });
  },

  /* 액션플랜 */
  goalList: function (me, p) {
    const emails = scopeEmails_(me, p.email);
    const checks = rows_('일일체크');
    const day = today_();
    return rows_('목표').filter(function (g) { return emails.indexOf(low_(g['이메일'])) >= 0; })
      .map(function (g) { return goalView_(g, checks, day); })
      .sort(function (a, b) {
        const rank = { '대기': 0, '반려': 1, '승인': 2, '완료': 3 };
        return (rank[a.status] - rank[b.status]) || (a.end < b.end ? -1 : 1);
      });
  },

  goalSave: function (me, p) {
    const period = GOAL_PERIODS.indexOf(p.period) >= 0 ? p.period : '주';
    const base = isDate_(p.base) ? p.base : today_();
    const range = periodRange_(period, base);
    const target = num_(p.target);
    const rec = {
      '기간': period, '시작일': range.start, '종료일': range.end,
      '분류': GOAL_CATEGORIES.indexOf(p.category) >= 0 ? p.category : '기타',
      '제목': text_(p.title, 200), '목표수치': target, '단위': text_(p.unit, 20) || '건',
      '실행계획': text_(p.plan, 3000),
    };
    if (!rec['제목']) throw new Error('목표 이름을 입력하세요.');
    if (!(target > 0)) throw new Error('목표 수치는 0보다 커야 합니다.');
    if (!rec['실행계획']) throw new Error('달성하려면 무엇을 할지 실행 계획을 적어주세요.');
    return locked_(function () {
      if (p.id) {
        const g = rows_('목표').find(function (x) { return x.id === p.id; });
        if (!g) throw new Error('목표를 찾을 수 없습니다.');
        if (!isLead_(me) && low_(g['이메일']) !== me.email) throw new Error('본인 목표만 고칠 수 있습니다.');
        // 팀원이 고치면 다시 팀장 승인을 받아야 합니다
        if (!isLead_(me)) { rec['상태'] = '대기'; rec['검토의견'] = ''; rec['검토자'] = ''; rec['검토일'] = ''; }
        update_('목표', 'id', p.id, rec);
        return p.id;
      }
      const owner = isLead_(me) && p.email ? low_(p.email) : me.email;
      rec.id = uid_(); rec['이메일'] = owner; rec['작성일'] = now_();
      // 팀장이 직접 만든 목표는 바로 승인 상태로 시작합니다
      rec['상태'] = isLead_(me) ? '승인' : '대기';
      if (isLead_(me)) { rec['검토자'] = me.name; rec['검토일'] = now_(); }
      insert_('목표', rec);
      return rec.id;
    });
  },

  goalReview: function (me, p) {
    needLead_(me);
    const decision = ['승인', '반려', '완료', '대기'].indexOf(p.decision) >= 0 ? p.decision : null;
    if (!decision) throw new Error('승인 또는 반려를 선택하세요.');
    if (decision === '반려' && !text_(p.comment)) throw new Error('반려 사유를 적어주세요.');
    return locked_(function () {
      const rec = { '상태': decision, '검토자': me.name, '검토일': now_() };
      // 승인·완료처럼 의견 없이 누르는 처리는 앞서 남긴 팀장 코멘트를 지우지 않습니다
      if (text_(p.comment)) rec['검토의견'] = text_(p.comment, 1000);
      update_('목표', 'id', p.id, rec);
      return true;
    });
  },

  /** 팀장 코멘트: 상태는 그대로 두고 의견만 남기거나 고칩니다(비우면 삭제). 팀원은 목표 카드에서 봅니다 */
  goalCommentSave: function (me, p) {
    needLead_(me);
    return locked_(function () {
      if (!rows_('목표').some(function (x) { return x.id === p.id; })) throw new Error('목표를 찾을 수 없습니다.');
      update_('목표', 'id', p.id, { '검토의견': text_(p.comment, 1000), '검토자': me.name, '검토일': now_() });
      return true;
    });
  },

  goalDelete: function (me, p) {
    return locked_(function () {
      const g = rows_('목표').find(function (x) { return x.id === p.id; });
      if (!g) return true;
      const own = low_(g['이메일']) === me.email;
      if (!isLead_(me) && !(own && g['상태'] !== '승인')) throw new Error('승인된 목표는 팀장만 지울 수 있습니다.');
      remove_('목표', function (x) { return x.id === p.id; });
      remove_('일일체크', function (c) { return c['목표id'] === p.id; });
      return true;
    });
  },

  checkSave: function (me, p) {
    const date = isDate_(p.date) ? p.date : today_();
    if (date > today_()) throw new Error('미래 날짜는 체크할 수 없습니다.');
    const result = p.result === '실패' ? '실패' : '달성';
    const reason = text_(p.reason, 1000);
    if (result === '실패' && !reason) throw new Error('실패 사유를 적어주세요. 팀장과 소통할 때 쓰입니다.');
    return locked_(function () {
      const g = rows_('목표').find(function (x) { return x.id === p.goalId; });
      if (!g) throw new Error('목표를 찾을 수 없습니다.');
      if (low_(g['이메일']) !== me.email) throw new Error('본인 목표만 체크할 수 있습니다.');
      if (g['상태'] !== '승인') throw new Error('팀장 승인 후에 체크할 수 있습니다.');
      if (date < g['시작일'] || date > g['종료일']) throw new Error('목표 기간 밖의 날짜입니다.');
      const rec = {
        '결과': result, '실적': autoKind_(g) ? autoAmt_(g, autoKind_(g), date, date) : num_(p.amount), '메모': text_(p.memo, 1000), '실패사유': result === '실패' ? reason : '',
        '기록시각': now_(),
      };
      const prev = rows_('일일체크').find(function (c) { return c['목표id'] === g.id && c['날짜'] === date; });
      if (prev) {
        // 실패 → 달성으로 바뀌면 소통 기록도 지웁니다
        if (result === '달성') { rec['소통완료'] = ''; rec['소통메모'] = ''; rec['소통시각'] = ''; }
        update_('일일체크', 'id', prev.id, rec);
        return prev.id;
      }
      rec.id = uid_(); rec['목표id'] = g.id; rec['이메일'] = me.email; rec['날짜'] = date;
      insert_('일일체크', rec);
      return rec.id;
    });
  },

  checkUndo: function (me, p) {
    return locked_(function () {
      remove_('일일체크', function (c) {
        return c.id === p.id && low_(c['이메일']) === me.email && c['소통완료'] !== 'Y';
      });
      return true;
    });
  },

  /** 팀장: 실패 사유를 듣고 소통을 마쳤다고 체크 */
  checkTalked: function (me, p) {
    needLead_(me);
    return locked_(function () {
      update_('일일체크', 'id', p.id, p.done === false
        ? { '소통완료': '', '소통메모': '', '소통시각': '' }
        : { '소통완료': 'Y', '소통메모': text_(p.memo, 1000), '소통시각': now_() });
      return true;
    });
  },

  failureList: function (me, p) {
    const emails = scopeEmails_(me, p.email);
    const goals = rows_('목표');
    return rows_('일일체크').filter(function (c) {
      return c['결과'] === '실패' && emails.indexOf(low_(c['이메일'])) >= 0 && (p.all || c['소통완료'] !== 'Y');
    }).map(function (c) {
      const g = goals.find(function (x) { return x.id === c['목표id']; }) || {};
      return checkView_(c, g);
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  },

  /* 캘린더 */
  calendar: function (me, p) {
    const month = /^\d{4}-\d{2}$/.test(p.month || '') ? p.month : monthOf_(today_());
    const from = month + '-01', to = monthEnd_(month);
    const emails = scopeEmails_(me, p.email);
    const events = rows_('일정').filter(function (e) {
      if (e['종료일'] < from || e['시작일'] > to) return false;
      if (e['유형'] !== '개인') return true;
      return isLead_(me) ? (!p.email || low_(e['대상']) === low_(p.email)) : low_(e['대상']) === me.email;
    }).map(function (e) {
      return {
        id: e.id, type: e['유형'], title: e['제목'], start: e['시작일'], end: e['종료일'] || e['시작일'],
        time: e['시간'], who: e['대상'] ? nameOf_(e['대상']) : '', author: e['작성자'], memo: e['메모'],
        mine: e['작성자'] === me.name || low_(e['대상']) === me.email, intra: e['작성자'] === '인트라넷',
      };
    });
    const goals = rows_('목표');
    const checks = rows_('일일체크').filter(function (c) {
      return c['날짜'] >= from && c['날짜'] <= to && emails.indexOf(low_(c['이메일'])) >= 0;
    }).map(function (c) { return checkView_(c, goals.find(function (g) { return g.id === c['목표id']; }) || {}); });
    const deadlines = goals.filter(function (g) {
      return g['상태'] === '승인' && g['종료일'] >= from && g['종료일'] <= to && emails.indexOf(low_(g['이메일'])) >= 0;
    }).map(function (g) { return { date: g['종료일'], title: g['제목'], period: g['기간'], who: nameOf_(g['이메일']) }; });
    // 이미 지난 신청 마감은 보여주지 않습니다(오늘 이후만)
    const mediaDeadlines = mediaNotices_().filter(function (n) {
      return n['마감일'] >= from && n['마감일'] <= to && n['마감일'] >= today_() && (n['중요도'] === '조치필요' || n['중요도'] === '영업기회');
    }).map(function (n) { return { date: n['마감일'], media: n['매체'], title: n['제목'], impact: n['중요도'], url: n['링크'] }; });
    const calls = noteLeads_(emails).filter(function (l) {
      const d = l.next.slice(0, 10);
      return l.open && d >= from && d <= to;
    }).map(function (l) { return { id: l.id, date: l.next.slice(0, 10), time: l.next.slice(11, 16), company: l.company, who: l.who }; });
    return { month: month, events: events, checks: checks, deadlines: deadlines, mediaDeadlines: mediaDeadlines, calls: calls };
  },

  eventSave: function (me, p) {
    const rec = {
      '유형': EVENT_TYPES.indexOf(p.type) >= 0 ? p.type : '팀', '제목': text_(p.title, 200),
      '시작일': isDate_(p.start) ? p.start : today_(), '시간': text_(p.time, 40), '메모': text_(p.memo, 2000),
    };
    rec['종료일'] = isDate_(p.end) && p.end >= rec['시작일'] ? p.end : rec['시작일'];
    if (!rec['제목']) throw new Error('일정 제목을 입력하세요.');
    rec['대상'] = rec['유형'] === '개인' ? (isLead_(me) && p.who ? low_(p.who) : me.email) : '';
    return locked_(function () {
      if (p.id) {
        const e = rows_('일정').find(function (x) { return x.id === p.id; });
        if (!e) throw new Error('일정을 찾을 수 없습니다.');
        if (!isLead_(me) && e['작성자'] !== me.name) throw new Error('본인이 만든 일정만 고칠 수 있습니다.');
        update_('일정', 'id', p.id, rec);
        return p.id;
      }
      rec.id = uid_(); rec['작성자'] = me.name;
      insert_('일정', rec);
      return rec.id;
    });
  },

  eventDelete: function (me, p) {
    return locked_(function () {
      remove_('일정', function (e) { return e.id === p.id && e['작성자'] !== '인트라넷' && (isLead_(me) || e['작성자'] === me.name); });
      return true;
    });
  },

  /* 솔루션 (구글 드라이브 폴더) */
  solutions: function (me) {
    const id = settings_()['솔루션폴더ID'];
    if (!id) return { configured: false };
    const folder = DriveApp.getFolderById(id.replace(/.*folders\//, '').replace(/[?#].*$/, ''));
    const groups = {};
    function add(key, f) {
      (groups[key] = groups[key] || []).push({
        id: f.getId(), name: f.getName(), updated: Utilities.formatDate(f.getLastUpdated(), TZ, 'yyyy-MM-dd HH:mm'),
        size: f.getSize(), url: f.getUrl(), desc: f.getDescription() || '',
        download: 'https://drive.google.com/uc?export=download&id=' + f.getId(),
      });
    }
    const files = folder.getFiles();
    while (files.hasNext()) { const f = files.next(); add(baseName_(f.getName()), f); }
    const subs = folder.getFolders();
    while (subs.hasNext()) {
      const sub = subs.next();
      const fs = sub.getFiles();
      while (fs.hasNext()) add(sub.getName(), fs.next());
    }
    const list = Object.keys(groups).map(function (k) {
      const v = groups[k].sort(function (a, b) { return a.updated < b.updated ? 1 : -1; });
      return { name: k, latest: v[0], older: v.slice(1) };
    }).sort(function (a, b) { return a.latest.updated < b.latest.updated ? 1 : -1; });
    return { configured: true, folderUrl: folder.getUrl(), list: list };
  },

  /** 솔루션 파일 삭제(팀장만). 솔루션 폴더(바로 아래 폴더 포함) 안의 파일만, 드라이브 휴지통으로 보냅니다(30일 안에 되살릴 수 있음) */
  solutionDelete: function (me, p) {
    needLead_(me);
    const id = settings_()['솔루션폴더ID'], want = String(p.id || '');
    if (!id || !want) throw new Error('지울 파일을 찾을 수 없습니다.');
    const folder = DriveApp.getFolderById(id.replace(/.*folders\//, '').replace(/[?#].*$/, ''));
    let hit = null;
    const scan = function (it) { while (!hit && it.hasNext()) { const f = it.next(); if (f.getId() === want) hit = f; } };
    scan(folder.getFiles());
    const subs = folder.getFolders();
    while (!hit && subs.hasNext()) scan(subs.next().getFiles());
    if (!hit) throw new Error('솔루션 폴더에 없는 파일입니다. 이미 지워졌을 수 있어요.');
    const name = hit.getName();
    hit.setTrashed(true);
    return name;
  },

  /* 교육자료·제안서 레퍼런스 (구글 드라이브 폴더): 폴더 안의 폴더 = 분류(두 단계까지), 파일은 최근 수정 순. 삭제는 팀장만(드라이브 휴지통) */
  eduList: function (me) { return driveDocs_('교육자료폴더ID'); },
  eduDelete: function (me, p) { needLead_(me); return driveDocsDelete_('교육자료폴더ID', p.id, '교육자료'); },
  refList: function (me) { return driveDocs_('제안서폴더ID'); },
  refDelete: function (me, p) { needLead_(me); return driveDocsDelete_('제안서폴더ID', p.id, '제안서'); },

  /* 매체별 가이드 */
  guideList: function () {
    guideImport_();
    return rows_('가이드').map(function (g) {
      return {
        id: g.id, media: g['매체'], section: g['구분'], title: g['제목'], body: g['내용'], link: g['링크'],
        order: num_(g['순서']), updated: g['수정일'], images: Number(String(g['이미지'] || '').split('|')[1]) || 0,
      };
    }).sort(function (a, b) { return a.order - b.order; });
  },

  /** 가이드 화면 캡처: 가이드 줄의 '이미지' 칸(드라이브 파일ID|장수)에 적힌 파일만 읽습니다 */
  guideImages: function (me, p) {
    const g = rows_('가이드').find(function (x) { return x.id === p.id; });
    const fid = g ? String(g['이미지'] || '').split('|')[0] : '';
    if (!fid) return { items: [] };
    return JSON.parse(DriveApp.getFileById(fid).getBlob().getDataAsString('UTF-8'));
  },

  guideSave: function (me, p) {
    needLead_(me);
    const rec = {
      '매체': text_(p.media, 60), '구분': GUIDE_SECTIONS.indexOf(p.section) >= 0 ? p.section : GUIDE_SECTIONS[0],
      '제목': text_(p.title, 200), '내용': text_(p.body, 8000), '링크': text_(p.link, 500),
      '순서': num_(p.order) || 100, '수정일': today_(),
    };
    if (!rec['매체'] || !rec['제목']) throw new Error('매체와 제목을 입력하세요.');
    return locked_(function () {
      if (p.id) { update_('가이드', 'id', p.id, rec); return p.id; }
      rec.id = uid_(); insert_('가이드', rec); return rec.id;
    });
  },

  guideDelete: function (me, p) {
    needLead_(me);
    return locked_(function () { remove_('가이드', function (g) { return g.id === p.id; }); return true; });
  },

  /* 계정별 실적 */
  perf: function (me, p) { return perf_(me, p); },

  /* 팀 현황 (팀장) */
  teamStats: function (me, p) {
    needLead_(me);
    const month = /^\d{4}-\d{2}$/.test(p.month || '') ? p.month : monthOf_(today_());
    const goals = rows_('목표');
    const checks = rows_('일일체크');
    const kp = PropertiesService.getScriptProperties();
    return {
      month: month, kick: { token: !!settings_()['깃허브토큰'], last: kp.getProperty('KICK_LAST') || '' },
      members: members_().map(function (m) {
        const mc = checks.filter(function (c) { return low_(c['이메일']) === m.email && monthOf_(c['날짜']) === month; });
        const ok = mc.filter(function (c) { return c['결과'] === '달성'; }).length;
        const fail = mc.length - ok;
        const mg = goals.filter(function (g) { return low_(g['이메일']) === m.email; });
        const unread = unreadAll_(m.email).length;
        return {
          email: m.email, name: m.name, role: m.role, ok: ok, fail: fail,
          rate: mc.length ? Math.round(ok / mc.length * 1000) / 10 : null,
          talkPending: mc.filter(function (c) { return c['결과'] === '실패' && c['소통완료'] !== 'Y'; }).length,
          pending: mg.filter(function (g) { return g['상태'] === '대기'; }).length,
          active: mg.filter(function (g) { return g['상태'] === '승인' && g['종료일'] >= today_(); }).length,
          unread: unread,
          lastCheck: mc.map(function (c) { return c['날짜']; }).sort().pop() || '',
          hasAlert: !!m.code,
        };
      }),
    };
  },

  /** 월별 평가자료 (엑셀로 내려받기 위한 데이터). 팀원은 본인 것만 */
  evaluation: function (me, p) {
    const email = isLead_(me) && p.email ? low_(p.email) : me.email;
    const month = /^\d{4}-\d{2}$/.test(p.month || '') ? p.month : monthOf_(today_());
    const from = month + '-01', to = monthEnd_(month);
    const member = members_().find(function (m) { return m.email === email; });
    if (!member) throw new Error('팀원을 찾을 수 없습니다.');
    const checks = rows_('일일체크');
    const goals = rows_('목표').filter(function (g) {
      return low_(g['이메일']) === email && g['상태'] !== '반려' && g['종료일'] >= from && g['시작일'] <= to;
    });
    const asOf = to < today_() ? to : today_();
    const goalRows = goals.map(function (g) { return goalView_(g, checks, asOf); });
    const monthChecks = checks.filter(function (c) {
      return low_(c['이메일']) === email && c['날짜'] >= from && c['날짜'] <= to;
    }).map(function (c) { return checkView_(c, goals.find(function (g) { return g.id === c['목표id']; }) || {}); })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    const sales = monthSales_(ids_(member), month);
    const calls = noteLogs_([email]).filter(function (c) { const d = c.at.slice(0, 10); return d >= from && d <= to; })
      .sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    return {
      member: { name: member.name, email: member.email, manager: member.manager },
      month: month, generatedAt: now_(), goals: goalRows, checks: monthChecks, sales: sales,
      salesNote: salesSummary_(email, from, asOf), calls: calls,
      tasks: OFF.task ? taskRate_([], [], email, from, asOf) : taskRate_(rows_('할일'), rows_('할일완료'), email, from, asOf),
      usage: usageSummary_(usageRows_(from, asOf)[email]), noticeDelay: noticeDelay_(email, member.name, month),
      workdays: workdays_(from, asOf),
    };
  },

  /** 알리미(크롬 확장) 연결 코드 발급 */
  alertCode: function (me, p) {
    return locked_(function () {
      let code = me.code;
      if (!code || p.renew) {
        code = Utilities.getUuid().replace(/-/g, '');
        update_('팀원', '이메일', me.email, { '알림코드': code });
      }
      const s = settings_();
      const url = s['알림주소'] || s['보드주소'] || ScriptApp.getService().getUrl();
      return { code: code, url: url, connect: url + '#' + code };
    });
  },
};

/* ───────────────────────── 계산 도우미 ───────────────────────── */

function badges_(me) {
  const b = todayBundle_(me);
  const out = {
    unread: unreadAll_(me.email).length,
    todo: b.goals.filter(function (t) { return !t.checked; }).length + b.tasks.length,
    calls: b.calls.length,
  };
  if (isLead_(me)) {
    out.pending = rows_('목표').filter(function (g) { return g['상태'] === '대기'; }).length;
    out.talk = rows_('일일체크').filter(function (c) { return c['결과'] === '실패' && c['소통완료'] !== 'Y'; }).length;
  }
  return out;
}

/** 오늘 체크해야 할 승인 목표 */
function todo_(me) {
  const day = today_();
  const checks = rows_('일일체크');
  return rows_('목표').filter(function (g) {
    return low_(g['이메일']) === me.email && g['상태'] === '승인' && g['시작일'] <= day && g['종료일'] >= day;
  }).map(function (g) {
    const v = goalView_(g, checks, day);
    return { id: v.id, title: v.title, period: v.period, daily: v.daily, unit: v.unit, checked: !!v.todayCheck };
  });
}

/* ── 목표 실적 자동 집계: '신규 계약'(설정 '목표_신규구분')·'계정 맵핑'(신규+이관) = 인트라넷 신규/이관(승인일자), '광고매출'(단위 원·만원·억) = MP AI 매출 ── */
const MAP_KINDS = ['신규', '이관'];
const AUTO_GOAL_LABEL = { newbiz: '인트라 신규/이관 자동 집계', sales: 'MP AI 매출 자동 집계' };
function unitDiv_(u) { return { '원': 1, '천원': 1e3, '만원': 1e4, '백만원': 1e6, '억': 1e8, '억원': 1e8 }[String(u || '').trim()] || 0; }
function autoKind_(g) {
  if (g['분류'] === '신규 계약' || g['분류'] === '계정 맵핑') return 'newbiz';
  if (g['분류'] === '광고매출' && unitDiv_(g['단위'])) return 'sales';
  return '';
}
function newbiz_() {
  if (!MEMO_.__nb) {
    let d = {};
    try { d = JSON.parse(blobRead_('newbiz') || '{}'); } catch (e) { d = {}; }
    MEMO_.__nb = { rows: d.rows || [], kinds: d.kinds || ['신규'] };
  }
  return MEMO_.__nb;
}
/** 자동 집계 실적(기간 f~t). 사람 이름은 팀원 탭의 이름 또는 담당자명과 맞춥니다 */
function autoAmt_(g, kind, f, t) {
  const m = members_().find(function (x) { return x.email === low_(g['이메일']); });
  if (!m) return 0;
  if (kind === 'newbiz') {
    const names = [m.name, m.manager].map(low_);
    const nb = newbiz_(), kinds = g['분류'] === '계정 맵핑' ? MAP_KINDS : nb.kinds;
    return nb.rows.filter(function (r) {
      return kinds.indexOf(r['구분']) >= 0 && r['날짜'] >= f && r['날짜'] <= t && names.indexOf(low_(r['마케터'])) >= 0;
    }).length;
  }
  const byDay = salesByDay_(m);
  const sum = Object.keys(byDay).reduce(function (x, d) { return d >= f && d <= t ? x + byDay[d] : x; }, 0);
  return Math.round(sum / unitDiv_(g['단위']) * 10) / 10;
}

/** 팀원별 일 매출 합계. 매출이 새로 들어올 때까지(최대 6시간) 기억해 시트를 다시 읽지 않습니다 */
function salesByDay_(m) {
  if (MEMO_.__sv === undefined) MEMO_.__sv = PropertiesService.getScriptProperties().getProperty('SALES_VER') || '0';   // 요청당 한 번만
  const key = 'sd|' + MEMO_.__sv + '|' + m.email;
  if (MEMO_[key]) return MEMO_[key];
  const cache = CacheService.getScriptCache();
  let hit = null;
  try { hit = cache.get(key); } catch (e) { hit = null; }
  if (hit) return (MEMO_[key] = JSON.parse(hit));
  const out = {};
  salesRows_(ids_(m)).daily.forEach(function (r) { out[r.date] = (out[r.date] || 0) + r.amt; });
  try { cache.put(key, JSON.stringify(out), 21600); } catch (e) { /* 기억 없이 */ }
  return (MEMO_[key] = out);
}

function goalView_(g, checks, day) {
  const mine = checks.filter(function (c) { return c['목표id'] === g.id; });
  const target = num_(g['목표수치']);
  const auto = g['상태'] === '대기' || g['상태'] === '반려' ? '' : autoKind_(g);
  const sumIn = function (f, t) {
    if (auto) return autoAmt_(g, auto, f, t);
    return mine.filter(function (c) { return c['날짜'] >= f && c['날짜'] <= t; }).reduce(function (x, c) { return x + num_(c['실적']); }, 0);
  };
  const done = sumIn(g['시작일'], day < g['종료일'] ? day : g['종료일']);
  const total = workdays_(g['시작일'], g['종료일']) || 1;
  const until = day < g['시작일'] ? null : (day > g['종료일'] ? g['종료일'] : day);
  const elapsed = until ? workdays_(g['시작일'], until) : 0;
  const expected = target * elapsed / total;
  const ok = mine.filter(function (c) { return c['결과'] === '달성'; }).length;
  const fail = mine.filter(function (c) { return c['결과'] === '실패'; }).length;
  const today = mine.find(function (c) { return c['날짜'] === day; });
  const mon = addDays_(day, -((dt_(day).getUTCDay() + 6) % 7));
  const span = function (f, t) {
    if (f < g['시작일']) f = g['시작일'];
    if (t > g['종료일']) t = g['종료일'];
    if (f > t) return null;
    const got = sumIn(f, t > day ? day : t);
    const tgt = roundAmt_(target * workdays_(f, t) / total, target);
    return { from: f, to: t, target: tgt, done: got, rate: tgt ? Math.round(got / tgt * 1000) / 10 : 0 };
  };
  return {
    id: g.id, email: low_(g['이메일']), who: nameOf_(g['이메일']), period: g['기간'], start: g['시작일'], end: g['종료일'],
    category: g['분류'], title: g['제목'], target: target, unit: g['단위'], plan: g['실행계획'], status: g['상태'],
    comment: g['검토의견'], reviewer: g['검토자'], reviewedAt: g['검토일'], createdAt: g['작성일'],
    achieved: done, rate: target ? Math.round(done / target * 1000) / 10 : 0,
    daily: roundAmt_(target / total, target), workdays: total, elapsed: elapsed,
    expected: roundAmt_(expected, target), pace: until ? Math.round((done - expected) * 10) / 10 : 0,
    ok: ok, fail: fail, talkPending: mine.filter(function (c) { return c['결과'] === '실패' && c['소통완료'] !== 'Y'; }).length,
    todayCheck: today ? checkView_(today, g) : null,
    auto: auto ? AUTO_GOAL_LABEL[auto] : '', autoToday: auto ? sumIn(day, day) : null,
    // 분기 → 이번 달 몫, 분기·월 → 이번 주 몫 (근무일 비율로 자동 계산)
    month: g['기간'] === '분기' ? span(monthOf_(day) + '-01', monthEnd_(monthOf_(day))) : null,
    week: g['기간'] !== '주' ? span(mon, addDays_(mon, 6)) : null,
    active: g['상태'] === '승인' && g['시작일'] <= day && g['종료일'] >= day,
  };
}

function checkView_(c, g) {
  return {
    id: c.id, goalId: c['목표id'], goalTitle: g['제목'] || '(삭제된 목표)', unit: g['단위'] || '',
    email: low_(c['이메일']), who: nameOf_(c['이메일']), date: c['날짜'], result: c['결과'], amount: num_(c['실적']),
    memo: c['메모'], reason: c['실패사유'], talked: c['소통완료'] === 'Y', talkMemo: c['소통메모'], talkedAt: c['소통시각'],
    at: c['기록시각'],
  };
}

function roundAmt_(x, target) {
  if (!(x > 0)) return 0;
  if (target >= 10000) return Math.ceil(x / 1000) * 1000;
  if (Number.isInteger(Number(target))) return Math.ceil(x * 10) / 10;
  return Math.round(x * 100) / 100;
}

/** 설정 key 에 적힌 드라이브 폴더(여러 개 가능)의 파일 목록 */
function driveDocs_(key) {
    const ids = eduFolderIds_(settings_()[key]);
    if (!ids.length) return { configured: false };
    const groups = [], folders = [], failed = [];
    let count = 0;
    const walk = function (f, name, depth) {
      const files = [], it = f.getFiles();
      while (it.hasNext() && count < 500) {
        const x = it.next(), mime = x.getMimeType ? String(x.getMimeType() || '') : '', fid = x.getId();
        const g = EDU_GOOGLE_[mime];
        if (mime === 'application/vnd.google-apps.shortcut' || mime === 'application/vnd.google-apps.folder') continue;
        count++;
        files.push({
          id: fid, name: x.getName(), updated: Utilities.formatDate(x.getLastUpdated(), TZ, 'yyyy-MM-dd HH:mm'), size: x.getSize(), url: x.getUrl(),
          kind: g ? g[0] : (String(x.getName()).match(/\.([A-Za-z0-9]{1,5})$/) || ['', ''])[1].toUpperCase(),
          // 구글 문서·슬라이드·시트는 파일이 아니라서 PDF·엑셀로 바꿔 내려받습니다. 그 밖의 구글 형식(설문 등)은 열기만 됩니다
          download: g ? 'https://docs.google.com/' + g[1] + '/d/' + fid + '/export?format=' + g[2] : mime.indexOf('application/vnd.google-apps') === 0 ? '' : 'https://drive.google.com/uc?export=download&id=' + fid,
        });
      }
      if (files.length) groups.push({ name: name, files: files.sort(function (a, b) { return a.updated < b.updated ? 1 : -1; }) });
      if (depth >= 2) return;
      const subs = f.getFolders(), list = [];
      while (subs.hasNext()) list.push(subs.next());
      list.sort(function (a, b) { return a.getName() < b.getName() ? -1 : 1; }).forEach(function (sub) { walk(sub, (name ? name + ' › ' : '') + sub.getName(), depth + 1); });
    };
    // 폴더를 여러 개 넣으면 폴더 이름이 분류 앞에 붙습니다(예: '제안서 레퍼런스 › HTML'). 하나가 안 열려도 나머지는 보여 줍니다
    ids.forEach(function (id, i) {
      try {
        const folder = DriveApp.getFolderById(id), nm = folder.getName();
        folders.push({ name: nm, url: folder.getUrl() });
        walk(folder, ids.length > 1 ? nm : '', 0);
      } catch (e) {
        if (ids.length === 1) throw e;
        failed.push(i + 1);
      }
    });
    return { configured: true, folderUrl: folders.length ? folders[0].url : '', folders: folders, failed: failed, groups: groups, total: count };
}

/** 그 폴더 안의 파일만 드라이브 휴지통으로 보냅니다(30일 안에 되살릴 수 있음). 팀장 확인은 부르는 쪽에서 */
function driveDocsDelete_(key, fileId, label) {
    const ids = eduFolderIds_(settings_()[key]), want = String(fileId || '');
    if (!ids.length || !want) throw new Error('지울 파일을 찾을 수 없습니다.');
    let hit = null;
    const walk = function (f, depth) {
      const it = f.getFiles();
      while (!hit && it.hasNext()) { const x = it.next(); if (x.getId() === want) hit = x; }
      if (hit || depth >= 2) return;
      const subs = f.getFolders();
      while (!hit && subs.hasNext()) walk(subs.next(), depth + 1);
    };
    ids.forEach(function (id) { if (!hit) { try { walk(DriveApp.getFolderById(id), 0); } catch (e) {} } });
    if (!hit) throw new Error(label + ' 폴더에 없는 파일입니다. 이미 지워졌을 수 있어요.');
    const name = hit.getName();
    hit.setTrashed(true);
    return name;
}

/* 교육자료: 구글 형식 → [표시 이름, 주소 종류, 내려받을 형식] */
const EDU_GOOGLE_ = {
  'application/vnd.google-apps.document': ['구글 문서', 'document', 'pdf'],
  'application/vnd.google-apps.presentation': ['구글 슬라이드', 'presentation', 'pdf'],
  'application/vnd.google-apps.spreadsheet': ['구글 시트', 'spreadsheets', 'xlsx'],
};
function eduFolderId_(v) { return String(v).trim().replace(/.*folders\//, '').replace(/[?#].*$/, ''); }
/** 설정 값에 폴더 주소를 여러 개(줄바꿈·쉼표·빈칸으로 구분) 넣을 수 있습니다 */
function eduFolderIds_(v) {
  const out = [];
  String(v || '').split(/[\s,]+/).forEach(function (x) { const id = eduFolderId_(x); if (id && out.indexOf(id) < 0) out.push(id); });
  return out;
}

function baseName_(name) {
  return String(name).replace(/\.[^.]+$/, '')
    .replace(/[\s_\-()]*(\d{6,8}|\d{4}-\d{2}-\d{2})\)?$/, '')
    .replace(/[\s_\-(]*(v|ver\.?|버전)?\s*\d+(\.\d+)*\)?$/i, '')
    .trim() || name;
}

/* ───────────────────────── 실적 · AHI ───────────────────────── */

/**
 * 담당자 기준으로 실적을 읽습니다. 인트라넷 행은 '인트라넷보충매체'에 있는 매체만 쓰고,
 * 같은 기간·같은 매체를 MP AI가 이미 주고 있으면 빼서(MP AI 우선) 두 번 세지 않습니다.
 */
function salesRows_(managers) {
  const set = {};
  managers.forEach(function (m) { if (m) set[low_(m)] = true; });
  const pick = function (r) { return set[low_(r['담당자'])]; };
  const supplement = salesRules_().supplement;
  const migrated = {};
  function clean(all, keyCol, len) {
    const mpai = {};
    all.forEach(function (r) {
      if (String(r['출처']) === '인트라넷') return;
      const mk = mediaKey_(r['매체']);
      mpai[String(r[keyCol]).slice(0, len) + '|' + mk] = true;
      if (supplement.indexOf(mk) >= 0 && num_(r['매출']) > 0) migrated[mk] = true;
    });
    return all.filter(function (r) {
      if (String(r['출처']) !== '인트라넷') return true;
      const mk = mediaKey_(r['매체']);
      return supplement.indexOf(mk) >= 0 && !mpai[String(r[keyCol]).slice(0, len) + '|' + mk];
    });
  }
  const conv = function (r, keyCol, len, outKey) {
    const o = { media: String(r['매체']), id: String(r['광고주ID']), name: String(r['광고주명']),
      mgr: String(r['담당자']), amt: num_(r['매출']), src: String(r['출처'] || 'MP AI') };
    o[outKey] = String(r[keyCol]).slice(0, len);
    return o;
  };
  return {
    daily: clean(rows_('실적_일별'), '날짜', 10).filter(pick).map(function (r) { return conv(r, '날짜', 10, 'date'); }),
    monthly: clean(rows_('실적_월별'), '월', 7).filter(pick).map(function (r) { return conv(r, '월', 7, 'month'); }),
    migrated: Object.keys(migrated),
  };
}

/** 실적의 '담당자'는 MP AI 담당자 이메일(또는 예전 방식의 이름)이라 둘 다로 찾습니다 */
function ids_(m) { return [m.email, m.manager].filter(String); }
function managersFor_(me, p) {
  if (!isLead_(me)) return ids_(me);
  if (p.email) {
    const m = members_().find(function (x) { return x.email === low_(p.email); });
    return m ? ids_(m) : [];
  }
  return [].concat.apply([], members_().map(ids_));
}

/** 광고주(매체+ID) × 월 매출. 월별 시트를 우선 쓰고, 없는 달은 일별 시트로 채웁니다 */
function monthMatrix_(data) {
  const byMonth = {};
  data.monthly.forEach(function (r) {
    const k = r.media + '|' + r.id;
    (byMonth[r.month] = byMonth[r.month] || {})[k] = ((byMonth[r.month] || {})[k] || 0) + r.amt;
  });
  const fromDaily = {};
  data.daily.forEach(function (r) {
    const m = monthOf_(r.date);
    if (byMonth[m]) return;
    const k = r.media + '|' + r.id;
    (fromDaily[m] = fromDaily[m] || {})[k] = ((fromDaily[m] || {})[k] || 0) + r.amt;
  });
  Object.keys(fromDaily).forEach(function (m) { byMonth[m] = fromDaily[m]; });
  return byMonth;
}

function monthSales_(ids, month) {
  const data = salesRows_(ids);
  const mat = monthMatrix_(data);
  const cur = mat[month] || {};
  const prev = mat[addMonths_(month, -1)] || {};
  const names = {};
  data.monthly.concat(data.daily).forEach(function (r) { names[r.media + '|' + r.id] = r.name; });
  const media = {};
  Object.keys(cur).concat(Object.keys(prev)).forEach(function (k) {
    const md = k.split('|')[0];
    media[md] = media[md] || { media: md, cur: 0, prev: 0 };
  });
  Object.keys(cur).forEach(function (k) { media[k.split('|')[0]].cur += cur[k]; });
  Object.keys(prev).forEach(function (k) { media[k.split('|')[0]].prev += prev[k]; });
  const keys = {};
  Object.keys(cur).concat(Object.keys(prev)).forEach(function (k) { keys[k] = true; });
  const accounts = Object.keys(keys).map(function (k) {
    return { media: k.split('|')[0], id: k.split('|')[1], name: names[k] || '', cur: cur[k] || 0, prev: prev[k] || 0 };
  }).sort(function (a, b) { return b.cur - a.cur; });
  const sum = function (o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); };
  return {
    hasData: Object.keys(mat).length > 0, total: sum(cur), prevTotal: sum(prev),
    media: Object.keys(media).map(function (k) { return media[k]; }).sort(function (a, b) { return b.cur - a.cur; }),
    accounts: accounts,
  };
}

function perf_(me, p) {
  const managers = managersFor_(me, p);
  const data = salesRows_(managers);
  const s = settings_();
  if (!data.daily.length && !data.monthly.length) {
    return { empty: true, managers: managers, interns: interns_(me, p, []) };
  }
  const names = {};
  data.monthly.concat(data.daily).forEach(function (r) { names[r.media + '|' + r.id] = r.name; });

  const out = { empty: false, managers: managers, migrated: data.migrated, supplement: list_(s['인트라넷보충매체']), interns: interns_(me, p, data.daily) };
  if (data.daily.length) {
    // 최근일 = 데이터가 다 들어온 날(그날 합계가 앞선 7일 평균의 절반 이상). 아직 덜 들어온 날은 건너뜀(가짜 '소진중단' 방지)
    const byDay = {};
    data.daily.forEach(function (r) { byDay[r.date] = (byDay[r.date] || 0) + r.amt; });
    const days = Object.keys(byDay).sort();
    let latest = days[days.length - 1];
    for (let i = days.length - 1; i > 0; i--) {
      const prev = days.slice(Math.max(0, i - 7), i);
      const avg = prev.reduce(function (t, d) { return t + byDay[d]; }, 0) / prev.length;
      if (byDay[days[i]] >= avg * 0.5) { latest = days[i]; break; }
      latest = days[i - 1];
    }
    const cm = monthOf_(latest), day = latest.slice(8, 10);
    const pm = addMonths_(cm, -1);
    const pmTo = pm + '-' + day <= monthEnd_(pm) ? pm + '-' + day : monthEnd_(pm);
    const hasPrevDaily = data.daily.some(function (r) { return monthOf_(r.date) === pm; });
    const d7 = addDays_(latest, -7);
    // 주간: 이번 주 월요일~최근일 vs 전주 같은 기간
    const wk = addDays_(latest, -((dt_(latest).getUTCDay() + 6) % 7)), pwk = addDays_(wk, -7), pwTo = addDays_(latest, -7);
    const media = {}, acc = {};
    const trend = {};
    data.daily.forEach(function (r) {
      const k = r.media + '|' + r.id;
      const a = acc[k] = acc[k] || { media: r.media, id: r.id, name: r.name, mtd: 0, prevMtd: 0, last: 0, avg7: 0, same: 0, wtd: 0, prevWtd: 0 };
      const md = media[r.media] = media[r.media] || { media: r.media, mtd: 0, prevMtd: 0, last: 0, avg7: 0, same: 0, wtd: 0, prevWtd: 0 };
      if (r.date === d7) { a.same += r.amt; md.same += r.amt; }
      if (r.date >= wk && r.date <= latest) { a.wtd += r.amt; md.wtd += r.amt; }
      if (r.date >= pwk && r.date <= pwTo) { a.prevWtd += r.amt; md.prevWtd += r.amt; }
      if (monthOf_(r.date) === cm && r.date <= latest) { a.mtd += r.amt; md.mtd += r.amt; }
      if (r.date >= pm + '-01' && r.date <= pmTo) { a.prevMtd += r.amt; md.prevMtd += r.amt; }
      if (r.date === latest) { a.last += r.amt; md.last += r.amt; }
      if (r.date >= d7 && r.date < latest) { a.avg7 += r.amt / 7; md.avg7 += r.amt / 7; }
      if (r.date > addDays_(latest, -30)) trend[r.date] = (trend[r.date] || 0) + r.amt;
    });
    const drop = num_(s['경고_계정하락'] || 30) / 100;
    const accounts = Object.keys(acc).map(function (k) {
      const a = acc[k];
      a.status = '';
      if (a.avg7 >= 10000 && a.last === 0) a.status = '소진중단';
      else if (a.avg7 >= 10000 && a.last < a.avg7 * (1 - drop)) a.status = '하락';
      return a;
    });
    const sum = function (arr, f) { return arr.reduce(function (t, x) { return t + x[f]; }, 0); };
    const mediaList = Object.keys(media).map(function (k) { return media[k]; }).sort(function (a, b) { return b.mtd - a.mtd; });
    const trendList = [];
    for (let d = addDays_(latest, -29); d <= latest; d = addDays_(d, 1)) trendList.push({ date: d, amt: trend[d] || 0 });
    out.daily = {
      latest: latest, month: cm, prevMonth: pm, prevTo: pmTo, hasPrev: hasPrevDaily,
      mtd: sum(mediaList, 'mtd'), prevMtd: sum(mediaList, 'prevMtd'), last: sum(mediaList, 'last'), avg7: sum(mediaList, 'avg7'),
      sameDay: d7, same: sum(mediaList, 'same'), hasSame: data.daily.some(function (r) { return r.date === d7; }),
      weekFrom: wk, prevWeekFrom: pwk, prevWeekTo: pwTo, wtd: sum(mediaList, 'wtd'), prevWtd: sum(mediaList, 'prevWtd'),
      hasPrevWeek: data.daily.some(function (r) { return r.date <= pwTo && r.date >= pwk; }),
      media: mediaList,
      accounts: accounts.sort(function (a, b) { return (b.mtd - b.prevMtd) - (a.mtd - a.prevMtd); }),
      alerts: accounts.filter(function (a) { return a.status; }).sort(function (a, b) { return b.avg7 - a.avg7; }),
      trend: trendList,
      // MP AI(팀장 알리미) 매출이 마지막으로 들어온 날. 어제보다 이전이면 화면에 안내
      mpLatest: data.daily.reduce(function (m, r) { return r.src !== '인트라넷' && r.date > m ? r.date : m; }, ''),
      yesterday: addDays_(today_(), -1),
    };
  }
  const mat = monthMatrix_(data);
  const nowM = out.daily ? out.daily.month : Object.keys(mat).sort().pop();
  const months = [-3, -2, -1, 0].map(function (n) { return addMonths_(nowM, n); });
  const mm = {};
  months.forEach(function (m, i) {
    Object.keys(mat[m] || {}).forEach(function (k) {
      const md = k.split('|')[0];
      (mm[md] = mm[md] || [0, 0, 0, 0])[i] += mat[m][k];
    });
  });
  out.months = {
    months: months, has: months.map(function (m) { return !!mat[m]; }),
    media: Object.keys(mm).map(function (k) { return { media: k, amts: mm[k] }; }).sort(function (a, b) { return b.amts[3] - a.amts[3] || b.amts[2] - a.amts[2]; }),
  };
  out.ahi = ahi_(mat, names, data.daily, s);
  return out;
}

/**
 * AHI 원재료 지표. 점수 구간표 없이 "전월보다 얼마나 나빠졌나"로만 경고합니다.
 * 기준 달(M) = 마지막으로 끝난 달, 비교 달(P) = 그 전 달.
 */
function ahi_(mat, names, daily, s) {
  const months = Object.keys(mat).sort();
  if (!months.length) return null;
  let last = months[months.length - 1];
  const latestDay = daily.reduce(function (m, r) { return r.date > m ? r.date : m; }, '');
  if (latestDay && monthOf_(latestDay) === last && latestDay < monthEnd_(last)) last = addMonths_(last, -1);
  const M = last, P = addMonths_(M, -1);
  const firstMonth = {};
  months.forEach(function (m) {
    Object.keys(mat[m]).forEach(function (k) { if (mat[m][k] > 0 && !firstMonth[k]) firstMonth[k] = m; });
  });
  const dataStart = months[0];
  const active = function (m) {
    const o = mat[m] || {};
    return Object.keys(o).filter(function (k) { return o[k] > 0; });
  };
  const rev = function (m, k) { return (mat[m] || {})[k] || 0; };

  function calc(m) {
    const m3 = addMonths_(m, -3), m1 = addMonths_(m, -1);
    const enough3 = dataStart <= m3, enough6 = dataStart <= addMonths_(m, -6);
    const aNow = active(m), a3 = active(m3), a1 = active(m1);
    const inNow = {}; aNow.forEach(function (k) { inNow[k] = true; });
    const kept = a3.filter(function (k) { return inNow[k]; });
    const total = aNow.reduce(function (t, k) { return t + rev(m, k); }, 0);
    // 신규 정착률: 최근(3~5개월 전) 처음 집행한 광고주 중 3개월 뒤에도 살아있는 비율
    const cohort = Object.keys(firstMonth).filter(function (k) {
      return firstMonth[k] >= addMonths_(m, -5) && firstMonth[k] <= m3 && firstMonth[k] > dataStart;
    });
    const settled = cohort.filter(function (k) { return rev(addMonths_(firstMonth[k], 3), k) > 0; });
    const newRev = aNow.filter(function (k) { return firstMonth[k] >= addMonths_(m, -5) && firstMonth[k] > dataStart; })
      .reduce(function (t, k) { return t + rev(m, k); }, 0);
    const hhi = aNow.reduce(function (t, k) { const sh = rev(m, k) / (total || 1); return t + sh * sh; }, 0);
    const tenure = aNow.reduce(function (t, k) {
      const age = monthsBetween_(firstMonth[k], m) + 1;
      return t + rev(m, k) * Math.min(12, age);
    }, 0) / (total || 1);
    return {
      retention: enough3 && a3.length ? kept.length / a3.length * 100 : null,
      growth: enough3 && kept.length ? (kept.reduce(function (t, k) { return t + rev(m, k); }, 0) /
        (kept.reduce(function (t, k) { return t + rev(m3, k); }, 0) || 1) - 1) * 100 : null,
      dormancy: a1.length && dataStart <= m1 ? a1.filter(function (k) { return !inNow[k]; }).length / a1.length * 100 : null,
      settle: cohort.length >= 3 ? settled.length / cohort.length * 100 : null,
      settleN: cohort.length,
      newShare: enough6 && total ? newRev / total * 100 : null,
      effective: total ? 1 / hhi : null,
      tenure: total && enough6 ? tenure : null,
      active: aNow.length, total: total,
    };
  }

  const cur = calc(M), prev = calc(P);
  const t = {
    rate: num_(s['경고_비율하락'] || 5), growth: num_(s['경고_성장률하락'] || 5),
    dorm: num_(s['경고_휴면상승'] || 3), eff: num_(s['경고_유효광고주감소'] || 10),
  };
  const defs = [
    { key: 'settle', axis: '신규', weight: 30, label: '신규 정착률', unit: '%', good: 'up', th: t.rate,
      hint: '최근 새로 시작한 광고주가 3개월 뒤에도 집행 중인 비율' },
    { key: 'newShare', axis: '신규', weight: 30, label: '신규 매출 비중', unit: '%', good: 'up', th: t.rate,
      hint: '이번 달 매출 중 최근 6개월 안에 시작한 광고주 몫' },
    { key: 'retention', axis: '유지', weight: 25, label: '3개월 유지율', unit: '%', good: 'up', th: t.rate,
      hint: '3개월 전 집행 광고주 중 지금도 집행 중인 비율' },
    { key: 'growth', axis: '성장', weight: 25, label: '동일 광고주 성장률', unit: '%', good: 'up', th: t.growth,
      hint: '계속 담당한 광고주의 매출이 3개월 전보다 늘었나' },
    { key: 'dormancy', axis: '리스크', weight: 15, label: '휴면 전환율', unit: '%', good: 'down', th: t.dorm,
      hint: '지난달 집행 광고주 중 이번 달 집행이 멈춘 비율' },
    { key: 'effective', axis: '리스크', weight: 15, label: '유효 광고주 수', unit: '곳', good: 'up', th: t.eff, relative: true,
      hint: '매출이 실제로 몇 곳에 나뉘어 있나(쏠림이 클수록 작아짐)' },
    { key: 'tenure', axis: '지속', weight: 5, label: '평균 거래 기간', unit: '개월', good: 'up', th: null,
      hint: '매출 가중 평균 거래 기간(최대 12개월)' },
  ];
  const metrics = defs.map(function (d) {
    const c = cur[d.key], pv = prev[d.key];
    let delta = null, warn = false;
    if (c !== null && pv !== null) {
      delta = d.relative ? (pv ? (c / pv - 1) * 100 : 0) : c - pv;
      const worse = d.good === 'up' ? -delta : delta;
      warn = d.th !== null && worse >= d.th;
    }
    return {
      key: d.key, axis: d.axis, weight: d.weight, label: d.label, unit: d.unit, good: d.good, hint: d.hint,
      cur: c === null ? null : Math.round(c * 10) / 10, prev: pv === null ? null : Math.round(pv * 10) / 10,
      delta: delta === null ? null : Math.round(delta * 10) / 10, deltaUnit: d.relative ? '%' : (d.unit === '%' ? '%p' : d.unit),
      warn: warn, note: d.key === 'settle' && c === null ? '판정할 신규가 3곳 미만이거나 이력이 부족합니다' : '',
    };
  });
  // 경고는 비중이 큰 축부터 보여줍니다
  metrics.sort(function (a, b) { return (b.warn - a.warn) || (b.weight - a.weight); });
  return {
    month: M, prevMonth: P, dataStart: dataStart, metrics: metrics, active: cur.active, total: cur.total,
    lost: active(P).filter(function (k) { return !(mat[M] || {})[k]; }).map(function (k) {
      return { media: k.split('|')[0], id: k.split('|')[1], name: names[k] || '', prev: rev(P, k) };
    }).sort(function (a, b) { return b.prev - a.prev; }).slice(0, 10),
  };
}

function monthsBetween_(a, b) {
  return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
}

/* ───────────────────────── 알리미(크롬 확장)용 ───────────────────────── */

function alerts_(code) {
  if (!code || code.length < 16) return { ok: false, error: '연결 코드가 없습니다.' };
  const m = members_().find(function (x) { return x.code && x.code === code; });
  if (!m) return { ok: false, error: '연결 코드가 맞지 않습니다. 보드에서 새 코드를 받아 다시 연결하세요.' };
  const unread = unreadAll_(m.email);
  const s = settings_();
  const out = {
    ok: true, name: m.name, role: m.role, today: today_(), hour: hour_(),
    morningHour: num_(s['아침알림시각'] || 9), board: s['보드주소'] || ScriptApp.getService().getUrl(),
    unread: unread,
  };
  // 영업노트 연락 알림: 오늘 연락할 가망건(시각 포함)과 오늘 할일
  const b = todayBundle_(m);
  out.todo = b.goals;   // 같은 계산을 두 번 하지 않음
  // 기존 '내 할 일' 앱이 이미 연락 알림을 주므로 기본은 끔(겹치지 않게). 설정 탭 '영업노트알림' = 켜기 이면 알리미도 알림
  out.calls = s['영업노트알림'] === '켜기' ? b.calls : [];
  out.tasks = b.tasks.map(function (t) { return { id: t.id, kind: t.kind, title: t.title, time: t.time }; });
  out.now = now_();
  useMark_(m.email, '알리미');
  if (m.role === 'lead') {
    out.pending = rows_('목표').filter(function (g) { return g['상태'] === '대기'; }).length;
    out.talk = rows_('일일체크').filter(function (c) { return c['결과'] === '실패' && c['소통완료'] !== 'Y'; }).length;
    out.syncHour = num_(s['수집시각'] || 11);
    out.lastSync = s['마지막수집'] || '';
    out.adHist = TABS.some(function (t) { return t.id === 'ad'; });   // 알리미가 광고센터 변경이력을 가져와도 되는지
    out.adv = !OFF.promo && num_(PropertiesService.getScriptProperties().getProperty('ADV_ON')) > 0;   // 애드부스트 한도 알림 대상이 있는지(있으면 1시간마다 확인)
  }
  return out;
}

/* ───────────────────────── 영업노트 · 할일 · 오늘 · 이용 기록 ───────────────────────── */

/* 영업노트는 기존 '영업노트' 앱(영업노트_DB 시트)에서 저장하고, 원보드는 읽어서 보여주기만 합니다. */
const NOTE_OPEN = ['신규', '연락중', '제안발송', '미팅'];
const NOTE_GRADES = ['상', '중', '하'];
const TASK_KINDS = ['관리', '영업'];
const TASK_REPEATS = ['없음', '매일', '평일', '매주', '매월'];
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 'yyyy-MM-dd HH:mm' 로 맞춤. 날짜만 오면 오전 10시, 알 수 없으면 '' */
function dtText_(v) {
  const s = String(v || '').trim().replace('T', ' ').slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) return s;
  if (isDate_(s.slice(0, 10)) && s.length === 10) return s + ' 10:00';
  return '';
}
function short_(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; }

/** 영업노트_DB 위치: 설정 탭 '영업노트DB'(주소 또는 ID) → 없으면 드라이브에서 '영업노트_DB' 시트를 찾아 기억 */
function noteDbId_() {
  const set = settings_()['영업노트DB'];
  if (set) return set.replace(/.*\/d\//, '').replace(/[\/?#].*$/, '').trim();
  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty('NOTE_DB');
  if (saved) return saved;
  const it = DriveApp.getFilesByName('영업노트_DB');
  let best = null;
  while (it.hasNext()) {
    const f = it.next();
    if (f.getMimeType() !== 'application/vnd.google-apps.spreadsheet') continue;
    if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f;
  }
  if (!best) return '';
  props.setProperty('NOTE_DB', best.getId());
  return best.getId();
}

/** 영업노트_DB 의 가망건·연락이력. 2분 동안 기억해서 매번 다른 시트를 열지 않습니다. */
function noteDb_() {
  if (OFF.sales) return { leads: [], logs: [], error: '' };
  if (MEMO_.__note) return MEMO_.__note;
  const cache = CacheService.getScriptCache();
  let txt = null;
  try { txt = cache.get('noteDb'); } catch (e) { txt = null; }
  if (txt) return (MEMO_.__note = JSON.parse(txt));
  const out = { leads: [], logs: [], error: '' };
  try {
    const id = noteDbId_();
    if (!id) throw new Error("영업노트_DB 시트를 찾지 못했어요. 시트 '설정' 탭에 키 '영업노트DB', 값에 그 시트 주소를 넣어 주세요.");
    const ss = SpreadsheetApp.openById(id);
    out.leads = tableRows_(ss.getSheetByName('가망건'));
    out.logs = tableRows_(ss.getSheetByName('연락이력'));
  } catch (e) {
    out.error = String(e && e.message || e);
  }
  MEMO_.__note = out;
  if (!out.error) { try { cache.put('noteDb', JSON.stringify(out), 120); } catch (e) { /* 너무 크면 기억 없이 */ } }
  return out;
}

function noteTime_(v) {
  const m = String(v || '').match(/(\d{1,2}):(\d{2})(?!.*\d{1,2}:\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}

function noteView_(r, day, nowS) {
  const d = String(r['다음연락일'] || '').slice(0, 10), t = noteTime_(r['연락시간']);
  const status = r['상태'] || '신규';
  const open = NOTE_OPEN.indexOf(status) >= 0;
  const next = isDate_(d) ? d + (t ? ' ' + t : '') : '';
  const end = next.length === 10 ? next + ' 23:59' : next;
  return {
    id: String(r['ID']), email: low_(r['영업자이메일']), who: r['영업자'] || nameOf_(r['영업자이메일']),
    company: r['업체명'], person: r['담당자'], phone: r['연락처'], mail: r['이메일'], industry: r['업종'],
    grade: NOTE_GRADES.indexOf(r['가망도']) >= 0 ? r['가망도'] : '미정', status: status, next: next, memo: r['메모'],
    lastContact: String(r['최근연락일'] || '').slice(0, 10), created: String(r['등록일시'] || '').slice(0, 16),
    updated: String(r['수정일시'] || '').slice(0, 16), open: open,
    due: open && !!next && next.slice(0, 10) <= day, overdue: open && !!next && end < nowS,
  };
}

function noteLeads_(emails) {
  const day = today_(), nowS = now_();
  return noteDb_().leads.filter(function (r) { return r['ID'] && emails.indexOf(low_(r['영업자이메일'])) >= 0; })
    .map(function (r) { return noteView_(r, day, nowS); });
}

function noteLogs_(emails) {
  return noteDb_().logs.filter(function (c) { return emails.indexOf(low_(c['영업자이메일'])) >= 0; }).map(noteLogView_);
}

function noteLogView_(c) {
  const d = String(c['다음연락일'] || '').slice(0, 10), t = noteTime_(c['연락시간']);
  return { leadId: String(c['가망건ID']), at: String(c['일시'] || '').slice(0, 16), company: c['업체명'], result: c['방식'],
    memo: c['내용'], next: isDate_(d) ? d + (t ? ' ' + t : '') : '', by: c['영업자'] };
}

/** 할일이 그 날짜에 해야 하는 날인지 */
function occurs_(t, day) {
  if (t['상태'] === '보관') return false;
  const start = String(t['시작일'] || '').slice(0, 10);
  if (start && day < start) return false;
  const rep = t['반복'] || '없음', w = dt_(day).getUTCDay();
  if (rep === '매일') return true;
  if (rep === '평일') return w > 0 && w < 6;
  if (rep === '매주') return String(t['반복값'] || '').split(',').indexOf(WEEKDAYS[w]) >= 0;
  if (rep === '매월') {
    const want = Number(t['반복값']) || 1, last = Number(monthEnd_(monthOf_(day)).slice(8));
    return Number(day.slice(8)) === Math.min(want, last);
  }
  return String(t['기한']) === day;
}

function taskView_(t, done, day) {
  const rep = t['반복'] || '없음';
  const mine = done.filter(function (d) { return d['할일id'] === t.id; });
  const doneEver = mine.length > 0;
  const doneToday = mine.some(function (d) { return d['날짜'] === day; });
  const once = rep === '없음';
  const today = once ? (!doneEver && String(t['기한'] || '') <= day && !!t['기한']) || (doneEver && mine.some(function (d) { return d['날짜'] === day; }))
    : occurs_(t, day);
  return {
    id: t.id, email: low_(t['이메일']), who: nameOf_(t['이메일']), kind: t['분류'], title: t['제목'], company: t['업체'] || '', memo: t['메모'],
    repeat: rep, repeatValue: t['반복값'], due: t['기한'], time: t['시간'], archived: t['상태'] === '보관',
    today: today, done: once ? doneEver : doneToday, overdue: once && !doneEver && !!t['기한'] && t['기한'] < day,
    lastDone: mine.map(function (d) { return d['날짜']; }).sort().pop() || '',
  };
}

/** 기간 안에 해야 했던 할일 횟수와 완료 횟수 */
function taskRate_(tasks, done, email, from, to) {
  let need = 0, ok = 0;
  tasks.filter(function (t) { return low_(t['이메일']) === email; }).forEach(function (t) {
    const mine = done.filter(function (d) { return d['할일id'] === t.id; });
    if ((t['반복'] || '없음') === '없음') {
      if (t['기한'] && t['기한'] >= from && t['기한'] <= to) { need++; if (mine.length) ok++; }
      return;
    }
    for (let d = from; d <= to; d = addDays_(d, 1)) {
      if (!occurs_(t, d)) continue;
      need++;
      if (mine.some(function (x) { return x['날짜'] === d; })) ok++;
    }
  });
  return { need: need, ok: ok, rate: need ? Math.round(ok / need * 1000) / 10 : null };
}

/** 오늘 묶음: 오늘(또는 밀린) 연락할 가망건 + 오늘 할일 + 오늘 목표 */
function todayBundle_(m) {
  const day = today_();
  const calls = noteLeads_([m.email]).filter(function (l) { return l.due; }).map(function (l) {
    return { id: l.id, company: l.company, at: l.next, memo: short_(l.memo, 60), phone: l.phone, grade: l.grade, overdue: l.overdue };
  }).sort(function (a, b) { return a.at < b.at ? -1 : 1; });
  const done = OFF.task ? [] : rows_('할일완료');
  const tasks = OFF.task ? [] : rows_('할일').filter(function (t) { return low_(t['이메일']) === m.email; })
    .map(function (t) { return taskView_(t, done, day); })
    .filter(function (t) { return t.today && !t.done && !t.archived; });
  return { calls: calls, tasks: tasks, goals: todo_(m) };
}

/* ── 이용 기록: 스크립트 저장소에 하루치를 모았다가, 다음 날 첫 요청 때 '이용기록' 시트에 한 번에 씀 ── */
const USAGE_TAB_ = {
  bootstrap: '접속', perf: '실적', goalList: '액션플랜', leadList: '영업노트', taskList: '할일', noticeList: '공지', solutions: '솔루션', eduList: '교육자료', refList: '제안서', anList: '계정분석', rptList: '세팅서포터',
  guideList: '가이드', calendar: '캘린더', teamStats: '팀현황', adList: '광고관리',
};

function useMark_(email, key) {
  try {
    const props = PropertiesService.getScriptProperties();
    const day = today_(), k = 'U|' + day + '|' + email, t = now_().slice(11);
    const o = JSON.parse(props.getProperty(k) || '{}');
    if (key === '알리미') o.al = t;
    else { if (!o.f) o.f = t; o.l = t; }
    o[key] = (o[key] || 0) + 1;
    props.setProperty(k, JSON.stringify(o));
    flushUsage_(props, day);
  } catch (e) { /* 기록 실패는 화면 동작에 영향 주지 않음 */ }
}

function flushUsage_(props, day) {
  if (props.getProperty('U|flushed') === day) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(0)) return;
  try {
    if (props.getProperty('U|flushed') === day) return;
    const all = props.getProperties(), rows = [], gone = [];
    Object.keys(all).forEach(function (k) {
      const p = k.split('|');
      if (p[0] === 'U' && p.length === 3 && p[1] < day) { rows.push([p[1], p[2], all[k]]); gone.push(k); }
    });
    if (rows.length) appendRows_('이용기록', rows);
    gone.forEach(function (k) { props.deleteProperty(k); });
    props.setProperty('U|flushed', day);
  } finally { lock.releaseLock(); }
}

/** 여러 줄을 한 번에 추가 */
function appendRows_(name, rows) {
  forget_(name);
  const sh = sheet_(name);
  const start = sh.getLastRow() + 1;
  sh.getRange(start, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows);
}

/** 이용 기록 읽기: 시트(지난 날) + 저장소(오늘) → {email: {날짜: 기록}} */
function usageRows_(from, to) {
  const out = {};
  const put = function (day, email, o) { (out[low_(email)] = out[low_(email)] || {})[day] = o; };
  rows_('이용기록').forEach(function (r) {
    const d = String(r['날짜']).slice(0, 10);
    if (d >= from && d <= to) { try { put(d, r['이메일'], JSON.parse(r['기록'])); } catch (e) { /* 깨진 줄 무시 */ } }
  });
  const all = PropertiesService.getScriptProperties().getProperties();
  Object.keys(all).forEach(function (k) {
    const p = k.split('|');
    if (p[0] === 'U' && p.length === 3 && p[1] >= from && p[1] <= to) { try { put(p[1], p[2], JSON.parse(all[k])); } catch (e) { /* 무시 */ } }
  });
  return out;
}

function usageSummary_(byDay) {
  const days = Object.keys(byDay || {}).sort();
  const sum = { days: 0, opens: 0, tabs: {}, popups: 0, downloads: 0, last: '', alerter: '' };
  days.forEach(function (d) {
    const o = byDay[d];
    if (o['접속'] || o.f) sum.days++;
    sum.opens += o['접속'] || 0;
    Object.keys(USAGE_TAB_).forEach(function (a) { const k = USAGE_TAB_[a]; if (k !== '접속' && o[k]) sum.tabs[k] = (sum.tabs[k] || 0) + o[k]; });
    sum.popups += o['공지팝업'] || 0;
    sum.downloads += o['다운로드'] || 0;
    if (o.l) sum.last = d + ' ' + o.l;
    if (o.al) sum.alerter = d + ' ' + o.al;
  });
  return sum;
}

/** 공지 확인까지 걸린 평균 시간(분): 그 달에 올라온 남의 공지 기준 */
function noticeDelay_(email, name, month) {
  const notices = rows_('공지').filter(function (n) { return monthOf_(n['작성일']) === month; });
  const acks = rows_('공지확인');
  const mins = [];
  notices.forEach(function (n) {
    const a = acks.find(function (x) { return x['공지id'] === n.id && low_(x['이메일']) === email; });
    if (!a || n['작성자'] === name) return; // 본인이 쓴 공지는 제외
    const diff = (new Date(String(a['확인시각']).replace(' ', 'T') + ':00+09:00') - new Date(String(n['작성일']).replace(' ', 'T') + ':00+09:00')) / 60000;
    if (diff >= 0 && diff < 60 * 24 * 31) mins.push(diff);
  });
  return mins.length ? Math.round(mins.reduce(function (s, x) { return s + x; }, 0) / mins.length) : null;
}

/** 영업노트 한 달 요약 */
function salesSummary_(email, from, to) {
  const leads = noteLeads_([email]);
  const calls = noteLogs_([email]).filter(function (c) { const d = c.at.slice(0, 10); return d >= from && d <= to; });
  return {
    open: leads.filter(function (l) { return l.open; }).length,
    added: leads.filter(function (l) { const d = l.created.slice(0, 10); return d >= from && d <= to; }).length,
    contracts: leads.filter(function (l) { const d = l.updated.slice(0, 10); return l.status === '계약' && d >= from && d <= to; }).length,
    calls: calls.length,
    overdue: leads.filter(function (l) { return l.overdue; }).length,
  };
}

const SALES_ACTIONS = {
  /** 영업노트_DB 의 내 가망건(팀장은 전체·팀원 선택). 저장·수정은 기존 영업노트 앱에서 합니다. */
  leadList: function (me, p) {
    const emails = scopeEmails_(me, p.email);
    const db = noteDb_();
    return { leads: noteLeads_(emails), error: db.error, app: settings_()['영업노트주소'] || '' };
  },

  leadHistory: function (me, p) {
    const r = noteDb_().leads.find(function (x) { return String(x['ID']) === String(p.id); });
    if (!r) throw new Error('가망건을 찾을 수 없습니다.');
    if (!isLead_(me) && low_(r['영업자이메일']) !== me.email) throw new Error('본인 가망건만 볼 수 있습니다.');
    return noteDb_().logs.filter(function (c) { return String(c['가망건ID']) === String(p.id); }).map(noteLogView_)
      .sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  },

  taskList: function (me, p) {
    const emails = scopeEmails_(me, p.email);
    const day = today_();
    const done = rows_('할일완료');
    return rows_('할일').filter(function (t) { return emails.indexOf(low_(t['이메일'])) >= 0 && t['상태'] !== '보관'; })
      .map(function (t) { return taskView_(t, done, day); })
      .sort(function (a, b) { return (b.today - a.today) || (a.done - b.done) || ((a.time || '99') < (b.time || '99') ? -1 : 1); });
  },

  taskSave: function (me, p) {
    const rep = TASK_REPEATS.indexOf(p.repeat) >= 0 ? p.repeat : '없음';
    const rec = {
      '분류': TASK_KINDS.indexOf(p.kind) >= 0 ? p.kind : '관리', '제목': text_(p.title, 200), '업체': text_(p.company, 60), '메모': text_(p.memo, 2000),
      '반복': rep, '반복값': rep === '매주' ? text_(p.repeatValue, 20) : rep === '매월' ? String(Math.min(31, Math.max(1, num_(p.repeatValue) || 1))) : '',
      '기한': rep === '없음' ? (isDate_(p.due) ? p.due : today_()) : '', '시간': /^\d{2}:\d{2}$/.test(p.time || '') ? p.time : '',
    };
    if (!rec['제목']) throw new Error('할일을 입력하세요.');
    if (rep === '매주' && !rec['반복값']) throw new Error('반복할 요일을 고르세요.');
    return locked_(function () {
      taskCols_();
      if (p.id) {
        const t = rows_('할일').find(function (x) { return x.id === p.id; });
        if (!t) throw new Error('할일을 찾을 수 없습니다.');
        if (!isLead_(me) && low_(t['이메일']) !== me.email) throw new Error('본인 할일만 고칠 수 있습니다.');
        update_('할일', 'id', p.id, rec);
        return p.id;
      }
      rec.id = uid_(); rec['이메일'] = isLead_(me) && p.email ? low_(p.email) : me.email;
      rec['시작일'] = today_(); rec['상태'] = '사용'; rec['작성일'] = now_();
      insert_('할일', rec);
      return rec.id;
    });
  },

  /** 삭제 대신 보관: 지난 완료 기록(완료율)은 남깁니다 */
  taskDelete: function (me, p) {
    return locked_(function () {
      const t = rows_('할일').find(function (x) { return x.id === p.id; });
      if (!t) return true;
      if (!isLead_(me) && low_(t['이메일']) !== me.email) throw new Error('본인 할일만 지울 수 있습니다.');
      update_('할일', 'id', p.id, { '상태': '보관' });
      return true;
    });
  },

  taskDone: function (me, p) {
    const day = isDate_(p.date) ? p.date : today_();
    return locked_(function () {
      const t = rows_('할일').find(function (x) { return x.id === p.id; });
      if (!t) throw new Error('할일을 찾을 수 없습니다.');
      if (low_(t['이메일']) !== me.email) throw new Error('본인 할일만 체크할 수 있습니다.');
      remove_('할일완료', function (d) { return d['할일id'] === t.id && d['날짜'] === day; });
      if (p.done !== false) insert_('할일완료', { id: uid_(), '할일id': t.id, '이메일': me.email, '날짜': day, '완료시각': now_() });
      return true;
    });
  },

  /** 기존 '내 할 일' 앱(todos.json)에서 가져오기. 화면에서 읽은 목록을 한 번에 씁니다. 같은 제목·기한은 건너뜀 */
  taskImport: function (me, p) {
    const items = (p.items || []).slice(0, 500);
    return locked_(function () {
      taskCols_();
      const have = {};
      rows_('할일').forEach(function (t) { if (low_(t['이메일']) === me.email && t['상태'] !== '보관') have[t['제목'] + '|' + (t['기한'] || '')] = t; });
      const recs = [], fill = {};
      items.forEach(function (x) {
        const rep = TASK_REPEATS.indexOf(x.repeat) >= 0 ? x.repeat : '없음';
        const rec = {
          id: uid_(), '이메일': me.email, '분류': TASK_KINDS.indexOf(x.kind) >= 0 ? x.kind : '관리', '제목': text_(x.title, 200), '업체': text_(x.company, 60),
          '메모': text_(x.memo, 2000), '반복': rep,
          '반복값': rep === '매주' ? text_(x.repeatValue, 20) : rep === '매월' ? String(Math.min(31, Math.max(1, num_(x.repeatValue) || 1))) : '',
          '기한': rep === '없음' ? (isDate_(x.due) ? x.due : today_()) : '', '시간': /^\d{2}:\d{2}$/.test(x.time || '') ? x.time : '',
          '시작일': today_(), '상태': '사용', '작성일': now_(),
        };
        if (!rec['제목'] || (rep === '매주' && !rec['반복값'])) return;
        const key = rec['제목'] + '|' + rec['기한'];
        if (have[key]) {  // 이미 가져온 할일: 업체가 비어 있으면 채움(다시 가져오기로 업체명 보충)
          if (have[key] !== 1 && !have[key]['업체'] && rec['업체']) fill[have[key].id] = rec['업체'];
          return;
        }
        have[key] = 1;
        recs.push(rec);
      });
      insertMany_('할일', recs);
      const filled = fillCol_('할일', '업체', fill);
      return { added: recs.length, filled: filled, skipped: items.length - recs.length - filled };
    });
  },

  today: function (me) { return todayBundle_(me); },

  /** 화면에서만 알 수 있는 이용 기록(공지 팝업, 솔루션 다운로드) */
  track: function (me, p) {
    const k = { popup: '공지팝업', download: '다운로드' }[p.kind];
    if (k) useMark_(me.email, k);
    return true;
  },

  /** 팀장: 팀원별 이용 현황 */
  usageStats: function (me, p) {
    needLead_(me);
    const month = /^\d{4}-\d{2}$/.test(p.month || '') ? p.month : monthOf_(today_());
    const from = month + '-01', to = monthEnd_(month) < today_() ? monthEnd_(month) : today_();
    const use = usageRows_(from, to);
    const tasks = OFF.task ? [] : rows_('할일'), done = OFF.task ? [] : rows_('할일완료');
    const workdays = workdays_(from, to);
    return {
      month: month, workdays: workdays,
      members: members_().map(function (m) {
        const u = usageSummary_(use[m.email]);
        return {
          email: m.email, name: m.name, role: m.role, usage: u,
          noticeDelay: noticeDelay_(m.email, m.name, month), tasks: taskRate_(tasks, done, m.email, from, to),
          sales: salesSummary_(m.email, from, to),
        };
      }),
    };
  },
};
Object.keys(SALES_ACTIONS).forEach(function (k) { ACTIONS[k] = SALES_ACTIONS[k]; });


/* ───────────────────────── 오늘 점검 (6팀 일일점검 흡수) ─────────────────────────
 * 일일점검 결과(네이버 SA 점검)와 그 화면 틀(dashboard.html), 인트라 점검을 드라이브 파일로 보관합니다.
 * 시트 칸(5만 자)보다 커서 파일로 둡니다. 파일 ID는 스크립트 저장소에 기억합니다.
 */
function blobWrite_(key, text) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('F|' + key);
  let f = null;
  if (id) { try { f = DriveApp.getFileById(id); } catch (e) { f = null; } }
  if (f) f.setContent(text);
  else {
    f = DriveApp.createFile('원보드_' + key + '.json', text, 'application/json');
    props.setProperty('F|' + key, f.getId());
  }
}

function blobRead_(key) {
  const id = PropertiesService.getScriptProperties().getProperty('F|' + key);
  if (!id) return '';
  try { return DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8'); } catch (e) { return ''; }
}

/** 팀원 화면: 일일점검의 '팀원별 파일'과 같은 방식으로 그 팀원 계정만 남김 */
function personalSa_(data, names, own) {
  const has = function (owners) { return (owners || []).some(function (o) { return names.indexOf(o) >= 0; }); };
  // 팀원 본인이 볼 때(own): 광고센터 바로가기는 그 팀원의 관리계정 번호로 열어야 한다(팀 공용 번호로는 '권한 없음')
  const accs = (data.accounts || []).filter(function (a) { return has(a.owners); }).map(function (a) {
    if (!own) return a;
    const o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; });
    o.accessManagerAccountNo = adVia_(a, names);
    return o;
  });
  const me = names.find(function (n) { return accs.some(function (a) { return (a.owners || []).indexOf(n) >= 0; }); }) || names[0];
  const out = {};
  Object.keys(data).forEach(function (k) { out[k] = data[k]; });
  out.personal = me; out.errors = []; out.accounts = accs;
  out.disconnected = (data.disconnected || []).filter(function (d) { return has(d.owners); });
  if (data.gfa) { out.gfa = {}; Object.keys(data.gfa).forEach(function (k) { out.gfa[k] = data.gfa[k]; }); out.gfa.rows = (data.gfa.rows || []).filter(function (r) { return names.indexOf(r.owner) >= 0; }); }
  if (data.mpai) { out.mpai = {}; Object.keys(data.mpai).forEach(function (k) { out.mpai[k] = data.mpai[k]; }); out.mpai.scopes = (data.mpai.scopes || []).filter(function (s) { return names.indexOf(s.owner) >= 0; }); }
  if (data.saGoals && data.saGoals[me]) out.saGoal = data.saGoals[me]; else delete out.saGoal;
  return out;
}

ACTIONS.checkView = function (me, p) {
  let names = null;
  if (!isLead_(me)) names = [me.manager, me.name];
  else if (p.email) {
    const m = members_().find(function (x) { return x.email === low_(p.email); });
    if (m) names = [m.manager, m.name];
  }
  const intra = JSON.parse(blobRead_('intra') || 'null');
  const pick = function (list) { return (list || []).filter(function (r) { return !names || names.indexOf(String(r['담당자'] || '').trim()) >= 0; }); };
  const intraOut = intra ? { date: intra.date, transfers: pick(intra.transfers), failed: !intra.transfers && !!intra.transfersError } : null;
  const raw = blobRead_('sa'), tpl = blobRead_('sadash');
  if (!raw || !tpl) return { empty: true, intra: intraOut };
  let data = JSON.parse(raw);
  if (names) data = personalSa_(data, names.filter(String), !isLead_(me));
  return { empty: false, template: tpl, data: data, intra: intraOut, updatedAt: settings_()['마지막SA수집'] || '' };
};
USAGE_TAB_.checkView = '오늘점검';


/* ───────────────────────── 광고 관리 (내 담당 네이버 검색광고: 점검 + 메모 + 보고문) ─────────────────────────
 * 원보드는 광고를 바꾸지 않습니다. 매일 받는 SA 점검 결과(blob 'sa')에서 내 담당 계정만 골라 보여주고,
 * 한 줄 메모(왜 바꿨는지·통화·다음 계획)를 '광고메모' 시트에 남깁니다. 보고문은 화면(브라우저)에서 만듭니다.
 * 변경이력 엑셀은 화면에서만 읽고 서버·시트로 올리지 않습니다.
 */
const AD_MEMO_KINDS = ['조정 이유', '통화', '다음 계획', '변경 요약'];
const AD_FIELDS = ['customerId', 'adAccountNo', 'name', 'alerts', 'yesterday', 'avg7', 'last7Avg', 'monthAvg', 'monthSpend',
  'lastMonthAvg', 'roas7', 'roas14', 'roasLastMonth', 'roasMonth', 'last7Spend', 'last14Spend', 'lastMonthSpend', 'purchase', 'campaignPerf', 'budgetHits',
  'bizmoney', 'lastEdit', 'lastEditWhat', 'daysSinceEdit'];

/** 시험 운영: 우선 팀장만. 팀원에게 열 때는 TABS 의 pilot 과 이 줄만 지우면 됩니다(계정은 항상 본인 담당만). */
function adAllowed_(me) { if (TABS.some(function (t) { return t.id === 'ad' && t.pilot; })) needLead_(me); }

function adMemoRows_() {
  // 시트가 아직 없으면(메모를 한 번도 안 씀) 읽지 않습니다. 처음 저장할 때 sheet_() 가 만듭니다.
  return SpreadsheetApp.getActive().getSheetByName('광고메모') ? rows_('광고메모') : [];
}

/** 내 담당 계정(SA 점검 결과 기준) */
function adMine_(me) {
  const names = [me.manager, me.name].filter(String);
  const raw = blobRead_('sa');
  const data = raw ? JSON.parse(raw) : null;
  const accs = ((data && data.accounts) || []).filter(function (a) {
    return (a.owners || []).some(function (o) { return names.indexOf(o) >= 0; });
  });
  return { data: data, names: names, accounts: accs };
}
function adVia_(a, names) {
  // 관리계정을 거쳐 여는 계정: 내 권한이 있는 관리계정 번호를 우선(일일점검 팀원별 화면과 같은 규칙)
  return names.map(function (n) { return (a.memberAccess || {})[n]; }).filter(Boolean)[0] || a.accessManagerAccountNo || '';
}
/** 알리미가 변경이력을 조회할 계정 목록(번호만, 이름은 안 보냄). 팀장 연결 코드로만 */
function adAccounts_(code) {
  const m = code && code.length >= 16 ? members_().find(function (x) { return x.code && x.code === code; }) : null;
  if (!m || m.role !== 'lead') return { ok: false, error: '팀장 알리미 연결 코드가 맞지 않습니다.' };
  const mine = adMine_(m);
  // 원보드 광고 관리에서 '변경이력 읽기'를 체크한 계정만
  const on = {};
  adMemoRows_().forEach(function (r) { if (low_(r['이메일']) === m.email && r['분류'] === '변경이력읽기') on[String(r['계정'])] = 1; });
  return { ok: true, accounts: mine.accounts.filter(function (a) { return on[String(a.customerId)]; })
    .map(function (a) { return { cid: String(a.customerId), mgr: String(adVia_(a, mine.names)) }; }) };
}

ACTIONS.adList = function (me) {
  adAllowed_(me);
  const got = adMine_(me), names = got.names, data = got.data;
  const mine = got.accounts.map(function (a) {
    const o = {};
    AD_FIELDS.forEach(function (k) { if (a[k] !== undefined && a[k] !== null) o[k] = a[k]; });
    o.accessManagerAccountNo = adVia_(a, names);
    return o;
  });
  const since = addDays_(today_(), -62);
  const memos = [], targets = {}, watch = {};
  adMemoRows_().forEach(function (r) {
    if (low_(r['이메일']) !== me.email) return;
    if (r['분류'] === '변경이력읽기') { watch[r['계정']] = 1; return; }
    if (r['분류'] === '기준효율') { targets[r['계정']] = num_(r['내용']); return; }
    if (String(r['날짜']) >= since) memos.push({ id: r.id, cid: String(r['계정']), date: String(r['날짜']), kind: r['분류'], text: String(r['내용']) });
  });
  memos.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  // 알리미가 가져온 변경이력(최근 7일): 내 계정 것만
  let hist = null;
  try {
    const h = JSON.parse(blobRead_('sahist') || 'null');
    if (h && h.email === me.email) {
      hist = { at: h.at, from: h.from, to: h.to, rows: {} };
      mine.forEach(function (a) { if (h.accounts[a.customerId]) hist.rows[a.customerId] = h.accounts[a.customerId]; });
    }
  } catch (e) { hist = null; }
  return { empty: !data, baseDate: data ? data.baseDate || '' : '', accounts: mine, memos: memos, targets: targets, kinds: AD_MEMO_KINDS.slice(0, 3), hist: hist, watch: watch,
    track: adTrack_(mine.map(function (a) { return String(a.customerId); })) };
};

/** 메모 한 줄 저장. kind '기준효율' 은 계정마다 한 줄만 두고 값을 바꿉니다. */
ACTIONS.adMemoSave = function (me, p) {
  adAllowed_(me);
  const cid = text_(p.cid, 40), kind = text_(p.kind, 20);
  if (!cid) throw new Error('계정을 찾을 수 없습니다.');
  if (kind === '기준효율') {
    const v = Math.round(num_(p.text));
    if (!(v >= 50 && v <= 5000)) throw new Error('기준 효율은 50~5000 사이 숫자(%)로 적어주세요.');
    return locked_(function () {
      const old = adMemoRows_().find(function (r) { return low_(r['이메일']) === me.email && String(r['계정']) === cid && r['분류'] === '기준효율'; });
      if (old) update_('광고메모', 'id', old.id, { '내용': String(v), '작성시각': now_() });
      else insert_('광고메모', { id: uid_(), '이메일': me.email, '계정': cid, '계정명': text_(p.name, 100), '날짜': today_(), '분류': '기준효율', '내용': String(v), '작성시각': now_() });
      return v;
    });
  }
  if (AD_MEMO_KINDS.indexOf(kind) < 0) throw new Error('메모 분류를 확인해주세요.');
  const body = text_(p.text, 500);
  if (!body) throw new Error('메모 내용을 적어주세요.');
  const date = isDate_(p.date) ? p.date : today_();
  const id = uid_();
  return locked_(function () {
    insert_('광고메모', { id: id, '이메일': me.email, '계정': cid, '계정명': text_(p.name, 100), '날짜': date, '분류': kind, '내용': body, '작성시각': now_() });
    return id;
  });
};

/* ── 계정 분석(구매완료 기준으로 어디를 조치할지) ──
 * naver_board/analyze 가 GitHub Actions 에서 매일 받아 판정까지 붙여 보낸 결과를 보여 주기만 한다(광고는 바꾸지 않음).
 * 팀원은 본인 담당 계정만, 팀장은 전부. 목표 수익률은 광고 관리의 '기준효율'과 같은 자리(광고메모 시트)를 쓴다. */
function anScope_(me) {
  let data = null;
  try { data = JSON.parse(blobRead_('sa') || 'null'); } catch (e) { data = null; }
  const names = [me.manager, me.name].filter(String);
  const all = (data && data.accounts) || [];
  const mine = isLead_(me) ? all : all.filter(function (a) { return (a.owners || []).some(function (o) { return names.indexOf(o) >= 0; }); });
  return { names: names, accounts: mine };
}
/** 계정별 목표 수익률(%). 여러 사람이 적었으면 가장 최근 것 */
function anTargets_() {
  const out = {}, at = {};
  adMemoRows_().forEach(function (r) {
    if (r['분류'] !== '기준효율') return;
    const cid = String(r['계정']), t = String(r['작성시각'] || '');
    if (!at[cid] || t >= at[cid]) { at[cid] = t; out[cid] = num_(r['내용']); }
  });
  return out;
}
/** 수집기가 묻는 것: 분석할 계정(번호만)·목표 수익률·판정 숫자 */
function saAnalyze_(token) {
  const s = settings_();
  if (!s['수집토큰'] || token !== s['수집토큰']) return { ok: false, error: 'token' };
  let data = null;
  try { data = JSON.parse(blobRead_('sa') || 'null'); } catch (e) { data = null; }
  const who = String(s['계정분석_대상'] || '팀장').trim();
  let owners = null;   // null = 전체
  if (who !== '전체') {
    owners = who === '팀장' ? [].concat.apply([], members_().filter(function (m) { return m.role === 'lead'; }).map(function (m) { return [m.manager, m.name]; })) : list_(who);
  }
  const targets = anTargets_();
  const accounts = ((data && data.accounts) || []).filter(function (a) {
    return (num_(a.avg7) > 0 || num_(a.yesterday) > 0) && (!owners || (a.owners || []).some(function (o) { return owners.indexOf(o) >= 0; }));
  }).map(function (a) { return { cid: String(a.customerId), target: targets[String(a.customerId)] || 0 }; });
  return { ok: true, accounts: accounts, rule: String(s['계정분석_기준'] || '70,130,1.5,2').split(',').map(num_) };
}
ACTIONS.anList = function (me) {
  let idx = null;
  try { idx = JSON.parse(blobRead_('anidx') || 'null'); } catch (e) { idx = null; }
  const sc = anScope_(me);
  const list = [];
  sc.accounts.forEach(function (a) {
    const x = idx && idx.accounts && idx.accounts[String(a.customerId)];
    if (!x) return;
    list.push({ cid: String(a.customerId), name: a.name, owner: (a.owners || []).join('·'), days: x.days, tot: x.tot, base: x.base, isTarget: x.isTarget, flags: x.flags });
  });
  return { empty: !idx, base: idx ? idx.base : '', at: idx ? idx.at : '', span: idx ? idx.span : 30, scope: String(settings_()['계정분석_대상'] || '팀장'), list: list };
};
ACTIONS.anView = function (me, p) {
  const cid = text_(p.cid, 40), sc = anScope_(me);
  const a = sc.accounts.find(function (x) { return String(x.customerId) === cid; });
  if (!a || !/^\d+$/.test(cid)) throw new Error('내 담당 계정이 아니거나 계정을 찾을 수 없습니다.');
  const raw = blobRead_('an_' + cid);
  if (!raw) throw new Error('이 계정의 분석 결과가 아직 없습니다. 매일 아침 수집 뒤에 나옵니다.');
  return { name: a.name, adAccountNo: a.adAccountNo || '', via: adVia_(a, sc.names), target: anTargets_()[cid] || 0, data: JSON.parse(raw) };
};
/** 목표 수익률 저장(본인 담당 계정, 팀장은 전부). 광고 관리의 기준효율과 같은 값. 판정에는 다음 아침 수집부터 반영 */
ACTIONS.anTargetSave = function (me, p) {
  const cid = text_(p.cid, 40), sc = anScope_(me);
  const a = sc.accounts.find(function (x) { return String(x.customerId) === cid; });
  if (!a) throw new Error('내 담당 계정이 아니거나 계정을 찾을 수 없습니다.');
  const v = Math.round(num_(p.target));
  if (v !== 0 && !(v >= 50 && v <= 5000)) throw new Error('목표 수익률은 50~5000 사이 숫자(%)로 적어주세요. 비우면 계정 평균을 기준으로 씁니다.');
  return locked_(function () {
    const olds = adMemoRows_().filter(function (r) { return String(r['계정']) === cid && r['분류'] === '기준효율'; });
    const old = olds.find(function (r) { return low_(r['이메일']) === me.email; });
    if (!v) { if (olds.length) remove_('광고메모', function (r) { return String(r['계정']) === cid && r['분류'] === '기준효율'; }); return 0; }
    if (old) update_('광고메모', 'id', old.id, { '내용': String(v), '작성시각': now_() });
    else insert_('광고메모', { id: uid_(), '이메일': me.email, '계정': cid, '계정명': text_(a.name, 100), '날짜': today_(), '분류': '기준효율', '내용': String(v), '작성시각': now_() });
    return v;
  });
};

/* ── 광고세팅서포터 › 보고서 받기 ──
 * 화면에서 계정·기간·항목을 고르면 요청을 적어 두고 GitHub Actions(board-report)를 부른다. 수집기(naver_board/report)가
 * 네이버에서 받아 표로 만들어 조각으로 보내면 드라이브 파일로 두었다가, 화면이 받아 엑셀로 저장한다(광고는 바꾸지 않음).
 * 요청 목록은 드라이브 파일 'rptq', 결과 조각은 'rpt_{id}_{n}'. 3일 지난 것은 다음 요청 때 지운다. 시트는 쓰지 않는다. */
const RPT_KINDS = ['camp', 'group', 'kw', 'ad', 'media', 'device', 'day', 'dow', 'hour', 'gender', 'age', 'term', 'sterm', 'm_camp', 'm_group', 'm_kw', 'm_ad', 'm_prod', 'm_ext'];
const RPT_MAX_DAYS = 93, RPT_KEEP_DAYS = 3, RPT_STUCK_MIN = 40;
function setOk_(me) {
  if (isLead_(me)) return true;
  const who = String(settings_()['세팅서포터_대상'] || '팀장').trim();
  if (who === '전체') return true;
  if (who === '팀장') return false;
  const names = list_(who);
  return names.indexOf(me.name) >= 0 || (!!me.manager && names.indexOf(me.manager) >= 0);
}
function setAllowed_(me) { if (!setOk_(me)) throw new Error('광고세팅서포터는 지금 시험 운영 중입니다. 팀장에게 열어 달라고 말해 주세요.'); }
function rptQueue_() {
  try { const q = JSON.parse(blobRead_('rptq') || '[]'); return Array.isArray(q) ? q : []; } catch (e) { return []; }
}
function blobDrop_(key) {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('F|' + key);
  if (!id) return;
  try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* 이미 없으면 그만 */ }
  props.deleteProperty('F|' + key);
}
function rptDrop_(j) { for (let n = 0; n < (j.parts || 0); n++) blobDrop_('rpt_' + j.id + '_' + n); }
function rptAgeMin_(at) { return (Date.now() - new Date(String(at).replace(' ', 'T') + '+09:00').getTime()) / 60000; }
/** 화면에 줄 모양(만드는 중인데 너무 오래 걸리면 실패로 보여 준다) */
function rptShow_(j) {
  let st = j.status, err = j.error || '';
  if ((st === 'wait' || st === 'run') && rptAgeMin_(j.at) > RPT_STUCK_MIN) { st = 'fail'; err = '만드는 데 너무 오래 걸려 멈춘 것 같아요. 다시 요청해 주세요.'; }
  return { id: j.id, type: j.type || '', who: j.who, cid: j.cid, name: j.name, from: j.from, to: j.to, kinds: j.kinds, byDay: !!j.byDay, at: j.at, status: st, error: err, parts: j.parts || 0, rows: j.rows || 0, doneAt: j.doneAt || '' };
}
ACTIONS.rptList = function (me) {
  setAllowed_(me);
  const sc = anScope_(me), lead = isLead_(me);
  const jobs = rptQueue_().filter(function (j) { return lead || j.email === me.email; }).map(rptShow_).reverse();
  return { accounts: sc.accounts.map(function (a) { return { cid: String(a.customerId), name: a.name, owner: (a.owners || []).join('·') }; })
    .sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; }), jobs: jobs, today: today_(), maxDays: RPT_MAX_DAYS, ready: !!settings_()['깃허브토큰'] };
};
/** 보고서 요청: 본인 담당 계정만(팀장은 전부). 적어 두고 수집기를 부른다 */
ACTIONS.rptSave = function (me, p) {
  setAllowed_(me);
  const cid = text_(p.cid, 40), sc = anScope_(me);
  const a = sc.accounts.find(function (x) { return String(x.customerId) === cid; });
  if (!a || !/^\d+$/.test(cid)) throw new Error('내 담당 계정이 아니거나 계정을 찾을 수 없습니다.');
  const from = text_(p.from, 10), to = text_(p.to, 10), today = today_();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new Error('기간을 다시 골라 주세요.');
  if (to >= today) throw new Error('어제까지만 받을 수 있어요(오늘 자료는 네이버가 아직 만들지 않습니다).');
  const span = Math.round((new Date(to + 'T00:00:00Z') - new Date(from + 'T00:00:00Z')) / 86400000) + 1;
  if (span > RPT_MAX_DAYS) throw new Error('한 번에 ' + RPT_MAX_DAYS + '일까지 받을 수 있어요. 기간을 나눠서 요청해 주세요.');
  const kinds = (Array.isArray(p.kinds) ? p.kinds : []).filter(function (k, i, arr) { return RPT_KINDS.indexOf(k) >= 0 && arr.indexOf(k) === i; });
  if (!kinds.length) throw new Error('받을 항목을 하나 이상 골라 주세요.');
  return rptPush_(me, { id: uid_(), email: me.email, who: me.name, cid: cid, name: text_(a.name, 100), from: from, to: to, kinds: kinds, byDay: !!p.byDay, at: now_(), status: 'wait' });
};
/** 요청을 적어 두고 수집기를 부른다(보고서·광고그룹 목록 공통) */
function rptPush_(me, job) {
  const s = settings_();
  if (!s['깃허브토큰']) throw new Error('설정 탭에 깃허브토큰이 없어 보고서를 만들 수 없어요. 팀장에게 알려 주세요.');
  locked_(function () {
    const q = rptQueue_(), keep = [];
    q.forEach(function (j) { if (rptAgeMin_(j.at) > RPT_KEEP_DAYS * 1440) rptDrop_(j); else keep.push(j); });
    if (keep.filter(function (j) { return j.email === me.email && (j.status === 'wait' || j.status === 'run') && rptAgeMin_(j.at) <= RPT_STUCK_MIN; }).length >= 3) throw new Error('만드는 중인 보고서가 3개 있어요. 끝난 뒤에 다시 요청해 주세요.');
    keep.push(job);
    blobWrite_('rptq', JSON.stringify(keep));
  });
  const r = kick_(s, { wf: 'board-report.yml' });
  if (!r.ok) {
    locked_(function () { blobWrite_('rptq', JSON.stringify(rptQueue_().map(function (j) { if (j.id === job.id) { j.status = 'fail'; j.error = '수집기를 부르지 못했어요: ' + r.error; } return j; }))); });
    throw new Error('보고서 수집기를 부르지 못했어요(' + r.error + '). 팀장에게 알려 주세요.');
  }
  return { id: job.id };
}
/** 다 만든 보고서의 조각 하나(화면이 차례로 받아 붙인다) */
ACTIONS.rptFile = function (me, p) {
  setAllowed_(me);
  const id = text_(p.id, 40), n = Math.floor(num_(p.n));
  const j = rptQueue_().find(function (x) { return x.id === id; });
  if (!j || !(isLead_(me) || j.email === me.email)) throw new Error('보고서를 찾을 수 없습니다.');
  if (j.status !== 'done' || !(n >= 0 && n < j.parts)) throw new Error('아직 다 만들어지지 않았어요.');
  const t = blobRead_('rpt_' + id + '_' + n);
  if (!t) throw new Error('보관 기간이 지나 지워졌어요. 다시 요청해 주세요.');
  return t;
};
ACTIONS.rptDelete = function (me, p) {
  setAllowed_(me);
  const id = text_(p.id, 40);
  return locked_(function () {
    const q = rptQueue_(), j = q.find(function (x) { return x.id === id; });
    if (!j || !(isLead_(me) || j.email === me.email)) throw new Error('보고서를 찾을 수 없습니다.');
    rptDrop_(j);
    blobWrite_('rptq', JSON.stringify(q.filter(function (x) { return x.id !== id; })));
    return true;
  });
};
/** 수집기가 묻는 것: 기다리는 요청(계정 번호·기간·항목만). 받아 가면 '만드는 중'으로 바꾼다 */
function rptJobs_(token) {
  const s = settings_();
  if (!s['수집토큰'] || token !== s['수집토큰']) return { ok: false, error: 'token' };
  return locked_(function () {
    const q = rptQueue_(), out = [];
    q.forEach(function (j) {
      if (j.status !== 'wait' || rptAgeMin_(j.at) > RPT_STUCK_MIN) return;
      j.status = 'run';
      out.push({ id: j.id, type: j.type || '', cid: j.cid, from: j.from, to: j.to, kinds: j.kinds, byDay: !!j.byDay });
    });
    if (out.length) blobWrite_('rptq', JSON.stringify(q));
    return { ok: true, jobs: out };
  });
}
/** 수집기가 보낸 것: 조각({id,n,text}) · 끝({id,done,parts,rows}) · 실패({id,fail}). doPost 가 이미 잠근 안에서 불린다 */
function rptTake_(r) {
  const id = text_(r.id, 40);
  if (!/^[0-9a-zA-Z_-]+$/.test(id) || !rptQueue_().some(function (j) { return j.id === id; })) return { ok: false, error: '모르는 요청입니다' };
  if (typeof r.text === 'string') {
    const n = Math.floor(num_(r.n));
    if (!(n >= 0 && n < 200)) return { ok: false, error: '조각 번호' };
    blobWrite_('rpt_' + id + '_' + n, r.text);
    return { ok: true, part: n };
  }
  const q = rptQueue_();
  q.forEach(function (j) {
    if (j.id !== id) return;
    if (r.done) { j.status = 'done'; j.parts = Math.min(200, Math.floor(num_(r.parts))); j.rows = Math.floor(num_(r.rows)); j.doneAt = now_(); j.error = num_(r.failed) ? '일부 날짜를 받지 못했어요(표 안에 적혀 있음)' : ''; }
    else { j.status = 'fail'; j.error = text_(r.fail, 150) || '만들지 못했어요'; }
  });
  blobWrite_('rptq', JSON.stringify(q));
  return { ok: true };
}

/* ── 광고세팅서포터 › 대량 등록 양식 만들기 ──
 * 원보드는 광고를 바꾸지 않는다. 광고센터 '대량 관리'에 올릴 파일만 만들어 주고, 올리는 것은 담당자가 한다.
 * 광고그룹·소재 번호는 수집기가 불러온다(요청 type 'struct'). 양식의 머리말(1~6행)은 광고센터 양식 그대로여야 올라간다. */
ACTIONS.setGroupsSave = function (me, p) {
  setAllowed_(me);
  const cid = text_(p.cid, 40), sc = anScope_(me);
  const a = sc.accounts.find(function (x) { return String(x.customerId) === cid; });
  if (!a || !/^\d+$/.test(cid)) throw new Error('내 담당 계정이 아니거나 계정을 찾을 수 없습니다.');
  const d = today_();
  return rptPush_(me, { id: uid_(), type: 'struct', email: me.email, who: me.name, cid: cid, name: text_(a.name, 100), from: d, to: d, kinds: ['struct'], at: now_(), status: 'wait' });
};
const SET_FORMS = {
  // 쇼핑검색 광고그룹 홍보문구 등록(ko_add_shoppinggroup_adext_template)
  promoAdd: { cols: 3, crlf: true, charset: 'MS949', head: ['쇼핑몰 상품 또는 제품 카탈로그 광고그룹의 확장소재를 대량으로 등록합니다.,,', ',,',
    '"추가 홍보문구1(10자), 추가홍보문구2(30자)의 제한 글자수를 확인해 주세요.",,', '입력은 최대 만(10000)개까지 가능합니다.,,',
    '[중요] 7행부터 입력값이 시스템에 반영됩니다. 1~6행을 삭제하지 마세요. 엑셀에서 저장시 CSV 파일형식을 꼭 확인하시기 바랍니다.,,',
    '광고그룹ID(필수),추가 홍보문구1(필수/10자),추가 홍보문구2(선택/30자)'] },
  // 쇼핑검색 확장소재(홍보문구) 삭제(ko_remove_shopping_adext_template)
  promoDel: { cols: 1, crlf: true, charset: 'MS949', head: ['등록된 확장소재를 대량으로 삭제할 수 있습니다. (광고그룹/소재의 확장소재 중 홍보문구 유형만 해당)',
    '"광고그룹ID를 입력하면 광고그룹 하위의 모든 확장소재가 삭제되고, 소재ID를 입력하면 소재 하위의 확장소재가 모두 삭제됩니다."',
    '삭제할 광고그룹 또는 소재의 ID를 확인해서 입력해 주세요.', '입력은 최대 만(10000)개까지 가능합니다.',
    '[중요] 7행부터 입력값이 시스템에 반영됩니다. 1~6행을 삭제하지 마세요. 엑셀에서 저장시 CSV 파일형식을 꼭 확인하시기 바랍니다.',
    '광고그룹 또는 소재 ID (필수)'] },
  // 쇼핑 소재 부가정보 등록(ko_add_shopping_adext_extra_template)
  extraAdd: { cols: 1, crlf: true, charset: 'MS949', head: ['"등록된 쇼핑 소재의 부가정보를 대량으로 등록합니다.(쇼핑몰 상품, 제품 카탈로그)"',
    '최초 등록 후 on/off 수정은 별도 요청 유형으로 처리해 주세요. 등록 시 기본 설정은 on 입니다.', '', '입력은 최대 만(10000)개까지 가능합니다.',
    '[중요] 7행부터 입력값이 시스템에 반영됩니다. 1~6행을 삭제하지 마세요. 엑셀에서 저장시 CSV 파일형식을 꼭 확인하시기 바랍니다.', '소재ID(필수)'] },
  // 파워링크 추가제목 등록(대량 관리 시트 방식: 첫 줄이 칸 제목, UTF-8)
  headAdd: { cols: 6, crlf: false, charset: 'UTF-8', bom: true, head: ['처리결과,광고그룹ID,기간 시작일,기간 종료일,노출 가능 위치 지정,추가 제목'] },
};
const SET_POS = ['모든 위치에 노출 가능', '위치 1에만 노출 가능', '위치 2에만 노출 가능'];
/** 양식 파일 하나를 만들어 돌려준다(base64). 줄은 화면이 보낸다: 번호 모양·글자 수·줄 수를 여기서 다시 확인 */
ACTIONS.setFileMake = function (me, p) {
  setAllowed_(me);
  const kind = text_(p.kind, 20), f = SET_FORMS[kind];
  if (!f) throw new Error('만들 수 없는 양식입니다.');
  const rows = Array.isArray(p.rows) ? p.rows : [];
  if (!rows.length) throw new Error('넣을 내용이 없어요. 광고그룹을 고르고 문구를 넣어 주세요.');
  if (rows.length > 10000) throw new Error('한 파일에 1만 줄까지만 올릴 수 있어요. 광고그룹을 나눠서 만들어 주세요.');
  const cell = function (v) { v = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim(); return /[",]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const idOk = function (v, kinds) { return new RegExp('^(' + kinds + ')-[0-9a-zA-Z]+-[0-9a-zA-Z]+-[0-9]+$').test(String(v)); };
  const lines = rows.map(function (r, i) {
    r = Array.isArray(r) ? r.map(function (x) { return String(x == null ? '' : x).trim(); }) : [];
    const at = (i + 1) + '번째 줄: ';
    if (kind === 'promoAdd') {
      if (!idOk(r[0], 'grp')) throw new Error(at + '광고그룹 번호가 아닙니다.');
      if (!r[1] || r[1].length > 10) throw new Error(at + '홍보문구1은 1~10자여야 합니다.');
      if ((r[2] || '').length > 30) throw new Error(at + '홍보문구2는 30자까지입니다.');
      return [r[0], r[1], r[2] || ''];
    }
    if (kind === 'promoDel') { if (!idOk(r[0], 'grp|nad')) throw new Error(at + '광고그룹·소재 번호가 아닙니다.'); return [r[0]]; }
    if (kind === 'extraAdd') { if (!idOk(r[0], 'nad')) throw new Error(at + '소재 번호가 아닙니다.'); return [r[0]]; }
    if (!idOk(r[0], 'grp')) throw new Error(at + '광고그룹 번호가 아닙니다.');
    if (SET_POS.indexOf(r[3]) < 0) throw new Error(at + '노출 위치를 다시 골라 주세요.');
    if (!r[4]) throw new Error(at + '추가 제목이 비어 있어요.');
    return ['', r[0], r[1] || '', r[2] || '', r[3], r[4]];
  }).map(function (r) { return r.map(cell).join(','); });
  const nl = f.crlf ? '\r\n' : '\n';
  const text = (f.bom ? '﻿' : '') + f.head.concat(lines).join(nl) + nl;
  let blob;
  try { blob = Utilities.newBlob('').setDataFromString(text, f.charset); } catch (e) { blob = Utilities.newBlob('').setDataFromString(text, f.charset === 'MS949' ? 'EUC-KR' : f.charset); }
  return { b64: Utilities.base64Encode(blob.getBytes()), rows: lines.length };
};

/* ── 변경 효과 추적(조정한 뒤 성과가 어떻게 바뀌었나) ──
 * 팀원이 만든 '네이버 SA 변경 효과 추적판'(naver_board/tracker)을 GitHub Actions 가 매일 돌려 결과를 보내 둔다.
 * 대상은 '변경이력 자동 읽기'를 체크한 계정. 판정 기준은 그 프로그램 그대로(전 7일 vs 후 7일 하루 평균, ±15%, 3일 미만 관찰중). */
function trackData_() {
  try { return JSON.parse(blobRead_('satrack') || 'null'); } catch (e) { return null; }
}
/** 수집기가 물어보는 것: 체크한 계정 목록(번호·이름)과 알리미가 읽어 둔 변경. 수집토큰으로만 */
function saTrack_(token) {
  const tk = settings_()['수집토큰'];
  if (!tk || token !== tk) return { ok: false, error: 'token' };
  const on = {};
  adMemoRows_().forEach(function (r) { if (r['분류'] === '변경이력읽기') on[String(r['계정'])] = String(r['계정명'] || ''); });
  let names = {};
  try { (JSON.parse(blobRead_('sa') || '{}').accounts || []).forEach(function (a) { names[String(a.customerId)] = a.name; }); } catch (e) { names = {}; }
  let hist = {};
  try { hist = (JSON.parse(blobRead_('sahist') || '{}').accounts) || {}; } catch (e) { hist = {}; }
  const events = {};
  Object.keys(on).forEach(function (cid) { if (hist[cid]) events[cid] = hist[cid]; });
  return { ok: true, accounts: Object.keys(on).map(function (cid) { return { cid: cid, name: names[cid] || on[cid] || cid }; }), events: events };
}
/** 광고 관리 목록용 요약: 계정마다 최근 조정 결과(가벼운 값만) */
function adTrack_(cids) {
  const d = trackData_();
  if (!d || !d.actions) return null;
  const pick = function (o) { return o ? { cost: o.cost, clk: o.clk, conv_amt: o.conv_amt, roas: o.roas } : null; };
  const rows = {};
  d.actions.forEach(function (a) {
    const cid = String(a.customer_id);
    if (cids.indexOf(cid) < 0) return;
    (rows[cid] = rows[cid] || []).push({
      date: a.date, level: a.level, campaign: a.campaign, adgroup: a.adgroup, cats: a.categories, verdict: a.verdict, metric: a.metric,
      note: a.note, nPost: a.n_post, pre: pick(a.pre), post: pick(a.post), pct: a.pct || {}, acct: a.acct_pct, overlap: a.overlap,
      details: (a.items || []).slice(0, 3).map(function (i) { return i.detail; }), more: Math.max(0, (a.items || []).length - 3),
    });
  });
  return { base: d.base_date, at: d.generated_at, window: d.window, threshold: d.threshold, rows: rows };
}
/** 그 프로그램의 원래 화면(내 계정만) */
ACTIONS.adTrackView = function (me) {
  adAllowed_(me);
  const d = trackData_(), tpl = blobRead_('satracktpl');
  if (!d || !tpl) return { empty: true };
  const cids = adMine_(me).accounts.map(function (a) { return String(a.customerId); });
  const out = {};
  Object.keys(d).forEach(function (k) { out[k] = d[k]; });
  out.accounts = (d.accounts || []).filter(function (a) { return cids.indexOf(String(a.customer_id)) >= 0; });
  out.actions = (d.actions || []).filter(function (a) { return cids.indexOf(String(a.customer_id)) >= 0; });
  out.owner = me.name;
  return { empty: false, template: tpl, data: out };
};

/** 계정별 '변경이력 읽기' 켜기·끄기. 켠 계정만 알리미가 광고센터에서 변경이력을 읽습니다(계정당 한 줄). */
ACTIONS.adWatchSave = function (me, p) {
  adAllowed_(me);
  const cid = text_(p.cid, 40);
  if (!cid) throw new Error('계정을 찾을 수 없습니다.');
  return locked_(function () {
    const has = adMemoRows_().some(function (r) { return low_(r['이메일']) === me.email && String(r['계정']) === cid && r['분류'] === '변경이력읽기'; });
    if (p.on && !has) insert_('광고메모', { id: uid_(), '이메일': me.email, '계정': cid, '계정명': text_(p.name, 100), '날짜': today_(), '분류': '변경이력읽기', '내용': 'Y', '작성시각': now_() });
    if (!p.on && has) remove_('광고메모', function (r) { return low_(r['이메일']) === me.email && String(r['계정']) === cid && r['분류'] === '변경이력읽기'; });
    return !!p.on;
  });
};

ACTIONS.adMemoDelete = function (me, p) {
  adAllowed_(me);
  return locked_(function () {
    const n = remove_('광고메모', function (r) { return String(r.id) === String(p.id) && low_(r['이메일']) === me.email; });
    if (!n) throw new Error('본인이 쓴 메모만 지울 수 있습니다.');
    return n;
  });
};


/* ───────────────────────── 가이드 초안 ───────────────────────── */

/**
 * 드라이브의 '원보드_매체가이드' 시트(사내 교육 자료라 공개 코드에 넣지 않음)를 '가이드' 탭으로 옮깁니다.
 * 같은 매체·제목이 이미 있으면 건너뛰고, 대체되는 네이버 맵핑 초안은 지웁니다. 드라이브 검색은 하루 한 번만 하고,
 * 원본 시트가 바뀌었을 때만(새 가이드를 추가하면) 새 줄을 옮깁니다.
 */
/** 할일 시트에 '업체' 칸이 없으면 한 번만 붙임(확인 기록은 ScriptProperties) */
function taskCols_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('COLS_할일') === '1') return;
  ensureCols_('할일');
  props.setProperty('COLS_할일', '1');
}

/** id → 값 묶음을 한 칸(col)에 한 번에 씀(반복 쓰기 없이 setValues 한 번) */
function fillCol_(name, col, byId) {
  const ids = Object.keys(byId);
  if (!ids.length) return 0;
  forget_(name);
  const sh = sheet_(name);
  const vals = sh.getDataRange().getValues();
  const k = vals[0].indexOf('id'), c = vals[0].indexOf(col);
  if (c < 0) return 0;
  let n = 0;
  const out = vals.slice(1).map(function (r) {
    const v = byId[String(cell_(r[k]))];
    if (v) { n++; return [safe_(v)]; }
    return [r[c]];
  });
  if (out.length) sh.getRange(2, c + 1, out.length, 1).setValues(out);
  return n;
}

/** 예전에 만든 시트에 새 칸(SCHEMA에 추가된 칸)이 없으면 맨 오른쪽에 제목만 붙입니다 */
function ensureCols_(name) {
  const sh = sheet_(name);
  const head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  const miss = (SCHEMA[name] || []).filter(function (h) { return head.indexOf(h) < 0; });
  if (!miss.length) return;
  forget_(name);
  sh.getRange(1, head.length + 1, 1, miss.length).setValues([miss]).setFontWeight('bold');
}

function guideImport_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('GUIDE_SRC') === today_()) return;
  props.setProperty('GUIDE_SRC', today_());
  try {
    const it = DriveApp.getFilesByName('원보드_매체가이드');
    if (!it.hasNext()) return;
    const file = it.next();
    const ver = file.getId() + '|' + file.getLastUpdated().getTime();
    if (props.getProperty('GUIDE_SRC_VER') === ver) return;
    const src = tableRows_(SpreadsheetApp.openById(file.getId()).getSheets()[0]);
    if (!src.length) return;
    locked_(function () {
      ensureCols_('가이드');
      forget_('가이드');
      const sh = sheet_('가이드'), vals = sh.getDataRange().getValues(), head = vals[0];
      const col = function (h) { return head.indexOf(h); };
      const key = function (m, t) { return String(m) + '|' + String(t); };
      const srcOf = {};
      src.forEach(function (g) { if (g['제목']) srcOf[key(g['매체'], g['제목'])] = g; });
      // 자료 없이 만든 초안(팀장 검수 전)은 모두 지웁니다
      const isDraft = function (r) { return String(r[col('내용')]).indexOf('※ 팀장 검수 전 초안') === 0; };
      const seen = {};
      const body = vals.slice(1).filter(function (r) { return r.some(function (c) { return c !== ''; }) && !isDraft(r); }).map(function (r) {
        const k = key(r[col('매체')], r[col('제목')]), g = srcOf[k];
        seen[k] = 1;
        if (!g) return r;
        // 원본이 더 최근에 고쳐졌으면 내용을 원본으로 바꿉니다(보드에서 고친 게 더 최근이면 그대로 둠)
        if (String(cell_(g['수정일'])) > String(cell_(r[col('수정일')]))) {
          ['구분', '내용', '링크', '순서', '이미지'].forEach(function (h) { if (col(h) >= 0 && g[h] !== undefined) r[col(h)] = safe_(g[h]); });
          r[col('수정일')] = cell_(g['수정일']);
        } else if (g['이미지'] && !r[col('이미지')]) {
          r[col('이미지')] = g['이미지'];
        }
        return r;
      });
      src.forEach(function (g) {
        const k = key(g['매체'], g['제목']);
        if (!g['제목'] || seen[k]) return;
        seen[k] = 1;
        const rec = { id: uid_(), '매체': g['매체'], '구분': g['구분'] || '맵핑 방법', '제목': g['제목'], '내용': g['내용'], '링크': g['링크'] || '',
          '순서': g['순서'] || 50, '수정일': cell_(g['수정일']) || today_(), '이미지': g['이미지'] || '' };
        body.push(head.map(function (h) { return safe_(rec[h]); }));
      });
      // 한 번에 다시 씁니다(줄이 줄었으면 남는 줄은 비움)
      const n = Math.max(vals.length - 1, body.length);
      const out = body.concat([]);
      while (out.length < n) out.push(head.map(function () { return ''; }));
      if (n) sh.getRange(2, 1, n, head.length).setValues(out);
      forget_('가이드');
    });
    props.setProperty('GUIDE_SRC_VER', ver);
  } catch (e) { /* 다음 날 다시 시도 */ }
}


/* ───────────────────────── 정시 자동 실행 (GitHub 예약 대신) ─────────────────────────
 * GitHub 무료 예약 실행은 몇 시간씩 밀립니다(실측 9시간). 그래서 원보드가 10분마다 깨어나
 * 설정 탭 '자동실행'의 시각이 되면 GitHub에 "지금 실행"(workflow_dispatch)을 요청합니다.
 * 필요한 것: 설정 탭 '깃허브토큰'(Actions 읽기·쓰기 권한만 있는 토큰).
 */
const KICK_WF = { '오늘점검': 'board-sa.yml', '인트라넷': 'board-sync.yml' };

/** 팀장이 보드를 열 때 한 번: 새 설정 줄 추가 + 10분 예약 만들기 */
function ensureKick_() {
  try {
    const props = PropertiesService.getScriptProperties();
    // 기본 설정 줄 수를 같이 적어 둔다 → 새 설정이 생기면(예: 교육자료폴더ID) 다음에 팀장이 열 때 그 줄이 자동으로 추가된다
    const ready = '3:' + DEFAULT_SETTINGS.length;
    if (props.getProperty('KICK_READY') === ready) return;
    // 설정 탭에 없는 기본 설정만 한 번에 추가(setup 을 다시 돌리지 않아도 되게)
    const have = rows_('설정').map(function (r) { return r['키']; });
    const add = DEFAULT_SETTINGS.filter(function (d) { return have.indexOf(d[0]) < 0; })
      .map(function (d) { return { '키': d[0], '값': d[1], '설명': d[2] }; });
    if (add.length) insertMany_('설정', add);
    ensureCols_('팀원');   // 새 칸(인턴·입사일)이 없으면 제목만 붙임
    if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'kickRunner'; })) {
      ScriptApp.newTrigger('kickRunner').timeBased().everyMinutes(10).create();
    }
    props.setProperty('KICK_READY', ready);
  } catch (e) { /* 다음에 다시 */ }
}

/** '오늘점검 09:35 평일 공지' 같은 줄을 읽습니다 */
function kickSlots_(text) {
  return String(text || '').split(/[,\n]/).map(function (x) {
    const m = x.trim().match(/^(\S+)\s+(\d{1,2}):(\d{2})\s*(매일|평일)?\s*(공지)?/);
    if (!m || !KICK_WF[m[1]]) return null;
    return { name: m[1], wf: KICK_WF[m[1]], at: ('0' + m[2]).slice(-2) + ':' + m[3], weekday: m[4] === '평일', notify: !!m[5] };
  }).filter(Boolean);
}

/** 10분마다 실행(예약). 시각이 지났고 오늘 아직 안 보낸 것만 GitHub에 실행 요청 */
function kickRunner() {
  MEMO_ = {};
  // 예약(팀장 권한)으로만 돌게: 화면에서 팀원이 부르면 무시
  const em = low_(Session.getActiveUser().getEmail());
  if (em && !members_().some(function (m) { return m.email === em && m.role === 'lead'; })) return;
  const s = settings_();
  if (!s['깃허브토큰']) return;
  const props = PropertiesService.getScriptProperties();
  const day = today_(), hm = now_().slice(11), w = dt_(day).getUTCDay();
  kickSlots_(s['자동실행']).forEach(function (k) {
    if (k.weekday && (w === 0 || w === 6)) return;
    const key = 'K|' + day + '|' + k.name + '|' + k.at;
    // 정한 시각부터 1시간 안에만(보드가 오래 멈췄다 깨어나도 한꺼번에 몰아 보내지 않게)
    const done = props.getProperty(key) || '';
    // 보냈으면 끝, 실패는 10분 간격으로 3번까지 다시 시도
    if (hm < k.at || hm > addMin_(k.at, 60) || done === 'ok' || Number(done.replace('fail', '') || 0) >= 3) return;
    const r = kick_(s, k);
    props.setProperty(key, r.ok ? 'ok' : 'fail' + (Number(done.replace('fail', '') || 0) + 1));
    props.setProperty('KICK_LAST', now_() + ' ' + k.name + ' ' + k.at + (r.ok ? ' 요청함' : ' 실패: ' + r.error));
  });
  // 애드부스트 소진 현황 자동 공지(담당자별). 그날 알리미가 읽어 온 금액이 있을 때만 보낸다
  const an = advAuto_(s);
  if (!OFF.promo && Number(props.getProperty('ADV_ON') || 0) > 0 && (!an.until || day <= an.until)) an.at.forEach(function (at) {
    const key = 'K|' + day + '|애드부스트공지|' + at, done = props.getProperty(key) || '';
    if (hm < at || hm > addMin_(at, 60) || done === 'ok' || Number(done.replace('fail', '') || 0) >= 3) return;
    let r;
    try { advNotice_(s, true); r = { ok: true }; } catch (e) { r = { ok: false, error: e.message }; }
    props.setProperty(key, r.ok ? 'ok' : 'fail' + (Number(done.replace('fail', '') || 0) + 1));
    props.setProperty('KICK_LAST', now_() + ' 애드부스트공지 ' + at + (r.ok ? ' 요청함' : ' 실패: ' + r.error));
  });
  // 지난 기록 정리(3일 지난 것)
  const old = addDays_(day, -3);
  Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf('K|') === 0 && k.slice(2, 12) < old) props.deleteProperty(k); });
}

function addMin_(hm, n) {
  const t = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)) + n;
  return ('0' + Math.min(23, Math.floor(t / 60))).slice(-2) + ':' + ('0' + (t >= 1440 ? 59 : t % 60)).slice(-2);
}

/** GitHub 에 workflow_dispatch 요청 */
function kick_(s, k) {
  const repo = s['깃허브저장소'] || 'tnsghd7439-jpg/-';
  const head = { Authorization: 'Bearer ' + s['깃허브토큰'], Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  try {
    const props = PropertiesService.getScriptProperties();
    let ref = props.getProperty('KICK_REF');
    if (!ref) {
      const info = UrlFetchApp.fetch('https://api.github.com/repos/' + repo, { headers: head, muteHttpExceptions: true });
      if (info.getResponseCode() !== 200) return { ok: false, error: '저장소를 읽지 못함(' + info.getResponseCode() + ') — 토큰 권한을 확인하세요' };
      ref = JSON.parse(info.getContentText()).default_branch;
      props.setProperty('KICK_REF', ref);
    }
    const body = { ref: ref };
    if (k.wf === 'board-sa.yml') body.inputs = { notify: k.notify ? 'true' : 'false' };
    const r = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + '/actions/workflows/' + k.wf + '/dispatches', {
      method: 'post', contentType: 'application/json', headers: head, payload: JSON.stringify(body), muteHttpExceptions: true });
    if (r.getResponseCode() === 204) return { ok: true };
    return { ok: false, error: 'GitHub 응답 ' + r.getResponseCode() };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e).slice(0, 120) };
  }
}

/* ───────────────────────── 애드부스트 한도 알림 (광고세팅서포터 · 팀장 전용) ─────────────────────────
   이번 달 1일부터 쓴 ADVoost 쇼핑(성과형 디스플레이의 GFA_PMAX 캠페인) 광고비가 한도에 가까워지면 구글챗으로 알린다.
   - 사용액은 공식 API에 없어 팀장 알리미가 1시간마다 광고센터 화면과 같은 조회로 읽어 온다(advoost.js).
   - 대상 목록(광고계정 번호·광고주명·담당자)은 드라이브 파일 advcfg, 마지막 확인 결과는 advst. 시트는 쓰지 않는다(시트 읽기 증가 없음).
   - 구글챗 발송은 GitHub Actions board-chat 이 한다(웹훅 주소가 GitHub Secrets 에만 있어서). 보낼 글은 advmsg 에 쌓아 두면 가져간다.
   - 자동 끄기는 설정 '애드부스트_자동끄기'가 '켬'일 때만 알리미가 한다. 기본은 끔(알림만). */
function advJson_(key, dflt) { try { const j = JSON.parse(blobRead_(key) || 'null'); return j || dflt; } catch (e) { return dflt; } }
function advCfg_() { const c = advJson_('advcfg', {}); return { list: c.list || [] }; }
function advCfgWrite_(list) {
  blobWrite_('advcfg', JSON.stringify({ list: list }));
  PropertiesService.getScriptProperties().setProperty('ADV_ON', String(list.length));   // 알리미 확인(5분마다)이 드라이브를 읽지 않게
}
function advRule_(s) {
  const a = String(s['애드부스트_한도'] || '45000,60000').split(',').map(num_).filter(function (n) { return n > 0; });
  const limit = a.length > 1 ? a[1] : (a[0] || 60000);
  return { warn: a.length > 1 ? Math.min(a[0], limit) : Math.round(limit * 0.75), limit: limit, autoOff: /^(켬|켜기|on|y)$/i.test(String(s['애드부스트_자동끄기'] || '').trim()) };
}
/** 세는 기간의 첫날 = 이번 달 1일(사용자 지시 2026-12-16: 충전일을 없애고 이번 달로). 달이 바뀌면 알림 단계도 처음부터 */
function advFrom_() { return today_().slice(0, 8) + '01'; }
/** 자동 공지 시각·종료일(설정 줄이 아직 없으면 기본값: 10:00·16:00, 2026-12-31 까지) */
function advAuto_(s) {
  const at = list_(s['애드부스트_자동공지'] === undefined ? '10:00,16:00' : s['애드부스트_자동공지']).map(function (x) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(x).trim()); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }).filter(String);
  const u = String(s['애드부스트_공지종료'] === undefined ? '2026-12-31' : s['애드부스트_공지종료']).trim();
  return { at: at, until: /^\d{4}-\d{2}-\d{2}$/.test(u) ? u : '' };
}
function advLead_(me) { if (OFF.promo) throw new Error('프로모션이 끝나 이 기능은 꺼져 있어요.'); if (!isLead_(me)) throw new Error('팀장만 쓸 수 있어요.'); }
/** 적어 둔 번호 → 광고계정 번호(adAccountNo)와 관리계정 번호 후보. 오늘 점검 수집 결과에서 찾고, 없으면 적은 번호를 그대로 쓴다 */
function advResolve_(list, lead) {
  const raw = blobRead_('sa');
  let accs = [];
  try { accs = (raw ? JSON.parse(raw).accounts : []) || []; } catch (e) { accs = []; }
  const byNo = {}, byCid = {}, cnt = {};
  const names = [lead.manager, lead.name].filter(String);
  accs.forEach(function (a) {
    if (a.adAccountNo) byNo[String(a.adAccountNo)] = a;
    if (a.customerId) byCid[String(a.customerId)] = a;
    names.forEach(function (n) { const v = (a.memberAccess || {})[n]; if (v) cnt[v] = (cnt[v] || 0) + 1; });
  });
  const mine = Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x]; })[0] || '';   // 팀장 본인 관리계정 번호
  return list.map(function (t) {
    const a = byNo[t.id] || byCid[t.id] || null, vias = [];
    const add = function (v) { v = String(v || ''); if (v && vias.indexOf(v) < 0) vias.push(v); };
    if (a) names.forEach(function (n) { add((a.memberAccess || {})[n]); });
    add(mine);
    if (a) { add(a.accessManagerAccountNo); add((a.memberAccess || {})[t.owner]); }
    return { id: t.id, no: String(a && a.adAccountNo ? a.adAccountNo : t.id), known: !!a, vias: vias,
      link: String((a && (a.memberAccess || {})[t.owner]) || vias[0] || '') };
  });
}
/** 알리미가 확인할 목록(번호·기간 첫날만, 이름은 안 보냄). 팀장 연결 코드로만 */
function advList_(code) {
  const m = code && code.length >= 16 ? members_().find(function (x) { return x.code && x.code === code; }) : null;
  if (!m || m.role !== 'lead') return { ok: false, error: '팀장 알리미 연결 코드가 맞지 않습니다.' };
  const list = advCfg_().list, mf = advFrom_();
  const rule = advRule_(settings_()), res = advResolve_(list, m), by = {};
  res.forEach(function (r) { by[r.id] = r; });
  return { ok: true, today: today_(), limit: rule.limit, autoOff: rule.autoOff,
    targets: list.map(function (t) { return { id: t.id, no: by[t.id].no, from: mf, vias: by[t.id].vias }; }) };
}
/** 알리미가 보낸 확인 결과 → 상태 저장 + 알릴 것이 생기면 구글챗 글을 쌓고 발송 작업을 부른다. doPost 의 잠금 안에서 실행 */
function advTake_(lead, p) {
  const s = settings_(), rule = advRule_(s), cfg = advCfg_().list, st = advJson_('advst', {}), by = {}, lines = [];
  const res = advResolve_(cfg, lead), link = {}, mf = advFrom_();
  res.forEach(function (r) { link[r.id] = r; });
  cfg.forEach(function (t) { by[t.id] = t; });
  const won = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원'; };
  let seen = 0;
  (p.results || []).slice(0, 500).forEach(function (r) {
    const id = text_(r.id, 40), t = by[id];
    if (!t) return;
    const x = st[id] || { stage: 0 };
    x.at = now_();
    if (r.ok !== true) { x.err = text_(r.err, 60) || '읽지 못함'; st[id] = x; return; }
    seen++;
    const cost = Math.max(0, num_(r.cost)), enabled = Math.max(0, num_(r.enabled)), paused = (r.paused || []).length;
    const stage = cost >= rule.limit ? 2 : cost >= rule.warn ? 1 : 0;
    x.err = ''; x.cost = cost; x.enabled = enabled - paused < 0 ? 0 : enabled - paused; x.camps = Math.max(0, num_(r.camps)); x.okAt = x.at;
    if (r.offErr) x.offErr = text_(r.offErr, 60); else delete x.offErr;
    const url = 'https://ads.naver.com/manage/ad-accounts/' + link[id].no + '/all-campaigns' + (link[id].link ? '?accessManagerAccountNo=' + link[id].link : '');
    const who = t.name + (t.owner ? ' (' + t.owner + ')' : '');
    if (x.from && x.from !== mf) { x.stage = 0; delete x.msgAt; delete x.offAt; }   // 달이 바뀌면 처음부터 다시 센다
    const again = !x.msgAt || rptAgeMin_(x.msgAt) >= 180;
    if (paused) { x.offAt = x.at; lines.push('⛔ ' + who + ' — ' + won(cost) + ' 사용, ADVoost 쇼핑 캠페인 ' + paused + '개를 자동으로 껐습니다\n' + url); x.msgAt = x.at; }
    else if (stage === 2 && x.enabled > 0 && (x.stage < 2 || again)) {
      lines.push('🔴 ' + who + ' — ' + won(cost) + ' 사용, 한도 ' + won(rule.limit) + ' 도달. 지금 꺼 주세요' + (r.offErr ? ' (자동 끄기 실패: ' + x.offErr + ')' : '') + '\n' + url); x.msgAt = x.at;
    } else if (stage === 1 && x.stage < 1 && x.enabled > 0) { lines.push('🟡 ' + who + ' — ' + won(cost) + ' 사용, 곧 한도 ' + won(rule.limit) + '\n' + url); x.msgAt = x.at; }
    x.stage = stage; x.from = mf;
    st[id] = x;
  });
  Object.keys(st).forEach(function (k) { if (!by[k] && k !== '_') delete st[k]; });
  st._ = { at: now_(), seen: seen, asked: (p.results || []).length, v: text_(p.v, 12) };
  blobWrite_('advst', JSON.stringify(st));
  let sent = '';
  if (lines.length) {
    const q = advJson_('advmsg', []);
    q.push('📣 애드부스트 한도 알림 · ' + now_().slice(5) + '\n' + lines.join('\n'));
    blobWrite_('advmsg', JSON.stringify(q.slice(-20)));
    const k = s['깃허브토큰'] ? kick_(s, { wf: 'board-chat.yml' }) : { ok: false, error: '깃허브토큰 없음' };
    sent = k.ok ? 'ok' : k.error;
  }
  return { seen: seen, alerts: lines.length, sent: sent, lines: lines.map(function (l) { return l.split('\n')[0]; }).slice(0, 5) };
}
/** 구글챗 발송 작업(board-chat)이 보낼 글을 가져간다. 한 번 가져가면 비운다 */
function advMsg_(token) {
  const s = settings_();
  if (!s['수집토큰'] || token !== s['수집토큰']) return { ok: false, error: 'token' };
  return locked_(function () {
    const q = advJson_('advmsg', []);
    if (q.length) blobWrite_('advmsg', '[]');
    return { ok: true, texts: q };
  });
}
ACTIONS.advView = function (me) {
  advLead_(me);
  const s = settings_(), cfg = advCfg_().list, st = advJson_('advst', {}), res = advResolve_(cfg, me), by = {}, mf = advFrom_();
  res.forEach(function (r) { by[r.id] = r; });
  return { rule: advRule_(s), from: mf, auto: advAuto_(s), ready: !!s['깃허브토큰'], last: st._ || null, today: today_(),
    list: cfg.map(function (t) {
      const x = st[t.id] || {}, r = by[t.id];
      return { id: t.id, name: t.name, owner: t.owner, no: r.no, known: r.known, via: r.link,
        cost: x.from === mf && x.okAt ? num_(x.cost) : null, enabled: x.enabled, camps: x.camps, okAt: x.okAt || '', err: x.err || '', offAt: x.offAt || '', offErr: x.offErr || '' };
    }) };
};
/** 표를 통째로 붙여넣기: '팀' 칸이 맞는 줄만 골라 번호·광고주명·담당자만 남긴다(계좌 번호 같은 다른 칸은 저장하지 않는다) */
ACTIONS.advImportSave = function (me, p) {
  advLead_(me);
  const team = text_(p.team, 20).replace(/\s+/g, '');
  const rows = String(p.text || '').slice(0, 200000).split(/\r?\n/).map(function (l) { return l.split('\t').map(function (c) { return c.trim(); }); });
  let col = { team: 1, owner: 2, name: 3, id: 4 }, head = false;
  rows.some(function (r) {
    const i = r.indexOf('광고계정ID');
    if (i < 0) return false;
    col = { team: r.indexOf('팀'), owner: r.indexOf('마케터'), name: r.indexOf('광고주명'), id: i };
    return (head = true);
  });
  const got = {};
  rows.forEach(function (r0) {
    let r = r0;
    // 머리줄 없이 몇 줄만 붙여넣은 경우: 팀 이름이 있는 칸을 찾아 그 뒤 세 칸을 마케터·광고주명·번호로 읽는다(맨 앞 번호 칸이 있든 없든)
    if (!head && team) { const i = r.findIndex(function (c) { return c.replace(/\s+/g, '') === team; }); if (i < 0) return; r = ['', r[i], r[i + 1], r[i + 2], r[i + 3]]; }
    const id = String(r[col.id] || '').replace(/[^\d]/g, '');
    if (!/^\d{3,12}$/.test(id) || String(r[col.id]).trim() !== id) return;
    if (team && col.team >= 0 && String(r[col.team] || '').replace(/\s+/g, '') !== team) return;
    got[id] = { id: id, name: text_(r[col.name], 60) || id, owner: col.owner >= 0 ? text_(r[col.owner], 20) : '' };
  });
  const ids = Object.keys(got);
  if (!ids.length) throw new Error('넣을 줄을 찾지 못했어요. 줄에 팀 이름(예: 6팀) · 마케터 · 광고주명 · 광고계정ID가 이 순서로 있는지, 팀 이름이 맞는지 봐 주세요.');
  if (ids.length > 300) throw new Error('한 번에 300개까지만 넣을 수 있어요.');
  return locked_(function () {
    const list = advCfg_().list; let added = 0, changed = 0;
    list.forEach(function (t) { if (got[t.id]) { t.name = got[t.id].name; t.owner = got[t.id].owner; delete t.from; delete got[t.id]; changed++; } });
    Object.keys(got).forEach(function (id) { list.push(got[id]); added++; });
    advCfgWrite_(list);
    return { added: added, changed: changed, total: list.length };
  });
};
/** 담당자별 현재 소진 현황을 구글챗으로(담당자마다 글 하나). 알림 단계와는 상관없이 지금 가진 금액 그대로 보낸다 */
ACTIONS.advNoticeSave = function (me) { advLead_(me); return advNotice_(settings_(), false); };
/** auto = 정해진 시각의 자동 공지: 오늘 알리미가 읽어 온 금액이 없으면(팀장 PC가 꺼져 있던 날) 보내지 않는다 */
function advNotice_(s, auto) {
  const rule = advRule_(s), mf = advFrom_();
  if (!s['깃허브토큰']) throw new Error('설정 탭에 깃허브토큰이 없어 구글챗으로 보낼 수 없어요.');
  const won = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원'; };
  return locked_(function () {
    const cfg = advCfg_().list, st = advJson_('advst', {}), by = {}, order = [];
    let read = 0;
    cfg.forEach(function (t) {
      const x = st[t.id] || {}, had = x.from === mf && !!x.okAt, ok = had && !x.err, cost = ok ? num_(x.cost) : -1, who = t.owner || '담당자 없음';
      if (ok) read++;
      if (!by[who]) { by[who] = []; order.push(who); }
      by[who].push({ cost: cost, line: '· ' + t.name + ' — ' + (!ok ? (x.err ? '읽지 못함' + (had ? ' (마지막으로 읽은 ' + String(x.okAt).slice(5, 10) + ' 금액 ' + won(num_(x.cost)) + ')' : '') : '확인 전')
        : cost <= 0 ? '현재 소진액은 0원입니다.' : (cost >= rule.limit ? '🔴 ' : cost >= rule.warn ? '🟡 ' : '') + won(cost) + (x.enabled > 0 ? '' : ' (꺼짐)')) });
    });
    if (!cfg.length) throw new Error('목록이 비어 있어요.');
    const last = String((st._ || {}).at || '');
    if (auto && last.slice(0, 10) !== today_()) throw new Error('오늘 읽어 온 금액이 없음');
    if (!read) throw new Error('아직 읽어 온 금액이 없어요. 알리미에서 「애드부스트 한도 확인 · 지금 확인」을 먼저 눌러 주세요.');
    const texts = order.map(function (who) {
      const rows = by[who].sort(function (a, b) { return b.cost - a.cost; });
      return '📣 애드부스트 소진 현황 · ' + who + ' (' + rows.length + '개) · ' + (last ? last.slice(5, 16) : now_().slice(5)) + ' 기준\n이번 달 1일부터 쓴 ADVoost 쇼핑 광고비 · 한도 ' + won(rule.limit) + '\n'
        + rows.map(function (r) { return r.line; }).join('\n');
    });
    const wait = advJson_('advmsg', []);   // 부르기에 실패해 남아 있는 같은 글은 다시 쌓지 않는다
    blobWrite_('advmsg', JSON.stringify(wait.concat(texts.filter(function (t) { return wait.indexOf(t) < 0; })).slice(-20)));
    const k = kick_(s, { wf: 'board-chat.yml' });
    if (!k.ok) throw new Error('구글챗 발송 작업을 부르지 못했어요: ' + k.error);
    return { owners: texts.length, read: read, total: cfg.length };
  });
}
ACTIONS.advRowDelete = function (me, p) {
  advLead_(me);
  const ids = {}; list_(p.ids).forEach(function (x) { ids[text_(x, 12)] = 1; });
  return locked_(function () {
    const list = advCfg_().list.filter(function (t) { return !ids[t.id]; });
    advCfgWrite_(list);
    return { total: list.length };
  });
};
