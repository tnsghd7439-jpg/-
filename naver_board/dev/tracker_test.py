"""변경 효과 추적(naver_board/tracker) 점검 — 네이버·원보드 접속 없이.
  ① 예시 데이터로 판정까지 도는지  ② 알리미 변경 줄 → 변경 기록 변환(같은 줄 중복 제거, 이름으로 광고그룹 찾기)
  ③ 원보드 화면 점검(ad_test.js)이 쓸 가짜 결과를 naver_board/dev/out/tracker.json 에 만든다(계정 번호를 점검용 3000001 로 바꿈)
사용: python3 naver_board/dev/tracker_test.py
"""
import json
import os
import shutil
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / "tracker"
work = Path(tempfile.mkdtemp())
for f in SRC.glob("*.py"):
    shutil.copy(f, work)
shutil.copy(SRC / "template.html", work)
sys.path.insert(0, str(work))
os.environ["BACKFILL_DAYS"] = "28"
import config, db, demo, board_run  # noqa: E402
from analyze import Analyzer  # noqa: E402

bad = 0
def ok(name, cond, more=""):
    global bad
    bad += not cond
    print(("통과 " if cond else "실패 ") + name + (f" · {more}" if more else ""))

config.DB_PATH = config.DATA_DIR / "demo.db"
conn = db.connect()
base = demo.build(conn)
cid, name = conn.execute("SELECT customer_id, name FROM accounts LIMIT 1").fetchone()
g = conn.execute("SELECT name, campaign_id FROM entities WHERE customer_id=? AND level='adgroup' LIMIT 1", (cid,)).fetchone()
camp = conn.execute("SELECT name FROM entities WHERE customer_id=? AND entity_id=?", (cid, g[1])).fetchone()[0]
d9 = (date.fromisoformat(base) - timedelta(days=9)).isoformat()
d1 = (date.fromisoformat(base) - timedelta(days=1)).isoformat()
row = {"date": d9, "campaign": camp, "adgroup": g[0], "id": "nkw-x", "target": "키워드", "action": "입찰가 하향", "delta": [600, 480], "kind": "키워드 변경"}
evs = board_run.to_events(cid, [row, dict(row), dict(row, date=d1, action="OFF", delta=None, target="소재", id="nad-y"),
                                dict(row, date=d1, action="등록", delta=None), {"date": "", "action": "기타"}])
ok("알리미 변경 줄 변환", [e["category"] for e in evs] == ["입찰가", "입찰가", "ON·OFF", "키워드"] and evs[0]["detail"] == "입찰가 600원 → 480원"
   and evs[3]["change_type"] == "키워드 추가" and evs[0]["source"] == "import", str([e["category"] for e in evs]))
ok("같은 줄은 한 번만 들어감", db.insert_events(conn, evs) == 3 and db.insert_events(conn, evs) == 0)
data = Analyzer(conn, base).run()
mine = [a for a in data["actions"] if any(i["source"] == "import" for i in a["items"])]
old = [a for a in mine if a["date"] == d9]
new = [a for a in mine if a["date"] == d1]
ok("이름만으로 광고그룹을 찾아 판정", len(old) == 1 and old[0]["level"] == "adgroup" and old[0]["adgroup_id"] and old[0]["verdict"] in ("성장", "하락", "보합"), old and old[0]["verdict"])
ok("바꾼 지 3일 미만은 관찰중", len(new) == 1 and new[0]["verdict"] == "관찰중", new and new[0]["verdict"])
ok("화면 틀에 데이터 자리가 있음", "/*__DATA__*/null" in (SRC / "template.html").read_text(encoding="utf-8"))
data["generated_at"] = base + " 07:00"; data["owner"] = ""
text = json.dumps(data, ensure_ascii=False).replace(cid, "3000001")
out = HERE / "out"
out.mkdir(exist_ok=True)
(out / "tracker.json").write_text(text, encoding="utf-8")
print(f"가짜 결과 저장: 판정 {len(data['actions'])}건 → dev/out/tracker.json")
shutil.rmtree(work, ignore_errors=True)
print("\n실패 %d건" % bad if bad else "\n모두 통과")
sys.exit(1 if bad else 0)
