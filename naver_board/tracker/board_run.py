"""원보드용 실행 — '네이버 SA 변경 효과 추적판'(이 폴더의 collector·analyze)을 GitHub Actions 에서 돌려 결과를 원보드로 보낸다.

원보드와 합친 방식
  - 대상 계정: 원보드 '광고 관리'에서 '변경이력 자동 읽기'를 체크한 계정만 (원보드에 물어봄)
  - 변경 기록: ① 이 프로그램이 매일 계정 구조를 찍어 전날과 비교해 찾은 변경(타겟팅·제외키워드 포함)
               ② 팀장 알리미가 광고센터 변경이력에서 읽어 원보드에 둔 변경(정확한 입찰가 전·후) → 엑셀 가져오기와 같은 자리(source=import)로 넣음.
               같은 분류가 겹치면 analyze 가 ②만 남긴다(원래 있던 규칙).
  - 판정: 이 프로그램의 Analyzer 그대로(전 7일 vs 후 7일, ±15%, 3일 미만 관찰중)
  - 결과: 판정 데이터 + 화면 틀(template.html) → 원보드(doPost tracker) → 광고 관리 탭에 표시, 주간·월간 보고문에 반영

환경변수: NAVER_API_KEY, NAVER_SECRET_KEY, NAVER_CUSTOMER_ID, BOARD_URL, BOARD_TOKEN
공개 저장소의 실행 기록은 누구나 볼 수 있으므로 광고주 이름·금액은 출력하지 않고 건수만 출력한다.
"""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

os.environ.setdefault("BACKFILL_DAYS", "28")   # 처음 실행 때 받아올 과거 성과 일수(전 7일·후 7일 비교에 충분)

import config  # noqa: E402
import db  # noqa: E402

KST = timezone(timedelta(hours=9))


def board():
    url, token = os.environ.get("BOARD_URL", ""), os.environ.get("BOARD_TOKEN", "")
    if not url.startswith("https://script.google.com/") or not token:
        raise SystemExit("BOARD_URL(https://script.google.com/... /exec)과 BOARD_TOKEN 환경변수를 넣어주세요.")
    return url, token


def pull():
    url, token = board()
    q = urllib.parse.urlencode({"api": "saTrack", "token": token})
    with urllib.request.urlopen(f"{url}?{q}", timeout=120) as r:
        text = r.read().decode("utf-8")
    try:
        info = json.loads(text)
    except ValueError:
        raise SystemExit("원보드 응답을 읽지 못했습니다. 외부 연결용 배포가 최신 버전인지 확인하세요.")
    if not info.get("ok"):
        raise SystemExit(f"원보드가 거절했습니다: {info.get('error')}")
    return info


def to_events(customer_id, rows):
    """알리미가 원보드에 둔 변경 줄(날짜·캠페인·광고그룹·대상·조정·전후 값) → change_events 줄."""
    out = []
    for r in rows or []:
        day = str(r.get("date") or "")[:10]
        if len(day) != 10:
            continue
        action, target, delta = str(r.get("action") or ""), str(r.get("target") or ""), r.get("delta")
        if action.startswith("입찰가"):
            cat = "입찰가"
        elif action.startswith("예산"):
            cat = "예산"
        elif action in ("ON", "OFF"):
            cat = "ON·OFF"
        else:
            cat = {"키워드": "키워드", "소재": "소재", "광고그룹": "구조", "캠페인": "구조"}.get(target, "기타")
        if target == "키워드" and action == "등록":
            ctype = "키워드 추가"   # analyze 가 이 이름으로 추가 키워드 성과를 따로 본다
        elif action in ("등록", "삭제"):
            ctype = f"{target} {action}"
        else:
            ctype = str(r.get("kind") or f"{target} 변경")
        if delta and len(delta) == 2 and None not in delta:
            detail = f"{'입찰가' if cat == '입찰가' else '하루예산'} {float(delta[0]):,.0f}원 → {float(delta[1]):,.0f}원"
        elif action in ("ON", "OFF"):
            detail = f"{target} {action}"
        else:
            detail = ctype
        tid = str(r.get("id") or "")
        out.append({
            "uid": db.event_uid("board", customer_id, day, r.get("campaign"), r.get("adgroup"), tid, action, json.dumps(delta)),
            "customer_id": customer_id, "ts": f"{day} 00:00", "date": day, "category": cat, "change_type": ctype,
            "actor": "", "campaign_id": "", "campaign_name": str(r.get("campaign") or ""),
            "adgroup_id": "", "adgroup_name": str(r.get("adgroup") or ""),
            "keyword_ids": tid if tid.startswith("nkw-") else "", "detail": detail, "source": "import",
        })
    return out


def post(data):
    url, token = board()
    template = (config.BASE_DIR / "template.html").read_text(encoding="utf-8")
    body = json.dumps({"token": token, "tracker": {"data": data, "template": template}}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json; charset=UTF-8"})
    with urllib.request.urlopen(req, timeout=300) as r:
        res = json.loads(r.read().decode("utf-8"))
    if not res.get("ok"):
        raise SystemExit(f"원보드 기록 실패: {res.get('error')}")


def main():
    import collector
    from analyze import Analyzer
    info = pull()
    accounts = [{"customer_id": str(a["cid"]), "login_id": "", "name": a.get("name") or str(a["cid"])} for a in info.get("accounts", [])]
    if not accounts:
        print("원보드에서 '변경이력 자동 읽기'를 체크한 계정이 없어 건너뜁니다.")
        return
    conn = db.connect()
    now = datetime.now(KST)
    today = now.date().isoformat()   # 실행 서버는 UTC 라서 한국 날짜를 직접 넘긴다
    for a in accounts:
        conn.execute("INSERT OR REPLACE INTO accounts VALUES (?,?,?,?)", (a["customer_id"], a["login_id"], a["name"], now.isoformat(timespec="minutes")))
    # 체크를 푼 계정은 화면에서 빠지게 목록에서만 지운다(쌓인 성과·변경 기록은 남겨 두어 다시 체크하면 이어진다)
    keep = {a["customer_id"] for a in accounts}
    for (cid,) in conn.execute("SELECT customer_id FROM accounts").fetchall():
        if cid not in keep:
            conn.execute("DELETE FROM accounts WHERE customer_id=?", (cid,))
    conn.commit()
    ok = fail = idle = 0
    for a in accounts:   # 계정 수가 적으므로 차례로(로그에는 건수만)
        msgs = collector.run_account(conn, a, today)
        last = msgs[-1] if msgs else ""
        ok += last.startswith("✔"); fail += last.startswith("✖"); idle += last.startswith("·")
    n_board = 0
    for cid, rows in (info.get("events") or {}).items():
        if cid in keep:
            n_board += db.insert_events(conn, to_events(cid, rows))
    row = conn.execute("SELECT MAX(date) FROM stat_days").fetchone()
    base = row[0] or (now.date() - timedelta(days=1)).isoformat()
    data = Analyzer(conn, base).run()
    data["generated_at"] = now.strftime("%Y-%m-%d %H:%M")
    data["owner"] = ""
    post(data)
    verdicts = {}
    for a in data["actions"]:
        verdicts[a["verdict"]] = verdicts.get(a["verdict"], 0) + 1
    print(f"변경 효과 추적: 계정 {len(accounts)}개(수집 {ok} · 실패 {fail} · 광고비 없음 {idle}), 알리미 변경 새로 {n_board}건, "
          f"판정 {len(data['actions'])}건 " + json.dumps(verdicts, ensure_ascii=False) + f", 기준일 {base}")
    if fail and not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
