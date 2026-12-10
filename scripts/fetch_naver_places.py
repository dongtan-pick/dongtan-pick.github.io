#!/usr/bin/env python3
"""동탄픽 장소 네이버 플레이스 별점 수집 (이어서 달리기).

data/places.json 의 가게를 네이버 플레이스 목록 API(모바일 공개 응답)로 조회해
방문자 리뷰 별점(visitorReviewScore)과 리뷰 수를 읽는다.
이름(정규화) 일치 + 좌표 200m 이내(또는 도로명주소 일치)만 반영한다.

사용법:
    python3 scripts/fetch_naver_places.py run [--limit 60]   # 조회(이어서)
    python3 scripts/fetch_naver_places.py apply              # places.json 반영
"""
import json
import math
import os
import re
import subprocess
import sys
import time

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data", "places.json")
CACHE = os.path.join(BASE, ".build-cache", "naver")
STATE = os.path.join(CACHE, "state.json")
UA = ("Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1")
HOSTS = ("pcmap.place.naver.com", "m.place.naver.com")


def log(m):
    print(m, flush=True)


def norm(s):
    return re.sub(r"[\s\.\-_()\[\]·&,+/'\"~]", "", str(s or "")).lower()


def km(a, b):
    R = 6371.0
    dlat = math.radians(b[0] - a[0])
    dlng = math.radians(b[1] - a[1])
    s = (math.sin(dlat / 2) ** 2
         + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(dlng / 2) ** 2)
    return 2 * R * math.asin(math.sqrt(s))


def road_token(addr):
    m = re.search(r"([가-힣0-9]+(?:대로|로|길)\s*\d+(?:-\d+)?)", addr or "")
    return re.sub(r"\s+", "", m.group(1)) if m else ""


def to_int(v):
    if v is None:
        return None
    s = str(v).replace(",", "").strip()
    m = re.match(r"([0-9.]+)\s*(만|천)?", s)
    if not m:
        return None
    n = float(m.group(1))
    if m.group(2) == "만":
        n *= 10000
    elif m.group(2) == "천":
        n *= 1000
    return int(round(n))


def fetch(p):
    q = p["name"]
    for attempt in range(4):
        host = HOSTS[attempt % len(HOSTS)]
        url = (f"https://{host}/place/list?query={__import__('urllib.parse', fromlist=['quote']).quote(q)}"
               f"&x={p['lng']}&y={p['lat']}")
        r = subprocess.run(["curl", "-sSL", "-m", "25", "--compressed", "-A", UA,
                            "-H", f"Referer: https://{host}/",
                            "-H", "Accept-Language: ko-KR,ko;q=0.9", url],
                           capture_output=True, text=True)
        body = r.stdout or ""
        if len(body) < 3000:
            time.sleep(1.0 * (attempt + 1))
            continue
        m = re.search(r"window\.__APOLLO_STATE__ = (\{.*?\});\s*\n", body, re.S)
        if not m:
            time.sleep(1.0 * (attempt + 1))
            continue
        try:
            return json.loads(m.group(1))
        except Exception:  # noqa: BLE001
            time.sleep(1.0 * (attempt + 1))
    return None


def one(p):
    data = fetch(p)
    if data is None:
        return {"status": "error"}
    cands = [v for k, v in data.items() if k.startswith("PlaceListBusinessesItem:")]
    nn = norm(p["name"])
    rt = road_token(p.get("addr"))
    best, best_score = None, None
    for c in cands:
        cn = norm(c.get("name"))
        if not cn or not nn:
            continue
        try:
            d = km((p["lat"], p["lng"]), (float(c["y"]), float(c["x"]))) if c.get("x") else None
        except Exception:  # noqa: BLE001
            d = None
        exact = cn == nn
        contain = (not exact) and len(nn) >= 3 and len(cn) >= 3 and (nn in cn or cn in nn)
        if not (exact or contain):
            continue
        same_road = bool(rt) and rt in re.sub(r"\s+", "", (c.get("roadAddress") or "") + (c.get("commonAddress") or ""))
        if exact:
            ok = (d is not None and d <= 0.2) or same_road
        else:
            ok = (d is not None and d <= 0.12) or same_road
        if not ok:
            continue
        s = (0 if exact else 0.2) + (d or 0) - (0.1 if same_road else 0)
        if best is None or s < best_score:
            best, best_score = c, s
    if best is None:
        return {"status": "no_match", "candidates": len(cands)}
    score = best.get("visitorReviewScore")
    cnt = best.get("visitorReviewCount") or best.get("blogCafeReviewCount")
    if not score:
        return {"status": "norating", "naverPlaceId": str(best.get("id") or "")}
    try:
        score = float(str(score).replace(",", ""))
    except ValueError:
        return {"status": "norating"}
    if not (0 < score <= 5):
        return {"status": "norating"}
    return {"status": "ok", "rating": round(score, 2), "count": to_int(cnt),
            "naverPlaceId": str(best.get("id") or ""), "naverName": best.get("name"),
            "checked": time.strftime("%Y-%m-%d")}


def run(limit):
    doc = json.load(open(DATA, encoding="utf-8"))
    os.makedirs(CACHE, exist_ok=True)
    state = json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {}
    todo = [p for p in doc["items"] if p["id"] not in state]
    todo.sort(key=lambda p: (-(p.get("ratingCount") or 0), p["name"]))
    todo = todo[:limit]
    log(f"· 네이버 조회 {len(todo)}곳 (이미 {len(state)}곳)")
    for i, p in enumerate(todo, 1):
        state[p["id"]] = one(p)
        if i % 10 == 0:
            json.dump(state, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
            log(f"  {i}/{len(todo)}")
        time.sleep(0.55)
    json.dump(state, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
    ok = sum(1 for v in state.values() if v.get("status") == "ok")
    log(f"· 저장 {STATE} · 별점 확인 {ok}곳 / {len(state)}곳")


def apply():
    doc = json.load(open(DATA, encoding="utf-8"))
    state = json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {}
    n = 0
    for p in doc["items"]:
        for k in ("naverRating", "naverRatingCount", "naverPlaceId"):
            p.pop(k, None)
        st = state.get(p["id"]) or {}
        if st.get("status") == "ok" and st.get("rating"):
            p["naverRating"] = round(float(st["rating"]), 2)
            if st.get("count") is not None:
                p["naverRatingCount"] = int(st["count"])
            if st.get("naverPlaceId"):
                p["naverPlaceId"] = st["naverPlaceId"]
            n += 1
    doc["counts"]["naverRated"] = n
    tmp = DATA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, DATA)
    log(f"· places.json 반영: 네이버 별점 {n}곳 / 전체 {len(doc['items'])}곳")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "run"
    if cmd == "apply":
        apply()
    else:
        lim = 60
        if "--limit" in sys.argv:
            lim = int(sys.argv[sys.argv.index("--limit") + 1])
        run(lim)
