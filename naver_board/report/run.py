"""원보드 '광고세팅서포터 › 보고서 받기' — 화면에서 요청한 계정·기간·항목의 보고서를 만들어 원보드로 보낸다.

GitHub Actions(board-report)에서 원보드가 요청할 때만 돈다. 조회만 하고 광고 설정은 바꾸지 않는다.

하는 일
  1. 원보드에 기다리는 요청을 물어본다(?api=rptJobs — 받아 가는 순간 '만드는 중'으로 바뀐다).
  2. 요청마다 필요한 하루치 대용량 보고서를 날짜별로 받아 고른 항목(캠페인·키워드·검색어·시간대 …)별로 합친다.
     캠페인·광고그룹·키워드·소재·매체 번호는 이름으로 바꾼다.
  3. '광고 정보'(캠페인·광고그룹·키워드·소재·쇼핑 상품·확장소재 목록)는 일괄 다운로드를 그대로 표로 만든다.
  4. 표 묶음을 조각으로 잘라 원보드로 보낸다(doPost report). 화면이 그걸 엑셀 파일로 저장한다.

환경변수: NAVER_API_KEY, NAVER_SECRET_KEY, NAVER_CUSTOMER_ID, BOARD_URL, BOARD_TOKEN
공개 저장소의 실행 기록은 누구나 볼 수 있으므로 광고주 이름·금액은 출력하지 않고 건수만 출력한다.
"""
import concurrent.futures
import importlib.util
import json
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent.parent / "naver_dash"))
# naver_board/analyze/run.py 의 보고서 받기·이름 조회를 같이 쓴다(파일 이름이 같아 따로 불러온다)
_spec = importlib.util.spec_from_file_location("analyze_run", ROOT.parent / "analyze" / "run.py")
an = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(an)

KST = an.KST
MAX_ROWS = 100000          # 표 하나에 담는 줄 수(넘으면 광고비 큰 순으로 자르고 표에 적는다)
PART = 3_000_000           # 원보드로 보내는 조각 하나의 글자 수
CONV_DETAIL_DAYS = 44      # 시간대·쇼핑 검색어의 전환은 최근 약 45일치만 받을 수 있다
DEVICE = {"P": "PC", "M": "모바일"}
MATCH = {"0": "일치", "1": "확장", "2": "일치(유사검색어)", "5": "일치"}
AGE = {"0013": "13세 이하", "1418": "14~18세", "1924": "19~24세", "2529": "25~29세", "3034": "30~34세", "3539": "35~39세",
       "4044": "40~44세", "4549": "45~49세", "5054": "50~54세", "5559": "55~59세", "6099": "60세 이상", "XXXX": "알 수 없음"}

