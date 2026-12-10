#!/usr/bin/env python3
"""동탄픽 전화번호 없는 가게 보강 (네이버 플레이스 목록 API).

data/places.json 에서 phone 이 빈 가게만 네이버 플레이스 목록 API(모바일 공개 응답)로
조회해 phone 필드를 채운다. 이름(정규화) 일치 + 좌표 200m 이내(또는 도로명주소 일치)만 반영한다.

사용법:
    python3 scripts/fetch_naver_phone.py run [--limit 20]
    python3 scripts/fetch_naver_phone.py apply
"""
import json
import os
import re
import subprocess
import sys
import time
from urllib.parse import quote

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetch_naver_places import norm, km, road_token, HOSTS, UA  # noqa: E402

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data", "places.json")
CACHE = os.path.join(BASE, ".build-cache", "naver-phone")
STATE = os.path.join(CACHE, "state.json")


def log(m):
    print(m, flush=True)


def clean_phone(v):
    if not v:
        return ""
    s = re.sub(r"[^0-9]", "", str(v))
    if not s or len(s) < 8:
        return ""
    if s.startswith("02"):
        return f"{s[:2]}-{s[2:6]}-{s[6:]}" if len(s) > 9 else f"{s[:2]}-{s[2:5]}-{s[5:]}"
    if s.startswith("0507") and len(s) == 12:
        return f"{s[:4]}-{s[4:8]}-{s[8:]}"
    if len(s) == 11:
        return f"{s[:3]}-{s[3:7]}-{s[7:]}"
    if len(s) == 10:
        return f"{s[:3]}-{s[3:6]}-{s[6:]}"
    return f"{s[:3]}-{s[3:7]}-{s[7:]}" if len(s) > 10 else str(v).strip()


def fetch(p):
    q = p["name"]
    for attempt in range(4):
        host = HOSTS[attempt % len(HOSTS)]
        url = (f"https://{host}/place/list?query={quote(q)}&x={p['lng']}&y={p['lat']}")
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
    phone = clean_phone(best.get("phone") or best.get("virtualPhone"))
    info = {"status": "ok" if phone else "nophone", "naverName": best.get("name"),
            "naverAddress": best.get("fullAddress"), "checked": time.strftime("%Y-%m-%d")}
    if phone:
        info["phone"] = phone
    return info


def run(limit):
    doc = json.load(open(DATA, encoding="utf-8"))
    os.makedirs(CACHE, exist_ok=True)
    state = json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {}
    todo = [p for p in doc["items"] if not (p.get("phone") or "").strip() and p["id"] not in state]
    if limit > 0:
        todo = todo[:limit]
    log(f"· 네이버 전화 조회 {len(todo)}곳 (이미 {len(state)}곳)")
    for i, p in enumerate(todo, 1):
        state[p["id"]] = one(p)
        log(f"  {i}/{len(todo)} {p['name']} → {state[p['id']]['status']} {state[p['id']].get('phone', '')}")
        time.sleep(0.7)
    json.dump(state, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
    ok = sum(1 for v in state.values() if v.get("status") == "ok")
    log(f"· 저장 {STATE} · 전화 확인 {ok}곳 / {len(state)}곳")


def apply():
    doc = json.load(open(DATA, encoding="utf-8"))
    state = json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {}
    n = 0
    for p in doc["items"]:
        st = state.get(p["id"]) or {}
        if (p.get("phone") or "").strip():
            continue
        if st.get("status") == "ok" and st.get("phone"):
            p["phone"] = st["phone"]
            n += 1
    tmp = DATA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, DATA)
    left = sum(1 for p in doc["items"] if not (p.get("phone") or "").strip())
    log(f"· places.json 반영: 전화번호 {n}곳 채움 · 남은 빈 곳 {left}곳")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "run"
    if cmd == "apply":
        apply()
    else:
        lim = -1
        if "--limit" in sys.argv:
            lim = int(sys.argv[sys.argv.index("--limit") + 1])
        run(lim)
