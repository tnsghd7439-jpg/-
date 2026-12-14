"""계정 분석(naver_board/analyze) 점검 — 네이버·원보드 접속 없이.
  ① 가짜 보고서 줄 → 그날 합계(구매완료만, 전환 방식 1·2 따로)  ② 기간 합치기·판정(끄기 검토·효율 낮음·키우기·판단 보류)
  ③ 원보드 화면 점검(an_test.js)이 쓸 가짜 결과를 naver_board/dev/out/analyze.json 에 만든다(계정 번호 3000001)
사용: python3 naver_board/dev/analyze_test.py
"""
import json
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "analyze"))
import run  # noqa: E402

bad = 0
def ok(name, cond, more=""):
    global bad
    bad += not cond
    print(("통과 " if cond else "실패 ") + name + (f" · {more}" if more else ""))

run.DATA = Path(tempfile.mkdtemp())
CID = "3000001"
today = date(2026, 12, 10)

def detail(day, camp, grp, ad, hour, media, imp, clk, cost):
    return [day, CID, camp, grp, "kw", ad, "bsn", str(hour), "R", media, "P", str(imp), str(clk), str(cost), "10"]
def conv(day, camp, grp, ad, hour, media, way, tp, cnt, rev):
    return [day, CID, camp, grp, "kw", ad, "bsn", str(hour), "R", media, "P", str(way), tp, str(cnt), str(rev)]

def fake_day(d: date, with_seg=True):
    s = f"{d:%Y%m%d}"
    rows = {"AD_DETAIL": [
        detail(s, "cmp-1", "grp-good", "nad-1", 10, "27758", 1000, 50, 20000),   # 잘 팔림
        detail(s, "cmp-1", "grp-low", "nad-2", 14, "27758", 800, 40, 20000),     # 효율 낮음
        detail(s, "cmp-2", "grp-zero", "nad-3", 2, "11068", 900, 30, 15000),     # 구매 0건
        detail(s, "cmp-2", "grp-tiny", "nad-4", 3, "11068", 20, 1, 300),         # 클릭이 적어 보류
        ["짧은 줄"]],
        "AD_CONVERSION_DETAIL": [
        conv(s, "cmp-1", "grp-good", "nad-1", 10, "27758", 1, "purchase", 2, 150000),
        conv(s, "cmp-1", "grp-good", "nad-1", 10, "27758", 2, "purchase", 1, 50000),
        conv(s, "cmp-1", "grp-good", "nad-1", 10, "27758", 1, "add_to_cart", 9, 999999),   # 구매완료가 아니면 빼야 함
        conv(s, "cmp-1", "grp-low", "nad-2", 14, "27758", 1, "purchase", 1, 30000),
        conv(s, "cmp-2", "grp-tiny", "nad-4", 3, "11068", 1, "purchase", 1, 5000)],
        "CRITERION": [[s, CID, "grp-good~GNF", "P", "600", "30", "12000"], [s, CID, "grp-good~GNM", "P", "400", "20", "8000"],
                      [s, CID, "grp-good~AG3539", "P", "500", "25", "10000"], [s, CID, "grp-good~SD0110", "P", "9", "9", "9"]],
        "CRITERION_CONVERSION": [[s, CID, "grp-good~GNF", "P", "1", "purchase", "2", "150000"], [s, CID, "grp-good~GNF", "P", "1", "sign_up", "5", "0"],
                                 [s, CID, "grp-good~AG3539", "P", "2", "purchase", "1", "50000"]]}
    if not with_seg:
        rows["CRITERION"], rows["CRITERION_CONVERSION"] = [], []
    return run.day_summary(rows)

one = fake_day(today)
ok("하루 합계: 노출·클릭·비용", one["t"][:3] == [2720.0, 121.0, 55300.0], str(one["t"][:3]))
ok("구매완료만, 전환 방식 1·2 따로", one["t"][3:] == [4.0, 185000.0, 1.0, 50000.0], str(one["t"][3:]))
ok("성별·연령만 집계(요일·시간 타기팅 제외)", sorted(one["gd"]) == ["GNF", "GNM"] and list(one["ag"]) == ["3539"])

for n in range(1, 11):          # 어제부터 10일치, 그 앞 하루는 비우고(끊김) 12일 전 하루가 더 있어도 10일로 세야 함
    f = run.day_file(CID, today - timedelta(days=n)); f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(fake_day(today - timedelta(days=n))), encoding="utf-8")
f = run.day_file(CID, today - timedelta(days=12)); f.write_text(json.dumps(one), encoding="utf-8")
days = run.load_days(CID, today, 30)
ok("이어진 날짜만 읽음(10일)", len(days) == 10, str(len(days)))
late = run.load_days(CID, today + timedelta(days=2), 30)   # 어제·그제 보고서가 아직 없을 때: 가장 최근에 받은 날부터 센다
ok("어제 것이 아직 없으면 받은 날부터 이어서", len(late) == 10 and late[0][0] == today - timedelta(days=1) and run.load_days(CID, today + timedelta(days=5), 30) == [], str(len(late)))

nm = {"camps": {"cmp-1": ["쇼핑검색_주력상품", "쇼핑검색"], "cmp-2": ["파워링크_일반키워드", "파워링크"]},
      "groups": {"grp-good": "주력 상품", "grp-low": "시즌 상품(이름이 아주 긴 광고그룹 예시입니다 2026 겨울)", "grp-zero": "일반 키워드", "grp-tiny": "테스트"},
      "ads": {"nad-1": "캠핑의자 접이식", "nad-2": "겨울 침낭"}, "media": {"27758": "네이버 통합검색 - 모바일", "11068": "네이버 쇼핑 - PC"}}