# 보고서 종류별 칸 번호(네이버 공식 문서 2026-12 기준, 0부터). s = 노출·클릭·비용·순위합, c = 전환방식·전환유형·전환수·전환매출
COL = {
    "AD": {"camp": 2, "group": 3, "kw": 4, "ad": 5, "media": 7, "device": 8, "s": (9, 10, 11, 12)},
    "AD_CONVERSION": {"camp": 2, "group": 3, "kw": 4, "ad": 5, "media": 7, "device": 8, "c": (9, 10, 11, 12)},
    "AD_DETAIL": {"camp": 2, "group": 3, "hour": 7, "s": (11, 12, 13, 14)},
    "AD_CONVERSION_DETAIL": {"camp": 2, "group": 3, "hour": 7, "c": (11, 12, 13, 14)},
    "EXPKEYWORD": {"camp": 2, "group": 3, "term": 4, "match": 7, "s": (8, 9, 10, None)},
    "SHOPPINGKEYWORD_DETAIL": {"camp": 2, "group": 3, "term": 4, "s": (11, 12, 13, 14)},
    "SHOPPINGKEYWORD_CONVERSION_DETAIL": {"camp": 2, "group": 3, "term": 4, "c": (11, 12, 13, 14)},
    "CRITERION": {"crit": 2, "s": (4, 5, 6, None)},
    "CRITERION_CONVERSION": {"crit": 2, "c": (4, 5, 6, 7)},
}
# 화면의 체크 항목 → (표 이름, 실적 보고서, 전환 보고서, 나누는 기준)
KINDS = {
    "camp": ("캠페인", "AD", "AD_CONVERSION", ["camp"]),
    "group": ("광고그룹", "AD", "AD_CONVERSION", ["camp", "group"]),
    "kw": ("키워드", "AD", "AD_CONVERSION", ["camp", "group", "kw"]),
    "ad": ("소재", "AD", "AD_CONVERSION", ["camp", "group", "ad"]),
    "media": ("매체", "AD", "AD_CONVERSION", ["media"]),
    "device": ("PC·모바일", "AD", "AD_CONVERSION", ["device"]),
    "day": ("일자", "AD", "AD_CONVERSION", ["date"]),
    "dow": ("요일", "AD", "AD_CONVERSION", ["dow"]),
    "hour": ("시간대", "AD_DETAIL", "AD_CONVERSION_DETAIL", ["hour"]),
    "gender": ("성별", "CRITERION", "CRITERION_CONVERSION", ["gender"]),
    "age": ("연령대", "CRITERION", "CRITERION_CONVERSION", ["age"]),
    "term": ("파워링크 검색어", "EXPKEYWORD", None, ["camp", "group", "term", "match"]),
    "sterm": ("쇼핑 검색어", "SHOPPINGKEYWORD_DETAIL", "SHOPPINGKEYWORD_CONVERSION_DETAIL", ["camp", "group", "term"]),
}
DIM_HEAD = {"camp": ["캠페인 유형", "캠페인"], "group": ["광고그룹"], "kw": ["키워드"], "ad": ["소재"], "media": ["매체"],
            "device": ["PC·모바일"], "date": ["일자"], "dow": ["요일"], "hour": ["시간대"], "gender": ["성별"], "age": ["연령대"],
            "term": ["검색어"], "match": ["검색 유형"]}
# 광고 정보(일괄 다운로드): 화면 항목 → (표 이름, item, 칸 제목 — 네이버 공식 문서의 칸 순서)
ON = "상태(0 켜짐, 1 꺼짐)"
MASTER = {
    "m_camp": ("캠페인 목록", "Campaign", ["고객 ID", "캠페인 ID", "캠페인 이름", "캠페인 유형(1 파워링크, 2 쇼핑검색, 3 파워컨텐츠, 4 브랜드검색)", "노출 방식",
                                       "기간 사용", "시작일", "종료일", "등록 시각", "삭제 시각", ON, "공유 예산 ID"]),
    "m_group": ("광고그룹 목록", "Adgroup", ["고객 ID", "광고그룹 ID", "캠페인 ID", "광고그룹 이름", "기본 입찰가", ON, "콘텐츠 매체 입찰가 사용", "콘텐츠 매체 입찰가",
                                        "PC 입찰 가중치", "모바일 입찰 가중치", "비즈채널 ID(모바일)", "비즈채널 ID(PC)", "등록 시각", "삭제 시각", "콘텐츠 유형",
                                        "광고그룹 유형", "공유 예산 ID", "확장 검색 사용", "AI 광고 사용"]),
    "m_kw": ("키워드 목록", "Keyword", ["고객 ID", "광고그룹 ID", "키워드 ID", "키워드", "입찰가", "연결 주소(PC)", "연결 주소(모바일)", ON, "검수 상태",
                                     "광고그룹 입찰가 사용", "등록 시각", "삭제 시각", "키워드 유형"]),
    "m_ad": ("파워링크 소재 목록", "Ad", ["고객 ID", "광고그룹 ID", "소재 ID", "검수 상태", "제목", "설명", "연결 주소(PC)", "연결 주소(모바일)", ON, "등록 시각", "삭제 시각"]),
    "m_prod": ("쇼핑 상품 목록", "ShoppingProduct", ["고객 ID", "광고그룹 ID", "소재 ID", "검수 상태", ON, "광고 상품명", "광고 이미지 주소", "입찰가", "광고그룹 입찰가 사용",
                                                "연결 상태", "등록 시각", "삭제 시각", "상품 ID", "쇼핑몰 상품 ID", "상품명", "상품 이미지 주소", "연결 주소(PC)",
                                                "연결 주소(모바일)", "가격", "배송비", "카테고리 1", "카테고리 2", "카테고리 3", "카테고리 4",
                                                "카테고리 ID 1", "카테고리 ID 2", "카테고리 ID 3", "카테고리 ID 4", "쇼핑몰 카테고리"]),
    "m_ext": ("확장소재 목록", "AdExtension", ["고객 ID", "확장소재 ID", "종류(번호)", "붙은 곳 ID", "비즈채널 ID(PC)", "비즈채널 ID(모바일)", "월", "화", "수", "목", "금", "토", "일",
                                            ON, "검수 상태", "등록 시각", "삭제 시각"]),
}
NUM_HEAD = ["노출수", "클릭수", "클릭률(%)", "평균 클릭비용", "광고비", "평균 노출순위", "전환수", "전환 매출", "구매완료수", "구매완료 매출", "구매 광고수익률(%)"]


