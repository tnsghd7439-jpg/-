"""원보드 '계정 분석' — 담당 네이버 검색광고 계정을 구매완료 기준으로 어디를 조치할지 판정해 원보드로 보낸다.

GitHub Actions(board-sa 의 analyze 작업)에서 매일 아침 수집 뒤에 돈다. 조회만 하고 광고 설정은 바꾸지 않는다.

하는 일
  1. 원보드에 대상 계정·목표 수익률·판정 숫자를 물어본다(?api=saAnalyze).
  2. 계정마다 하루치 대용량 보고서 4종(AD_DETAIL, AD_CONVERSION_DETAIL, CRITERION, CRITERION_CONVERSION)을 받아
     그날의 차원별 합계(작은 파일)로 줄여 data/days/{고객ID}/{날짜}.json 에 쌓는다. 원본은 두지 않는다.
     - 어제부터 거꾸로 30일. 가까운 날짜부터 모든 계정을 먼저 채운다(시간이 모자라면 다음 날 이어서).
     - 전환은 늦게 잡히므로 최근 3일은 매일 다시 받는다.
  3. 기간(전일·7·14·30일) × 차원(캠페인·광고그룹·소재·매체·성별·연령대·시간·요일)으로 합쳐 판정을 붙인다.
  4. 계정별 결과와 목록을 원보드로 보낸다(doPost analysis).

환경변수: NAVER_API_KEY, NAVER_SECRET_KEY, NAVER_CUSTOMER_ID, BOARD_URL, BOARD_TOKEN
          ANALYZE_MINUTES(보고서 받는 데 쓸 시간, 기본 110), ANALYZE_DAYS(기본 30)
공개 저장소의 실행 기록은 누구나 볼 수 있으므로 광고주 이름·금액은 출력하지 않고 건수만 출력한다.
"""
import concurrent.futures
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent.parent / "naver_dash"))
KST = timezone(timedelta(hours=9))
DATA = ROOT / "data"
TYPES = ["AD_DETAIL", "AD_CONVERSION_DETAIL", "CRITERION", "CRITERION_CONVERSION"]
PERIODS = [1, 7, 14, 30]
REFRESH_DAYS = 3            # 전환이 늦게 잡혀서 최근 며칠은 매일 다시 받는다
CONV_LIMIT_DAYS = 44        # 시간대·매체가 나뉜 전환 상세는 최근 약 45일치만 받을 수 있다
CAMP_TP = {"WEB_SITE": "파워링크", "SHOPPING": "쇼핑검색", "BRAND_SEARCH": "브랜드검색",
           "POWER_CONTENTS": "파워컨텐츠", "PLACE": "플레이스"}
DOW = ["월", "화", "수", "목", "금", "토", "일"]
GENDER = {"GNF": "여성", "GNM": "남성", "GNU": "알 수 없음"}
# 판정 표시(화면과 같은 번호): 0 정상, 1 판단 보류, 2 효율 낮음, 3 줄이기·끄기 검토, 4 키우기
OK, HOLD, LOW, CUT, GROW = 0, 1, 2, 3, 4
TOP = {"camp": 80, "group": 80, "ad": 80, "media": 40}


def fnum(x) -> float:
    try:
        return float(x or 0)
    except ValueError:
        return 0.0


# ---------------------------------------------------------------- 하루치 보고서 → 그날의 차원별 합계

def add(d: dict, key, i, n):
    """값 7칸: 노출, 클릭, 비용, 구매(전환 방식 1), 매출(1), 구매(2), 매출(2)."""
    v = d.get(key)
    if v is None:
        v = d[key] = [0.0] * 7
    v[i] += n


