"""보고서 받기(naver_board/report) 점검 — 네이버·원보드 접속 없이.
  ① 가짜 하루치 보고서 → 항목별 합계(전환 전체와 구매완료 따로, 이름 붙이기, 요일·시간 순서)
  ② 45일 넘은 날의 전환 상세는 받지 않고 표에 적는지  ③ 광고 정보 목록의 칸 제목  ④ 조각으로 잘라 보내기
  ⑤ 화면 점검(set_test.js)이 쓸 가짜 결과를 naver_board/dev/out/report.json 에 만든다
사용: python3 naver_board/dev/report_test.py
"""
import json
import sys
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "report"))
import run  # noqa: E402

bad = 0
def ok(name, cond, more=""):
    global bad
    bad += not cond
    print(("통과 " if cond else "실패 ") + name + (f" · {more}" if more else ""))

CID, today = "3000001", date(2026, 12, 15)
asked = []

def fake_report(api, cid, tp, day):
    asked.append((tp, day))
    s = f"{day:%Y%m%d}"
    if tp == "AD":
        return [[s, cid, "cmp-1", "grp-1", "nkw-1", "nad-1", "bsn", "27758", "P", "1000", "50", "20000", "2000", "0"],
                [s, cid, "cmp-1", "grp-1", "nkw-2", "nad-1", "bsn", "27758", "M", "500", "10", "5000", "1500", "0"],
                [s, cid, "cmp-2", "grp-2", "-", "nad-2", "bsn", "11068", "M", "300", "6", "3000", "600", "0"], ["짧은 줄"]]
    if tp == "AD_CONVERSION":
        return [[s, cid, "cmp-1", "grp-1", "nkw-1", "nad-1", "bsn", "27758", "P", "1", "purchase", "2", "100000"],
                [s, cid, "cmp-1", "grp-1", "nkw-1", "nad-1", "bsn", "27758", "P", "2", "purchase", "1", "40000"],
                [s, cid, "cmp-1", "grp-1", "nkw-1", "nad-1", "bsn", "27758", "P", "1", "add_to_cart", "5", "0"]]
    if tp == "AD_DETAIL":
        return [[s, cid, "cmp-1", "grp-1", "nkw-1", "nad-1", "bsn", "9", "R", "27758", "P", "700", "30", "12000", "1400", "0"],
                [s, cid, "cmp-1", "grp-1", "nkw-1", "nad-1", "bsn", "21", "R", "27758", "P", "300", "20", "8000", "600", "0"]]
    if tp == "AD_CONVERSION_DETAIL":
        return [[s, cid, "cmp-1", "grp-1", "nkw-1", "nad-1", "bsn", "9", "R", "27758", "P", "1", "purchase", "1", "50000"]]
    if tp == "EXPKEYWORD":
        return [[s, cid, "cmp-1", "grp-1", "빨간 운동화", "27758", "P", "1", "100", "5", "2000", "0"]]
    if tp == "SHOPPINGKEYWORD_DETAIL":
        return [[s, cid, "cmp-2", "grp-2", "운동화 추천", "nad-2", "bsn", "10", "R", "11068", "M", "200", "4", "1500", "400", "0"]]
    if tp == "SHOPPINGKEYWORD_CONVERSION_DETAIL":
        return [[s, cid, "cmp-2", "grp-2", "운동화 추천", "nad-2", "bsn", "10", "R", "11068", "M", "1", "purchase", "1", "30000"]]
    if tp == "CRITERION":
        return [[s, cid, "grp-1~GNF", "P", "600", "30", "12000"], [s, cid, "grp-1~AG3539", "P", "500", "25", "10000"], [s, cid, "grp-1~SD0110", "P", "9", "9", "9"]]
    if tp == "CRITERION_CONVERSION":
        return [[s, cid, "grp-1~GNF", "P", "1", "purchase", "2", "100000"]]
    return []