def fnum(x) -> float:
    return an.fnum(x)


def crit_key(code: str, dim: str):
    """성별·연령 코드(광고그룹ID~코드) → 표시 이름. 그 기준이 아닌 줄은 None."""
    c = (code.split("~") + [""])[1]
    if dim == "gender":
        return an.GENDER.get(c)
    if dim == "age" and c.startswith("AG") and len(c) == 6:
        return AGE.get(c[2:], f"{c[2:4]}~{c[4:]}세")
    return None


def keys_of(tp: str, x: list, dims: list, day: date, by_day: bool):
    """한 줄을 어느 묶음에 더할지. 필요한 칸이 없으면 None."""
    col, out = COL[tp], []
    if by_day and "date" not in dims:
        out.append(f"{day:%Y-%m-%d}")
    for d in dims:
        if d == "date":
            out.append(f"{day:%Y-%m-%d}")
        elif d == "dow":
            out.append(str(day.weekday()))
        elif d in ("gender", "age"):
            k = crit_key(x[col["crit"]], d)
            if k is None:
                return None
            out.append(k)
        elif d == "hour":
            out.append(x[col[d]].zfill(2))
        else:
            out.append(x[col[d]])
    return tuple(out)


class Table:
    """항목 하나(예: 키워드)의 합계. 값 8칸: 노출, 클릭, 비용, 순위합, 전환수, 전환매출, 구매완료수, 구매완료 매출."""

    def __init__(self, kind: str, by_day: bool):
        self.kind, self.by_day, self.d = kind, by_day, {}
        self.name, self.stat, self.conv, self.dims = KINDS[kind]

    def feed(self, tp: str, rows: list, day: date):
        col = COL[tp]
        need = max([v for v in col.values() if isinstance(v, int)] + [i for i in (col.get("s") or col.get("c")) if i is not None])
        for x in rows:
            if len(x) <= need:
                continue
            k = keys_of(tp, x, self.dims, day, self.by_day)
            if k is None:
                continue
            v = self.d.get(k)
            if v is None:
                v = self.d[k] = [0.0] * 8
            if "s" in col:
                i, c, s, r = col["s"]
                v[0] += fnum(x[i]); v[1] += fnum(x[c]); v[2] += fnum(x[s])
                if r is not None:
                    v[3] += fnum(x[r])
            else:
                _m, t, n, s = col["c"]
                cnt, sales = fnum(x[n]), fnum(x[s])
                v[4] += cnt; v[5] += sales
                if x[t] == "purchase":
                    v[6] += cnt; v[7] += sales

    def ids(self, dim: str) -> set:
        if dim not in self.dims:
            return set()
        i = self.dims.index(dim) + (1 if self.by_day and "date" not in self.dims else 0)
        return {k[i] for k in self.d}

    def sheet(self, nm: dict, notes: list) -> dict:
        head = (["일자"] if self.by_day and "date" not in self.dims else []) + [h for d in self.dims for h in DIM_HEAD[d]]
        has_rank = COL[self.stat]["s"][3] is not None
        nums = [h for h in NUM_HEAD if has_rank or h != "평균 노출순위"]
        if not self.conv:
            nums = nums[:nums.index("전환수")]
        items = sorted(self.d.items(), key=lambda kv: -kv[1][2])
        note = list(notes)
        if len(items) > MAX_ROWS:
            note.append(f"줄이 많아 광고비 큰 순으로 {MAX_ROWS:,}줄만 담았습니다(전체 {len(items):,}줄).")
            items = items[:MAX_ROWS]
        if self.dims in (["date"], ["dow"], ["hour"]):   # 날짜·요일·시간은 순서대로
            items.sort(key=lambda kv: kv[0])
        rows = []
        for k, v in items:
            k, out = list(k), []
            if self.by_day and "date" not in self.dims:
                out.append(k.pop(0))
            for d, x in zip(self.dims, k):
                if d == "camp":
                    c = nm["camp"].get(x)
                    out += [c[1], c[0]] if c else ["", x]
                elif d == "group":
                    out.append(nm["group"].get(x, x))
                elif d == "kw":
                    out.append(nm["kw"].get(x, "" if x in ("-", "") else x))
                elif d == "ad":
                    out.append(nm["ad"].get(x, x))
                elif d == "media":
                    out.append(nm["media"].get(x, x))
                elif d == "device":
                    out.append(DEVICE.get(x, x))
                elif d == "dow":
                    out.append(an.DOW[int(x)] + "요일")
                elif d == "hour":
                    out.append(f"{x}시")
                elif d == "match":
                    out.append(MATCH.get(x, x))
                else:
                    out.append(x)
            imp, clk, cost = v[0], v[1], v[2]
            n = [round(imp), round(clk), round(clk / imp * 100, 2) if imp else 0, round(cost / clk) if clk else 0, round(cost)]
            if has_rank:
                n.append(round(v[3] / imp, 1) if imp else 0)
            if self.conv:
                n += [round(v[4]), round(v[5]), round(v[6]), round(v[7]), round(v[7] / cost * 100) if cost else 0]
            rows.append(out + n)
        return {"name": self.name, "head": head + nums, "rows": rows, "note": note}