def day_summary(rows: dict) -> dict:
    """보고서 4종의 줄(열 순서는 실제 파일과 deck_export 로 확인한 것) → 그날 합계.
    구매완료 = 전환 유형이 purchase 인 줄만. 전환 방식 1·2 는 따로 모아 두고 합칠지는 나중에 정한다."""
    c, g, a, m, h, gd, ag = {}, {}, {}, {}, {}, {}, {}
    a2g, g2c, tot = {}, {}, [0.0] * 7
    for x in rows.get("AD_DETAIL") or []:
        if len(x) < 14:
            continue
        camp, grp, ad, hour, media = x[2], x[3], x[5], x[7].zfill(2), x[9]
        a2g[ad], g2c[grp] = grp, camp
        for i, n in ((0, fnum(x[11])), (1, fnum(x[12])), (2, fnum(x[13]))):
            if not n:
                continue
            add(c, camp, i, n), add(g, grp, i, n), add(a, ad, i, n), add(m, media, i, n), add(h, hour, i, n)
            tot[i] += n
    for x in rows.get("AD_CONVERSION_DETAIL") or []:
        if len(x) < 15 or x[12] != "purchase":
            continue
        camp, grp, ad, hour, media = x[2], x[3], x[5], x[7].zfill(2), x[9]
        a2g.setdefault(ad, grp), g2c.setdefault(grp, camp)
        k = 3 if str(x[11]) == "1" else 5
        for i, n in ((k, fnum(x[13])), (k + 1, fnum(x[14]))):
            if not n:
                continue
            add(c, camp, i, n), add(g, grp, i, n), add(a, ad, i, n), add(m, media, i, n), add(h, hour, i, n)
            tot[i] += n

    def seg(code):
        if code in GENDER:
            return gd, code
        if code.startswith("AG") and len(code) == 6 and code[2:].isdigit():
            return ag, code[2:]
        return None, None   # 요일·시간(SD…)·그 밖의 타기팅은 성별·연령 집계에서 뺀다
    for x in rows.get("CRITERION") or []:
        if len(x) < 7:
            continue
        d, key = seg((x[2].split("~") + [""])[1])
        if d is not None:
            for i, n in ((0, fnum(x[4])), (1, fnum(x[5])), (2, fnum(x[6]))):
                if n:
                    add(d, key, i, n)
    for x in rows.get("CRITERION_CONVERSION") or []:
        if len(x) < 8 or x[5] != "purchase":
            continue
        d, key = seg((x[2].split("~") + [""])[1])
        if d is not None:
            k = 3 if str(x[4]) == "1" else 5
            for i, n in ((k, fnum(x[6])), (k + 1, fnum(x[7]))):
                if n:
                    add(d, key, i, n)
    return {"t": tot, "c": c, "g": g, "a": a, "m": m, "h": h, "gd": gd, "ag": ag, "a2g": a2g, "g2c": g2c}


def day_file(cid, day: date) -> Path:
    return DATA / "days" / str(cid) / f"{day:%Y%m%d}.json"


# ---------------------------------------------------------------- 네이버에서 받기

def signed(api, method, uri, cid, body=None):
    data = json.dumps(body).encode() if body is not None else None
    for attempt in range(5):
        req = urllib.request.Request("https://api.searchad.naver.com" + uri, data=data, method=method,
                                     headers=api._headers(method, uri, cid))
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read() or "null")
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 4:
                time.sleep(2 ** attempt)
                continue
            raise RuntimeError(f"{uri.split('/')[1]} HTTP {e.code}: {e.read()[:120].decode(errors='replace')}") from None
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            if attempt < 3:
                time.sleep(2 ** attempt)
                continue
            raise RuntimeError(f"{uri.split('/')[1]} 연결 실패") from None


def report(api, cid, tp, day: date) -> list:
    """하루치 보고서 한 종류. 실적 없는 날은 빈 목록. 다 받은 보고서 작업은 지운다(광고 설정이 아니라 보고서 작업)."""
    try:
        job = api.create_report(tp, f"{day:%Y%m%d}", cid)
    except RuntimeError as e:
        if '"code":10004' in str(e):   # 그날 그 보고서에 실적 없음
            return []
        raise
    jid, j = job["reportJobId"], {}
    for _ in range(90):
        j = api.get(f"/stat-reports/{jid}", customer_id=cid) or {}
        if j.get("status") in ("BUILT", "NONE", "ERROR", "AGGREGATING_FAIL"):
            break
        time.sleep(2)
    try:
        if j.get("status") == "NONE":
            return []
        if j.get("status") != "BUILT" or not j.get("downloadUrl"):
            raise RuntimeError(f"{tp} 보고서 상태 {j.get('status')}")
        text = api.download(j["downloadUrl"], cid)
    finally:
        try:
            signed(api, "DELETE", f"/stat-reports/{jid}", cid)
        except Exception:  # noqa: BLE001 — 못 지워도 수집에는 지장 없음
            pass
    return [line.split("\t") for line in text.splitlines() if line.strip()]


