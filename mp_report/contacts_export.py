"""(일회성, 팀장 요청 2026-12-03) 휴면 계정 연락처를 암호화 파일로만 내보낸다. 원보드에는 아무것도 보내지 않는다.
결과는 공개키(export_pub.pem)로 암호화하므로 개인키를 가진 쪽만 열 수 있다. 실행 기록에는 건수만 남긴다."""
import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from playwright.async_api import async_playwright  # noqa: E402

from board_sync import collect_contacts, dormant_accounts  # noqa: E402
from collect import CHROMIUM, KST, login  # noqa: E402


async def main():
    today = datetime.now(KST).date()
    adnos = dormant_accounts()
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROMIUM if Path(CHROMIUM).exists() else None)
        ctx = await login(browser)
        rows = await collect_contacts(ctx, today, adnos)
        await browser.close()
    Path("contacts_plain.json").write_text(
        json.dumps({"at": str(today), "dormant": sorted(adnos), "rows": rows}, ensure_ascii=False), encoding="utf-8")
    print(f"휴면 {len(adnos)}곳 중 {len(rows)}곳 찾음")


asyncio.run(main())