def keyword_names(api, cid, group_ids) -> dict:
    out = {}
    for gid in group_ids:
        try:
            for k in api.get("/ncc/keywords", {"nccAdgroupId": gid}, customer_id=cid) or []:
                out[k["nccKeywordId"]] = k.get("keyword") or ""
        except RuntimeError:
            continue
    return out


def master(api, cid, item: str) -> list:
    """광고 정보 일괄 다운로드 한 종류(지금 계정에 있는 전체). 줄 목록."""
    job = an.signed(api, "POST", "/master-reports", cid, {"item": item})
    j = {}
    for _ in range(200):
        j = an.signed(api, "GET", f"/master-reports/{job['id']}", cid) or {}
        if j.get("status") in ("BUILT", "NONE", "ERROR"):
            break
        time.sleep(3)
    if j.get("status") == "NONE":
        return []
    if j.get("status") != "BUILT" or not j.get("downloadUrl"):
        raise RuntimeError(f"{item} 목록 상태 {j.get('status')}")
    text = api.download(j["downloadUrl"], cid)
    return [line.split("\t") for line in text.splitlines() if line.strip()]


def master_sheet(kind: str, rows: list) -> dict:
    name, _item, head = MASTER[kind]
    width = max([len(r) for r in rows] + [len(head)])
    head = head + [f"칸 {i + 1}" for i in range(len(head), width)]   # 문서에 없는 새 칸이 생겨도 버리지 않는다
    note = []
    if len(rows) > MAX_ROWS:
        note.append(f"줄이 많아 앞에서부터 {MAX_ROWS:,}줄만 담았습니다(전체 {len(rows):,}줄).")
        rows = rows[:MAX_ROWS]
    return {"name": name, "head": head, "rows": rows, "note": note}