def fetch_day(api, cid, day: date, today: date):
    rows = {}
    for tp in TYPES:
        if tp == "AD_CONVERSION_DETAIL" and (today - day).days > CONV_LIMIT_DAYS:
            rows[tp] = []
            continue
        rows[tp] = report(api, cid, tp, day)
    f = day_file(cid, day)
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(day_summary(rows), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def collect_days(api, cids, today: date, days: int, minutes: float, workers: int = 4):
    """가까운 날짜부터 모든 계정을 채운다. 시간이 다 되면 멈추고 나머지는 다음 실행에서 이어 받는다."""
    deadline = time.time() + minutes * 60
    jobs = []
    for n in range(1, days + 1):
        day = today - timedelta(days=n)
        for cid in cids:
            f = day_file(cid, day)
            # 최근 며칠은 오늘 아직 안 받았으면 다시 받는다(전환이 늦게 잡힘)
            stale = n <= REFRESH_DAYS and f.exists() and datetime.fromtimestamp(f.stat().st_mtime, KST).date() < today
            if not f.exists() or stale:
                jobs.append((cid, day))
    done, failed, skipped = [0], [0], [0]

    def one(job):
        if time.time() > deadline:
            skipped[0] += 1
            return
        for attempt in range(2):
            try:
                fetch_day(api, job[0], job[1], today)
                done[0] += 1
                return
            except Exception:  # noqa: BLE001 — 한 날짜 실패로 전체를 멈추지 않는다(다음 실행 때 다시 받음)
                if attempt:
                    failed[0] += 1
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        list(ex.map(one, jobs))
    print(f"보고서 받기: 대상 {len(jobs)}일분, 받음 {done[0]}, 실패 {failed[0]}, 시간 부족으로 다음에 {skipped[0]}")
    # 오래된 날짜 파일 정리
    keep = f"{today - timedelta(days=days + 5):%Y%m%d}"
    for f in (DATA / "days").glob("*/*.json"):
        if f.stem < keep:
            f.unlink()


def names(api, cid, groups_wanted):
    """캠페인·광고그룹·소재 이름. 소재는 광고비가 있는 광고그룹만 조회한다."""
    camps, groups, ads = {}, {}, {}
    for c in api.get("/ncc/campaigns", customer_id=cid) or []:
        camps[c["nccCampaignId"]] = [c.get("name") or "", CAMP_TP.get(c.get("campaignTp"), c.get("campaignTp") or "")]
        for g in api.get("/ncc/adgroups", {"nccCampaignId": c["nccCampaignId"]}, customer_id=cid) or []:
            groups[g["nccAdgroupId"]] = g.get("name") or ""
    for gid in groups_wanted:
        if gid not in groups:
            continue
        try:
            for a in api.get("/ncc/ads", {"nccAdgroupId": gid}, customer_id=cid) or []:
                rd, body = a.get("referenceData") or {}, a.get("ad") or {}
                if isinstance(body, str):
                    try:
                        body = json.loads(body)
                    except ValueError:
                        body = {}
                ads[a["nccAdId"]] = str(rd.get("productName") or rd.get("productTitle") or body.get("headline")
                                        or body.get("description") or "")[:60]
        except RuntimeError:
            continue
    return camps, groups, ads


def media_names(api, wanted: set) -> dict:
    """매체 번호 → 이름. 공통표(약 118MB)는 일주일에 한 번만 받아 필요한 번호만 남겨 둔다."""
    f = DATA / "media.json"
    saved = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"at": "", "names": {}}
    today = f"{datetime.now(KST):%Y-%m-%d}"
    missing = [m for m in wanted if m not in saved["names"]]
    fresh = saved["at"] and (date.fromisoformat(today) - date.fromisoformat(saved["at"])).days < 7
    if not missing or fresh:
        return saved["names"]
    try:
        job = signed(api, "POST", "/master-reports", api.manager_id, {"item": "Media"})
        j = {}
        for _ in range(120):
            j = signed(api, "GET", f"/master-reports/{job['id']}", api.manager_id) or {}
            if j.get("status") in ("BUILT", "NONE", "ERROR"):
                break
            time.sleep(3)
        if j.get("status") == "BUILT" and j.get("downloadUrl"):
            text = api.download(j["downloadUrl"], api.manager_id)
            want = set(wanted) | set(saved["names"])
            for line in text.splitlines():
                x = line.split("\t")
                if len(x) > 2 and x[1] in want:
                    saved["names"][x[1]] = x[2][:40]
            print(f"매체 이름표 받음: 이름 붙인 매체 {len(saved['names'])}개")
    except Exception as e:  # noqa: BLE001 — 이름표를 못 받아도 번호로 보여 주면 된다
        print(f"매체 이름표를 받지 못함(번호로 표시): {str(e)[:60]}")
    saved["at"] = today    # 실패해도 하루에 여러 번 시도하지 않게
    DATA.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(saved, ensure_ascii=False), encoding="utf-8")
    return saved["names"]


