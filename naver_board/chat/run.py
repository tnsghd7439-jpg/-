"""원보드가 쌓아 둔 알림 글(애드부스트 한도 알림)을 구글챗 방으로 보낸다.

원보드(앱스 스크립트)는 구글챗 웹훅 주소를 모른다(GitHub Secrets 에만 있음). 그래서 원보드가 알릴 것이 생기면 이 작업을 부르고,
이 작업이 ?api=advMsg(수집토큰)로 글을 가져와 웹훅으로 보낸다. 공개 저장소이므로 글 내용은 실행 기록에 찍지 않는다(건수만).
환경변수: BOARD_URL, BOARD_TOKEN, NAVER_GCHAT_WEBHOOK
"""
import json
import os
import sys
import urllib.parse
import urllib.request


def pull(url, token):
    q = urllib.parse.urlencode({"api": "advMsg", "token": token})
    with urllib.request.urlopen(f"{url}?{q}", timeout=60) as r:
        text = r.read().decode("utf-8")
    try:
        info = json.loads(text)
    except ValueError:
        raise SystemExit("원보드 응답을 읽지 못했습니다. 외부 연결용 배포가 최신 버전인지 확인하세요.") from None
    if not info.get("ok"):
        raise SystemExit("원보드가 거절했습니다: " + str(info.get("error")))
    return [str(t) for t in info.get("texts") or [] if t]


def send(hook, text):
    req = urllib.request.Request(hook, data=json.dumps({"text": text[:3900]}).encode("utf-8"),
                                 headers={"Content-Type": "application/json; charset=UTF-8"}, method="POST")
    with urllib.request.urlopen(req, timeout=30) as r:
        return 200 <= r.status < 300


def main():
    url, token, hook = (os.environ.get(k, "") for k in ("BOARD_URL", "BOARD_TOKEN", "NAVER_GCHAT_WEBHOOK"))
    if not url.startswith("https://script.google.com/") or not token:
        raise SystemExit("BOARD_URL 과 BOARD_TOKEN 환경변수를 넣어주세요.")
    # 웹훅이 없으면 글을 가져오지 않는다(가져오면 원보드 쪽 대기 글이 비워져서 사라진다)
    if not hook.startswith("https://chat.googleapis.com/"):
        raise SystemExit("NAVER_GCHAT_WEBHOOK 이 없어 보내지 못했습니다. 보낼 글은 원보드에 그대로 남겨 두었습니다.")
    texts = pull(url, token)
    if not texts:
        print("보낼 알림이 없습니다")
        return 0
    sent = 0
    for t in texts:
        try:
            sent += 1 if send(hook, t) else 0
        except Exception as e:  # 글 내용·주소는 찍지 않는다
            print("발송 실패:", type(e).__name__)
    print(f"구글챗 알림 {sent}/{len(texts)}건 보냄")
    return 0 if sent == len(texts) else 1


if __name__ == "__main__":
    sys.exit(main())