def build(api, job: dict, today: date) -> dict:
    """요청 하나 → 표 묶음."""
    cid = str(job["cid"])
    d0, d1 = date.fromisoformat(job["from"]), date.fromisoformat(job["to"])
    days = [d0 + timedelta(days=i) for i in range((d1 - d0).days + 1)]
    kinds = [k for k in job.get("kinds") or [] if k in KINDS]
    tables = [Table(k, bool(job.get("byDay"))) for k in kinds]
    feeds = {}   # 보고서 종류 → 그걸 쓰는 표
    for t in tables:
        for tp in (t.stat, t.conv):
            if tp:
                feeds.setdefault(tp, []).append(t)
    todo = [(tp, day) for day in days for tp in feeds
            if not (tp.endswith("CONVERSION_DETAIL") and (today - day).days > CONV_DETAIL_DAYS)]
    cut = any(tp.endswith("CONVERSION_DETAIL") for tp in feeds) and (today - d0).days > CONV_DETAIL_DAYS
    failed = [0]

    def one(x):
        for attempt in range(2):
            try:
                return x, an.report(api, cid, x[0], x[1])
            except Exception:  # noqa: BLE001 — 하루치 실패로 전체를 버리지 않고 표에 적는다
                if attempt:
                    failed[0] += 1
        return x, None
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for (tp, day), rows in ex.map(one, todo):
            for t in feeds[tp]:
                if rows:
                    t.feed(tp, rows, day)

    nm = {"camp": {}, "group": {}, "ad": {}, "kw": {}, "media": {}}
    need_names = any(d in t.dims for t in tables for d in ("camp", "group", "ad", "kw"))
    if need_names:
        ad_groups = set().union(*[t.ids("group") for t in tables if "ad" in t.dims] or [set()])
        nm["camp"], nm["group"], nm["ad"] = an.names(api, cid, ad_groups)
        kw_groups = set().union(*[t.ids("group") for t in tables if "kw" in t.dims] or [set()])
        if kw_groups:
            nm["kw"] = keyword_names(api, cid, kw_groups)
    media_ids = set().union(*[t.ids("media") for t in tables] or [set()])
    if media_ids:
        nm["media"] = an.media_names(api, media_ids)

    notes = []
    if failed[0]:
        notes.append(f"하루치 보고서 {failed[0]}개를 받지 못해 그 날짜는 빠져 있습니다. 다시 요청해 보세요.")
    sheets = []
    for t in tables:
        n = list(notes)
        if cut and t.conv and t.conv.endswith("CONVERSION_DETAIL"):
            n.append("이 표의 전환·구매는 최근 45일치만 들어 있습니다(네이버가 그 전 자료를 주지 않음).")
        if t.kind in ("gender", "age"):
            n.append("성별·연령은 네이버가 알려 주는 범위만 집계됩니다.")
        sheets.append(t.sheet(nm, n))
    for k in job.get("kinds") or []:
        if k in MASTER:
            try:
                sheets.append(master_sheet(k, master(api, cid, MASTER[k][1])))
            except Exception as e:  # noqa: BLE001
                sheets.append({"name": MASTER[k][0], "head": ["안내"], "rows": [], "note": [f"목록을 받지 못했습니다: {str(e)[:80]}"]})
    return {"v": 1, "from": job["from"], "to": job["to"], "at": f"{datetime.now(KST):%Y-%m-%d %H:%M}", "sheets": sheets,
            "reports": len(todo), "failed": failed[0]}