# ---------------------------------------------------------------- 합치기·판정

def load_days(cid, today: date, days: int) -> list:
    """가장 최근에 받은 날부터 거꾸로, 이어서 받아 둔 날짜만(중간에 빠진 날이 있으면 거기서 멈춤).
    어제 보고서는 네이버가 아침에야 만들어 주므로, 어제·그제가 아직 없으면 그 앞 날부터 센다(최대 3일 전까지)."""
    out = []
    start = next((n for n in range(1, 4) if day_file(cid, today - timedelta(days=n)).exists()), None)
    if start is None:
        return out
    for n in range(start, days + 1):
        f = day_file(cid, today - timedelta(days=n))
        if not f.exists():
            break
        out.append((today - timedelta(days=n), json.loads(f.read_text(encoding="utf-8"))))
    return out


def merge(dst: dict, src: dict):
    for k, v in src.items():
        d = dst.get(k)
        if d is None:
            dst[k] = list(v)
        else:
            for i in range(7):
                d[i] += v[i]


def five(v):
    """7칸 → [노출, 클릭, 비용, 구매, 매출]. 전환 방식 1·2 를 더한다."""
    return [int(v[0]), int(v[1]), round(v[2]), round(v[3] + v[5], 1), round(v[4] + v[6])]


def judge(v, base, cpa, rule):
    """한 줄의 판정과 '낭비 금액'. v = [노출, 클릭, 비용, 구매, 매출], base = 기준 수익률(%), cpa = 계정의 구매 1건당 비용."""
    low, high, cut, min_buy = rule
    clk, cost, buy, rev = v[1], v[2], v[3], v[4]
    if cost <= 0:
        return OK, 0
    if buy <= 0:
        limit = cpa * cut if cpa else 50000    # 계정에 구매가 한 건도 없으면 5만원을 기준으로
        return (CUT, round(cost)) if cost >= limit else (HOLD, 0)
    if clk < 10 or not base:
        return HOLD, 0
    roas = rev / cost * 100
    if roas < base * low / 100:
        return LOW, max(0, round(cost - rev / base * 100))   # 기준 수익률이라면 썼어야 할 비용보다 더 쓴 금액
    if roas >= base * high / 100 and buy >= min_buy:
        return GROW, 0
    return OK, 0