acc = run.build_account(CID, days, nm, 300, [70, 130, 1.5, 2], today - timedelta(days=1))
p7, p1 = acc["periods"]["7"], acc["periods"]["1"]
ok("기간: 전일 1일·7일·14일은 모인 10일까지만", (p1["n"], p7["n"], acc["periods"]["14"]["n"], acc["periods"]["30"]["n"]) == (1, 7, 10, 10))
ok("7일 합계 [노출,클릭,비용,구매,매출]", p7["tot"] == [19040, 847, 387100, 35.0, 1645000], str(p7["tot"]))
ok("목표 수익률이 기준", p7["base"] == 300 and p7["isTarget"] and p7["avg"] == 425, f"{p7['base']} {p7['avg']}")
g = {r[0]: r for r in p7["group"]}
ok("판정: 키우기(기준의 130% 이상·구매 2건 이상)", g["grp-good"][8] == run.GROW, str(g["grp-good"]))
ok("판정: 효율 낮음 + 낭비 금액", g["grp-low"][8] == run.LOW and g["grp-low"][9] == 140000 - 70000, str(g["grp-low"]))
ok("판정: 구매 0건 끄기 검토(쓴 돈 전부가 낭비)", g["grp-zero"][8] == run.CUT and g["grp-zero"][9] == 105000, str(g["grp-zero"]))
ok("판정: 클릭 적으면 보류", g["grp-tiny"][8] == run.HOLD, str(g["grp-tiny"]))
ok("전일만 보면 구매 0건이어도 금액이 작아 보류", {r[0]: r for r in p1["group"]}["grp-zero"][8] == run.HOLD)
ok("줄 모양 10칸 + 이름", all(len(r) == 10 for k in ("camp", "group", "ad", "media", "gender", "age", "hour", "dow") for r in p7[k]) and g["grp-low"][2] == "쇼핑검색_주력상품")
ok("소재 줄의 id 는 광고그룹(바로가기용)", {r[1]: r[0] for r in p7["ad"]}["캠핑의자 접이식"] == "grp-good")
ok("이름 없는 소재는 번호로", any(r[1].startswith("소재 ") for r in p7["ad"]))
ok("연령대·시간·요일 이름", p7["age"][0][1] == "35~39세" and p7["hour"][0][1] == "02시" and len(p7["dow"]) == 7 and p7["dow"][0][1] == "월요일")
heat_cost = sum(c[0] for row in p7["heat"] for c in row)
ok("요일 × 시간 표 합 = 광고비", heat_cost == p7["tot"][2] and len(p7["heat"]) == 7 and len(p7["heat"][0]) == 24, str(heat_cost))
ok("대조용 값(방식 1·2)", p7["split"] == [28.0, 1295000, 7.0, 350000], str(p7["split"]))
fl = run.flags_of(p7)
ok("목록용 건수·낭비 합", fl[3] == 70000 + 105000 and fl[0] >= 1 and fl[1] >= 1 and fl[2] >= 1, str(fl))
none = run.build_account(CID, days, nm, 0, [70, 130, 1.5, 2], today - timedelta(days=1))["periods"]["7"]
ok("목표가 없으면 계정 평균이 기준", none["base"] == none["avg"] == 425 and not none["isTarget"])
ok("구매가 한 건도 없는 계정: 5만원 넘게 쓴 곳만 끄기 검토", run.judge([0, 50, 60000, 0, 0], 0, 0, [70, 130, 1.5, 2])[0] == run.CUT and run.judge([0, 50, 40000, 0, 0], 0, 0, [70, 130, 1.5, 2])[0] == run.HOLD)
size = len(json.dumps(acc, ensure_ascii=False))
ok("계정 하나 결과 크기(작게)", size < 400000, f"{size:,}자")

# 전체 흐름(네이버·원보드는 가짜): 계정 묶음마다 목록을 같이 보내는지, 자료 없는 계정은 빼는지
import types  # noqa: E402
sent = []
run.pull = lambda: {"accounts": [{"cid": CID, "target": 300}, {"cid": "3999999", "target": 0}], "rule": [70, 130, 1.5, 2]}
run.push = lambda payload: sent.append(payload)
run.collect_days = lambda *a, **k: None
run.names = lambda api, cid, g: (nm["camps"], nm["groups"], nm["ads"])
run.media_names = lambda api, wanted: nm["media"]
sys.modules["naver_api"] = types.SimpleNamespace(NaverAdsAPI=lambda: None)
class _D(run.datetime):
    @classmethod
    def now(cls, tz=None):
        return cls(2026, 12, 10, 7, 0, tzinfo=tz)
run.datetime = _D
run.main()
ok("전체 흐름: 계정 → 목록 순서로 보내고 자료 없는 계정은 뺌", len(sent) == 2 and list(sent[0]["accounts"]) == [CID] and list(sent[1]["index"]["accounts"]) == [CID]
   and sent[1]["index"]["base"] == "2026-12-09" and sent[1]["index"]["span"] == 30, str([list(x) for x in sent]))

out = HERE / "out"
out.mkdir(exist_ok=True)
index = {"base": acc["base"], "at": acc["at"], "span": 30, "rule": [70, 130, 1.5, 2],
         "accounts": {CID: {"days": acc["days"], "tot": p7["tot"], "base": p7["base"], "isTarget": True, "flags": fl}}}
(out / "analyze.json").write_text(json.dumps({"accounts": {CID: acc}, "index": index}, ensure_ascii=False), encoding="utf-8")
print("점검 통과" if not bad else f"점검 실패 {bad}건")
sys.exit(1 if bad else 0)