run.an.report = fake_report
run.an.names = lambda api, cid, groups: ({"cmp-1": ["파워링크 기본", "파워링크"], "cmp-2": ["쇼핑 전체", "쇼핑검색"]}, {"grp-1": "기본 그룹", "grp-2": "쇼핑 그룹"},
                                          {"nad-1": "가을 신상 소재", "nad-2": "러닝화 상품"})
run.keyword_names = lambda api, cid, groups: {"nkw-1": "운동화", "nkw-2": "러닝화"}
run.an.media_names = lambda api, wanted: {"27758": "네이버 통합검색", "11068": "네이버 쇼핑"}
run.master = lambda api, cid, item: [[cid, "cmp-1", "파워링크 기본", "1", "1", "0", "", "", "t", "", "0", "", "새 칸"]] if item == "Campaign" else []

job = {"id": "j1", "cid": CID, "from": f"{today - timedelta(days=7):%Y-%m-%d}", "to": f"{today - timedelta(days=1):%Y-%m-%d}",
       "kinds": list(run.KINDS) + ["m_camp", "m_kw"]}
r = run.build(None, job, today)
sh = {s["name"]: s for s in r["sheets"]}
ok("표 = 고른 항목 수", len(r["sheets"]) == len(run.KINDS) + 2, str(len(r["sheets"])))
ok("하루치 보고서 = 7일 × 9종", r["reports"] == 63 and r["failed"] == 0, str(r["reports"]))
c = sh["캠페인"]
ok("캠페인: 유형·이름, 광고비 큰 순", c["rows"][0][:2] == ["파워링크", "파워링크 기본"] and c["rows"][1][:2] == ["쇼핑검색", "쇼핑 전체"])
row = dict(zip(c["head"], c["rows"][0]))
ok("노출·클릭·광고비 7일 합", (row["노출수"], row["클릭수"], row["광고비"]) == (10500, 420, 175000), str(row))
ok("전환 전체와 구매완료 따로", (row["전환수"], row["구매완료수"], row["구매완료 매출"]) == (56, 21, 980000), str(row))
ok("클릭률·평균 클릭비용·순위·수익률", (row["클릭률(%)"], row["평균 클릭비용"], row["평균 노출순위"], row["구매 광고수익률(%)"]) == (4.0, 417, 2.3, 560), str(row))
k = sh["키워드"]
ok("키워드 이름, 쇼핑(키워드 없음)은 빈칸", [x[3] for x in k["rows"]] == ["운동화", "러닝화", ""], str([x[3] for x in k["rows"]]))
ok("소재·매체·기기 이름", sh["소재"]["rows"][0][3] == "가을 신상 소재" and sh["매체"]["rows"][0][0] == "네이버 통합검색" and {x[0] for x in sh["PC·모바일"]["rows"]} == {"PC", "모바일"})
ok("요일 7줄, 일자 순서", len(sh["요일"]["rows"]) == 7 and [x[0] for x in sh["일자"]["rows"]] == sorted(x[0] for x in sh["일자"]["rows"]) and len(sh["일자"]["rows"]) == 7)
ok("시간대 순서·구매", [x[0] for x in sh["시간대"]["rows"]] == ["09시", "21시"] and dict(zip(sh["시간대"]["head"], sh["시간대"]["rows"][0]))["구매완료수"] == 7)
ok("성별·연령(요일 타기팅 줄 제외)", [x[0] for x in sh["성별"]["rows"]] == ["여성"] and [x[0] for x in sh["연령대"]["rows"]] == ["35~39세"] and "평균 노출순위" not in sh["성별"]["head"])
t = sh["파워링크 검색어"]
ok("파워링크 검색어: 검색 유형, 전환 칸 없음", t["rows"][0][3:5] == ["빨간 운동화", "확장"] and "전환수" not in t["head"], str(t["head"]))
ok("쇼핑 검색어: 구매 포함", dict(zip(sh["쇼핑 검색어"]["head"], sh["쇼핑 검색어"]["rows"][0]))["구매완료 매출"] == 210000)
m = sh["캠페인 목록"]
ok("광고 정보: 칸 제목, 문서에 없는 칸도 유지", m["head"][2] == "캠페인 이름" and m["head"][-1] == "칸 13" and len(m["rows"][0]) == 13, str(m["head"][-2:]))
ok("빈 목록도 표는 만든다", sh["키워드 목록"]["rows"] == [])