def build_period(days: list, n: int, nm: dict, target, rule) -> dict:
    use = days[:n]
    agg = {k: {} for k in ("c", "g", "a", "m", "h", "gd", "ag")}
    dow = {}
    heat = [[[0, 0, 0] for _ in range(24)] for _ in range(7)]   # 요일 × 시간: [비용, 구매, 매출]
    tot, a2g, g2c = [0.0] * 7, {}, {}
    for day, s in use:
        for k in agg:
            merge(agg[k], s.get(k) or {})
        w = day.weekday()
        for hh, v in (s.get("h") or {}).items():
            merge(dow, {w: v})
            cell = heat[w][int(hh) % 24]
            cell[0] += v[2]
            cell[1] += v[3] + v[5]
            cell[2] += v[4] + v[6]
        for i in range(7):
            tot[i] += s["t"][i]
        a2g.update(s.get("a2g") or {})
        g2c.update(s.get("g2c") or {})
    t = five(tot)
    avg = round(t[4] / t[2] * 100) if t[2] else 0
    base = target or avg
    cpa = t[2] / t[3] if t[3] else 0
    camps, groups, ads, media = nm["camps"], nm["groups"], nm["ads"], nm["media"]

    def rows(d, label, top=None):
        out = []
        for key, v in d.items():
            f5 = five(v)
            if not (f5[2] or f5[3]):
                continue
            flag, waste = judge(f5, base, cpa, rule)
            out.append(label(key) + f5 + [flag, waste])
        out.sort(key=lambda r: -r[-5])   # 비용 큰 순
        return out[:top] if top else out

    def cname(c):
        return camps.get(c, ["", ""])[0] or "(삭제됐거나 이름을 못 읽은 캠페인)"

    def gname(g):
        return groups.get(g) or "(삭제됐거나 이름을 못 읽은 광고그룹)"

    out = {
        "n": len(use), "tot": t, "avg": avg, "base": base, "isTarget": bool(target),
        "split": [round(tot[3], 1), round(tot[4]), round(tot[5], 1), round(tot[6])],   # 전환 방식 1·2 (광고센터와 대조용)
        "camp": rows(agg["c"], lambda c: [c, cname(c), camps.get(c, ["", ""])[1]], TOP["camp"]),
        "group": rows(agg["g"], lambda g: [g, gname(g), cname(g2c.get(g, ""))], TOP["group"]),
        "ad": rows(agg["a"], lambda a: [a2g.get(a, ""), ads.get(a) or "소재 " + a[-6:], gname(a2g.get(a, ""))], TOP["ad"]),
        "media": rows(agg["m"], lambda m: ["", media.get(m) or "매체 " + m, ""], TOP["media"]),
        "gender": rows(agg["gd"], lambda k: ["", GENDER.get(k, k), ""]),
        "age": sorted(rows(agg["ag"], lambda k: ["", f"{int(k[:2])}~{int(k[2:])}세", ""]), key=lambda r: r[1].zfill(8)),
        "hour": sorted(rows(agg["h"], lambda k: ["", f"{int(k):02d}시", ""]), key=lambda r: r[1]),
        "dow": sorted(rows(dow, lambda k: [str(k), DOW[int(k)] + "요일", ""]), key=lambda r: r[0]),
        "heat": [[[round(c[0]), round(c[1], 1), round(c[2])] for c in row] for row in heat],
    }
    return out


def flags_of(p: dict) -> list:
    """[끄기 검토, 효율 낮음, 키우기] 건수와 낭비 금액 합(캠페인·광고그룹·소재·매체 기준)."""
    n, waste = [0, 0, 0], 0
    for dim in ("camp", "group", "ad", "media"):
        for r in p[dim]:
            if r[-2] == CUT:
                n[0] += 1
            elif r[-2] == LOW:
                n[1] += 1
            elif r[-2] == GROW:
                n[2] += 1
    # 낭비 금액은 겹치지 않게 광고그룹 기준으로만 더한다
    waste = sum(r[-1] for r in p["group"])
    return n + [waste]


def build_account(cid, days: list, nm: dict, target, rule, base_day: date) -> dict:
    return {"cid": str(cid), "base": f"{base_day:%Y-%m-%d}", "days": len(days), "target": target or 0, "rule": rule,
            "at": f"{datetime.now(KST):%Y-%m-%d %H:%M}",
            "periods": {str(n): build_period(days, n, nm, target, rule) for n in PERIODS}}


def top_ids(days: list, key: str, top: int) -> list:
    agg = {}
    for _, s in days:
        merge(agg, s.get(key) or {})
    return [k for k, _ in sorted(agg.items(), key=lambda kv: -kv[1][2])[:top]]


# ---------------------------------------------------------------- 원보드