def structure(api, job: dict) -> dict:
    """대량 등록 양식 만들기용: 캠페인·광고그룹 목록과 쇼핑 광고그룹의 소재 번호. 조회만 한다."""
    cid = str(job["cid"])
    camps, groups, ads, failed = {}, [], {}, 0
    for c in api.get("/ncc/campaigns", customer_id=cid) or []:
        tp = c.get("campaignTp") or ""
        if tp not in ("WEB_SITE", "SHOPPING"):
            continue
        camps[c["nccCampaignId"]] = [c.get("name") or "", tp]
        for g in api.get("/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}, customer_id=cid) or []:
            groups.append([g["nccAdgroupId"], g.get("name") or "", c["nccCampaignId"], g.get("adgroupType") or "", 1 if g.get("userLock") else 0])

    def one(gid):
        try:
            return gid, [a["nccAdId"] for a in api.get("/ncc/ads", {"nccAdgroupId": gid}, customer_id=cid) or []]
        except RuntimeError:
            return gid, None
    shop = [g[0] for g in groups if camps[g[2]][1] == "SHOPPING"]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for gid, ids in ex.map(one, shop):
            if ids is None:
                failed += 1
            else:
                ads[gid] = ids
    return {"v": 1, "at": f"{datetime.now(KST):%Y-%m-%d %H:%M}", "struct": {"camps": camps, "groups": groups, "ads": ads},
            "sheets": [], "rows": len(groups), "failed": failed}


def get_jobs() -> list:
    url, token = an.board()
    q = urllib.parse.urlencode({"api": "rptJobs", "token": token})
    with urllib.request.urlopen(f"{url}?{q}", timeout=120) as r:
        text = r.read().decode("utf-8")
    try:
        info = json.loads(text)
    except ValueError:
        raise SystemExit("원보드 응답을 읽지 못했습니다. 외부 연결용 배포가 최신 버전인지 확인하세요.") from None
    if not info.get("ok"):
        raise SystemExit(f"원보드가 거절했습니다: {info.get('error')}")
    return info.get("jobs") or []


def send(payload: dict):
    url, token = an.board()
    body = json.dumps({"token": token, "report": payload}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json; charset=UTF-8"})
    with urllib.request.urlopen(req, timeout=300) as r:
        res = json.loads(r.read().decode("utf-8"))
    if not res.get("ok"):
        raise RuntimeError(f"원보드 기록 실패: {res.get('error')}")


def deliver(jid: str, result: dict):
    text = json.dumps(result, ensure_ascii=False, separators=(",", ":"))
    parts = [text[i:i + PART] for i in range(0, len(text), PART)] or [""]
    for n, p in enumerate(parts):
        send({"id": jid, "n": n, "text": p})
    send({"id": jid, "done": True, "parts": len(parts), "rows": result.get("rows", sum(len(s["rows"]) for s in result["sheets"])),
          "sheets": len(result["sheets"]), "failed": result.get("failed", 0)})


def main():
    from naver_api import NaverAdsAPI
    api, today = None, datetime.now(KST).date()
    for round_ in range(5):          # 만드는 동안 새로 들어온 요청도 이어서 처리
        jobs = get_jobs()
        if not jobs:
            if not round_:
                print("기다리는 보고서 요청이 없습니다")
            return
        api = api or NaverAdsAPI()
        for job in jobs:
            t0 = time.time()
            try:
                if job.get("type") == "struct":
                    result = structure(api, job)
                    deliver(job["id"], result)
                    print(f"광고그룹 목록 요청 1건 완료: 광고그룹 {result['rows']}개(소재 조회 실패 {result['failed']}), {time.time() - t0:.0f}초")
                    continue
                result = build(api, job, today)
                deliver(job["id"], result)
                print(f"보고서 요청 1건 완료: 표 {len(result['sheets'])}개, 하루치 보고서 {result['reports']}개(실패 {result['failed']}), {time.time() - t0:.0f}초")
            except Exception as e:  # noqa: BLE001 — 한 요청이 실패해도 다음 요청은 만든다
                print(f"보고서 요청 1건 실패: {type(e).__name__}")
                try:
                    send({"id": job["id"], "fail": str(e)[:150]})
                except Exception:  # noqa: BLE001
                    pass


if __name__ == "__main__":
    main()