asked.clear()
old = {"id": "j2", "cid": CID, "from": f"{today - timedelta(days=60):%Y-%m-%d}", "to": f"{today - timedelta(days=1):%Y-%m-%d}", "kinds": ["hour", "camp"], "byDay": True}
r2 = run.build(None, old, today)
n_cd = sum(1 for tp, _ in asked if tp == "AD_CONVERSION_DETAIL")
ok("45일 넘은 날의 전환 상세는 받지 않음", n_cd == run.CONV_DETAIL_DAYS and sum(1 for tp, _ in asked if tp == "AD_DETAIL") == 60, str(n_cd))
h2 = next(s for s in r2["sheets"] if s["name"] == "시간대")
ok("표에 45일 안내", any("45일" in n for n in h2["note"]) and not any("45일" in n for n in r2["sheets"][1]["note"]))
ok("날짜별로 나누기: 첫 칸 일자", h2["head"][0] == "일자" and len(h2["rows"]) == 120 and r2["sheets"][1]["head"][:3] == ["일자", "캠페인 유형", "캠페인"])

sent = []
run.send = lambda p: sent.append(p)
run.PART = 500
run.deliver("j1", r)
text = "".join(p["text"] for p in sent[:-1])
ok("조각으로 잘라 보내고 합치면 원래대로", json.loads(text) == json.loads(json.dumps(r)) and sent[-1]["done"] and sent[-1]["parts"] == len(sent) - 1 and len(sent) > 3, str(len(sent)))

class FakeApi:
    def get(self, uri, params=None, customer_id=None):
        if uri == "/ncc/campaigns":
            return [{"nccCampaignId": "cmp-a001-01-000000000000001", "name": "파워링크 기본", "campaignTp": "WEB_SITE"},
                    {"nccCampaignId": "cmp-a001-02-000000000000002", "name": "쇼핑 전체", "campaignTp": "SHOPPING"},
                    {"nccCampaignId": "cmp-a001-04-000000000000003", "name": "브랜드검색", "campaignTp": "BRAND_SEARCH"}]
        if uri == "/ncc/adgroups":
            c = params["nccCampaignId"]
            n = c[-1]
            return [{"nccAdgroupId": f"grp-a001-0{n}-00000000000001{i}", "name": f"그룹 {n}-{i}", "adgroupType": "SHOPPING" if n == "2" else "WEB_SITE"} for i in (1, 2)]
        if uri == "/ncc/ads":
            return [{"nccAdId": f"nad-a001-02-0000000000{params['nccAdgroupId'][-2:]}{i}"} for i in range(3)]
        return []
st = run.structure(FakeApi(), {"cid": CID})
ok("광고그룹 목록: 파워링크·쇼핑만, 쇼핑 그룹의 소재 번호", len(st["struct"]["groups"]) == 4 and len(st["struct"]["ads"]) == 2 and all(len(v) == 3 for v in st["struct"]["ads"].values())
   and st["rows"] == 4, str(len(st["struct"]["groups"])))

out = HERE / "out"
out.mkdir(exist_ok=True)
(out / "report.json").write_text(json.dumps(r, ensure_ascii=False), encoding="utf-8")
(out / "struct.json").write_text(json.dumps(st, ensure_ascii=False), encoding="utf-8")
print("모두 통과" if not bad else f"실패 {bad}건")
sys.exit(1 if bad else 0)