def board():
    url, token = os.environ.get("BOARD_URL", ""), os.environ.get("BOARD_TOKEN", "")
    if not url.startswith("https://script.google.com/") or not token:
        raise SystemExit("BOARD_URL(https://script.google.com/... /exec)과 BOARD_TOKEN 환경변수를 넣어주세요.")
    return url, token


def pull():
    url, token = board()
    q = urllib.parse.urlencode({"api": "saAnalyze", "token": token})
    with urllib.request.urlopen(f"{url}?{q}", timeout=120) as r:
        text = r.read().decode("utf-8")
    try:
        info = json.loads(text)
    except ValueError:
        raise SystemExit("원보드 응답을 읽지 못했습니다. 외부 연결용 배포가 최신 버전인지 확인하세요.") from None
    if not info.get("ok"):
        raise SystemExit(f"원보드가 거절했습니다: {info.get('error')}")
    return info


def push(payload: dict):
    url, token = board()
    body = json.dumps({"token": token, "analysis": payload}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json; charset=UTF-8"})
    with urllib.request.urlopen(req, timeout=300) as r:
        res = json.loads(r.read().decode("utf-8"))
    if not res.get("ok"):
        raise SystemExit(f"원보드 기록 실패: {res.get('error')}")


def main():
    from naver_api import NaverAdsAPI
    info = pull()
    accounts = info.get("accounts") or []
    rule = [fnum(x) for x in (info.get("rule") or [])][:4]
    if len(rule) != 4 or not all(rule):
        rule = [70, 130, 1.5, 2]
    if not accounts:
        print("분석할 계정이 없습니다(최근 7일 광고비가 있는 대상 계정 0개)")
        return
    api = NaverAdsAPI()
    today = datetime.now(KST).date()
    span = int(os.environ.get("ANALYZE_DAYS", "30"))
    cids = [str(a["cid"]) for a in accounts]
    collect_days(api, cids, today, span, float(os.environ.get("ANALYZE_MINUTES", "110")))

    loaded = {cid: load_days(cid, today, span) for cid in cids}
    wanted = set()
    for d in loaded.values():
        wanted.update(top_ids(d, "m", TOP["media"]))
    media = media_names(api, wanted) if wanted else {}

    last = max((d[0][0] for d in loaded.values() if d), default=today - timedelta(days=1))
    head = {"base": f"{last:%Y-%m-%d}", "span": span, "rule": rule}

    def named(a):
        """이름 조회는 계정마다 요청이 많아 여러 계정을 동시에 한다."""
        cid = str(a["cid"])
        days = loaded[cid]
        if not days:
            return a, None
        try:
            return a, names(api, cid, top_ids(days, "g", 60))
        except Exception:  # noqa: BLE001 — 이름을 못 읽어도 번호로 보여 주면 된다
            return a, ({}, {}, {})

    index, batch, sent, empty = {}, {}, 0, 0

    def flush():
        """계정 묶음과 그때까지의 목록을 같이 보낸다(중간에 시간이 다 돼도 보낸 계정까지는 화면에 나온다)."""
        nonlocal batch, sent
        if not batch:
            return
        push({"accounts": batch})
        push({"index": dict(head, at=f"{datetime.now(KST):%Y-%m-%d %H:%M}", accounts=index)})
        sent += len(batch)
        batch = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for a, nm3 in ex.map(named, accounts):
            cid = str(a["cid"])
            if nm3 is None:
                empty += 1
                continue
            days = loaded[cid]
            nm = {"camps": nm3[0], "groups": nm3[1], "ads": nm3[2], "media": media}
            data = build_account(cid, days, nm, fnum(a.get("target")), rule, days[0][0])
            p7 = data["periods"]["7"]
            index[cid] = {"days": data["days"], "tot": p7["tot"], "base": p7["base"], "isTarget": p7["isTarget"], "flags": flags_of(p7)}
            batch[cid] = data
            if len(batch) >= 8:
                flush()
    flush()
    full = sum(1 for d in loaded.values() if len(d) >= span)
    print(f"원보드 기록 완료: 계정 {sent}개(아직 자료 없음 {empty}개), {span}일치 다 찬 계정 {full}개")


if __name__ == "__main__":
    main()
