"""(일회성 확인용) 인트라넷 '광고주 정보 체크' 화면에서 휴면 계정의 연락처·홈페이지를 찾을 수 있는지 확인.
공개 저장소의 실행 기록은 누구나 볼 수 있으므로 **칸 이름·건수·글자 모양(가림)만** 출력한다. 값은 출력하지 않는다."""
import asyncio
import json
import os
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect import BASE, CHROMIUM, add_months, login, month_start  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402


def shape(s):
    return re.sub(r"[가-힣]", "가", re.sub(r"[a-z]", "a", re.sub(r"[A-Z]", "A", re.sub(r"\d", "9", str(s)))))[:24]


def norm(s):
    return re.sub(r"\(주\)|㈜|주식회사|[^0-9a-z가-힣]", "", str(s or "").lower())


def sa_dormant():
    url, token = os.environ["BOARD_URL"], os.environ["BOARD_TOKEN"]
    with urllib.request.urlopen(f"{url}?api=saPrev&token={token}", timeout=120) as r:
        d = json.loads(r.read().decode("utf-8"))
    acc = d.get("accounts") or []
    return [a for a in acc if not (a.get("yesterday") or a.get("avg7") or a.get("monthAvg") or a.get("lastMonthAvg"))], len(acc)


async def table(ctx, query):
    page = await ctx.new_page()
    await page.goto(f"{BASE}/AdInfoCheck/check/index.php?mpid={os.environ['MP_ID']}{query}")
    await page.wait_for_timeout(2500)
    hdr = await page.evaluate("()=>[...document.querySelectorAll('table th')].map(c=>c.innerText.trim())")
    rows = await page.evaluate("()=>[...document.querySelectorAll('table tbody tr')].map(r=>[...r.cells].map(c=>c.innerText.trim()))")
    ctl = await page.evaluate("""()=>[...document.querySelectorAll('select,input')].map(e=>(e.tagName+':'+(e.name||e.id)+':'+(e.type||'')
        +(e.tagName==='SELECT'?'['+[...e.options].slice(0,8).map(o=>o.value+'='+o.text.trim().slice(0,8)).join(',')+']':'')))""")
    btn = await page.evaluate("()=>[...document.querySelectorAll('button,a.btn,input[type=button]')].map(e=>(e.innerText||e.value||'').trim().slice(0,12)).filter(Boolean).slice(0,20)")
    await page.close()
    return hdr, [dict(zip(hdr, r)) for r in rows if len(r) >= len(hdr) - 1], ctl, btn


async def main():
    dorm, total = sa_dormant()
    print(f"SA 계정 {total}개 중 휴면 {len(dorm)}개 / 계정명 모양 예: {[shape(a.get('name')) for a in dorm[:4]]}")
    logins = {str(a.get("name") or "").split(":")[0].lower() for a in dorm}
    cids = {str(a.get("customerId")) for a in dorm}
    names = {norm(str(a.get("name") or "").split(":")[0]) for a in dorm}
    today = date.today()
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROMIUM if Path(CHROMIUM).exists() else None)
        ctx = await login(browser)
        first = True
        for back in (1, 3, 6, 12):
            m = add_months(month_start(today), -back).strftime("%Y-%m")
            for om in ("&main=1&omitt=1", "&main=1&omitt=0", "&main=1", ""):
                try:
                    hdr, rows, ctl, btn = await table(ctx, f"&fr_month={m}{om}")
                except Exception as e:  # noqa: BLE001
                    print(f"[{m} {om}] 실패 {str(e)[:80]}")
                    continue
                if first:
                    print("칸:", hdr)
                    print("조회 조건:", ctl[:30])
                    print("버튼:", btn)
                    first = False
                media = {}
                for r in rows:
                    media[r.get("매체", "?")] = media.get(r.get("매체", "?"), 0) + 1
                nv = [r for r in rows if "네이버" in r.get("매체", "") or "naver" in r.get("매체", "").lower()]
                ids = {str(r.get("광고주ID", "")).lower() for r in rows}
                hit_login = len(logins & ids)
                hit_cid = len(cids & ids)
                hit_name = len(names & {norm(r.get("광고주명")) for r in rows})
                filled = {k: sum(1 for r in rows if (r.get(k) or "").strip() not in ("", "010")) for k in ("업체담당자", "일반전화", "휴대전화", "이메일", "홈페이지")}
                zero = sum(1 for r in rows if not int(re.sub(r"[^\d]", "", r.get("월 매출", "")) or 0))
                print(f"[{m} {om or '(조건 없음)'}] 줄 {len(rows)} (매출0 {zero}) 매체 {media} | 휴면과 일치: 로그인ID {hit_login}, CustomerID {hit_cid}, 이름 {hit_name} | 채워진 칸 {filled}"
                      + (f" | 네이버 광고주ID 모양 {[shape(r.get('광고주ID')) for r in nv[:3]]}" if nv and back == 1 and om.endswith("omitt=0") else ""))
        await browser.close()


asyncio.run(main())
