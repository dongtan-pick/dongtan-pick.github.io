#!/usr/bin/env python3
"""동탄픽 전기차 충전소 수집 (카카오맵 장소 정보 = 환경부·한국환경공단 충전소 목록).

카카오맵 장소 검색이 쓰는 공개 웹 경로(search.map.kakao.com/mapsearch/map.daum)를 그대로 따라갑니다.
카카오맵은 한국환경공단(환경부) 전기자동차 충전소 정보를 장소로 등록해 두고, 장소마다
충전기 목록(충전기 타입·대수)을 함께 내려줍니다. 그래서 충전소명·주소·좌표·충전기 타입/
급속·완속 대수를 실제 값으로 받을 수 있습니다. 요금·실시간 빈자리·회원 전용 여부는 이 경로에
없으므로 지어내지 않고 표시하지 않습니다.

화성시(동탄1·2신도시 포함) 읍·면·동별로 질의해 합치고, 같은 위치(주소+좌표)에 여러 건으로
등록된 충전기 묶음은 한 곳으로 합칩니다.

사용법:
    python3 scripts/fetch_ev_dongtan.py            # data/ev.json 갱신
    python3 scripts/fetch_ev_dongtan.py --build    # 캐시만으로 다시 만들기
"""
import json
import os
import sys
import time
import urllib.parse
from datetime import datetime, timedelta, timezone
from urllib.request import Request, urlopen

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, "data", "ev.json")
KST = timezone(timedelta(hours=9))
CACHE = os.path.join(BASE, ".build-cache", "ev-" + datetime.now(KST).strftime("%Y-%m-%d"))
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")

# 화성시 법정동·읍·면 (동탄1·2신도시 상권 중심)
DONG_DONGTAN = [
    "반송동", "석우동", "능동", "기산동", "청계동", "영천동", "목동", "산척동",
    "오산동", "방교동", "송동", "신동", "여울동", "중동", "장지동", "홍도동", "동탄",
]
DONGS = DONG_DONGTAN + [
    "남양동", "남양읍", "봉담읍", "우정읍", "향남읍", "매송면", "비봉면", "마도면",
    "송산면", "서신면", "팔탄면", "장안면", "양감면", "정남면",
]
QUERIES = ["화성시 전기차충전소", "동탄 전기차충전소", "동탄2신도시 전기차충전소",
           "동탄역 전기차충전소", "동탄호수공원 전기차충전소"]
QUERIES += [f"{d} 전기차충전소" for d in DONGS]
QUERIES += ["화성 전기차충전소", "동탄 아파트 전기차충전소", "동탄 공영주차장 전기차충전소",
            "화성시 공영주차장 전기차충전소", "동탄 테슬라 수퍼차저", "화성 테슬라 수퍼차저",
            "동탄 E-pit 전기차충전소", "동탄 환경부 전기차충전소"]

# 환경공단 충전기 타입 코드
TYPES = {
    "01": ("DC차데모", "fast"), "02": ("AC완속", "slow"), "03": ("DC차데모+AC3상", "fast"),
    "04": ("DC콤보", "fast"), "05": ("DC차데모+DC콤보", "fast"),
    "06": ("DC차데모+AC3상+DC콤보", "fast"), "07": ("AC3상", "fast"),
    "08": ("DC콤보(완속)", "slow"), "09": ("NACS", "fast"), "10": ("DC콤보+NACS", "fast"),
    "11": ("NACS(테슬라)", "fast"), "12": ("기타(12)", None), "18": ("기타(18)", None),
}
CAT_OK = ("전기차 충전소", "테슬라 충전소")


def log(m):
    print(m, flush=True)


def fetch(q, page):
    url = ("https://search.map.kakao.com/mapsearch/map.daum?q=" + urllib.parse.quote(q) +
           f"&msFlag=A&sort=accuracy&page={page}")
    req = Request(url, headers={"User-Agent": UA, "Referer": "https://map.kakao.com/",
                                "Accept-Language": "ko-KR,ko;q=0.9"})
    try:
        with urlopen(req, timeout=20) as r:
            return json.loads(r.read().decode("utf-8", "replace"))
    except Exception as e:  # noqa: BLE001
        log(f"  ! {q} p{page} {type(e).__name__}: {str(e)[:60]}")
        return None


def collect(build_only=False):
    os.makedirs(CACHE, exist_ok=True)
    for qi, q in enumerate(QUERIES):
        pages = 0
        for page in range(1, 6):
            path = os.path.join(CACHE, f"{qi:02d}-{page}.json")
            data = None
            if os.path.exists(path):
                try:
                    data = json.load(open(path, encoding="utf-8"))
                except Exception:  # noqa: BLE001
                    data = None
            if data is None:
                if build_only:
                    break
                data = fetch(q, page)
                time.sleep(0.12)
                if data is None:
                    break
                with open(path, "w", encoding="utf-8") as f:
                    json.dump(data, f, ensure_ascii=False)
            places = data.get("place") or []
            if not places:
                break
            pages += 1
            if len(places) < 15:
                break
        log(f"· {q}: {pages}쪽")


def dong_of(addr):
    for t in addr.split():
        if t.endswith(("읍", "면", "동")) and not t.endswith("구"):
            return t
    # 도로명 주소 뒤 괄호에 법정동이 붙는 경우: (여울동)
    import re
    m = re.search(r"[(\[]([가-힣0-9]+(?:동|읍|면))[)\]]", addr)
    return m.group(1) if m else ""


def build():
    seen = {}
    for name in sorted(os.listdir(CACHE)) if os.path.exists(CACHE) else []:
        if not name.endswith(".json"):
            continue
        try:
            data = json.load(open(os.path.join(CACHE, name), encoding="utf-8"))
        except Exception:  # noqa: BLE001
            continue
        for p in data.get("place") or []:
            cid = p.get("confirmid")
            if not cid or cid in seen:
                continue
            addr = ((p.get("new_address") or "") + " " + (p.get("address") or "")).strip()
            if "화성시" not in addr:
                continue
            if p.get("last_cate_name") not in CAT_OK:
                continue
            seen[cid] = p
    log(f"· 화성시 충전소 {len(seen)}곳 (중복 id 제거)")

    groups = {}
    for cid, p in seen.items():
        lat, lng = p.get("lat"), p.get("lon")
        if not (isinstance(lat, (int, float)) and isinstance(lng, (int, float))):
            continue
        if not (37.0 <= lat <= 37.35 and 126.6 <= lng <= 127.25):
            continue
        addr = (p.get("new_address") or p.get("address") or "").strip()
        info = ((p.get("mobility_charger_info") or {}).get("charger_info")) or []
        tmap = {}
        fast = slow = other = 0
        for c in info:
            code = str(c.get("charger_type") or "").zfill(2)
            _label, speed = TYPES.get(code, ("기타", None))
            tmap[code] = tmap.get(code, 0) + 1
            if speed == "fast":
                fast += 1
            elif speed == "slow":
                slow += 1
            else:
                other += 1
        name = (p.get("name") or "").strip()
        if not name or (fast + slow + other) == 0:
            continue
        key = (addr, round(float(lat), 4), round(float(lng), 4))
        it = groups.get(key)
        if it:
            it["fast"] += fast
            it["slow"] += slow
            it["other"] += other
            it["n"] += fast + slow + other
            for code, n in tmap.items():
                it["types"][code] = it["types"].get(code, 0) + n
            if len(name) < len(it["name"]):
                it["name"] = name
            continue
        groups[key] = {
            "id": str(cid), "name": name, "addr": addr, "dong": dong_of(addr),
            "lat": round(float(lat), 6), "lng": round(float(lng), 6),
            "fast": fast, "slow": slow, "other": other, "n": fast + slow + other,
            "types": tmap,
        }

    items = list(groups.values())
    if len(items) < 100:
        raise RuntimeError(f"수집 결과가 너무 적습니다 ({len(items)}곳) — 카카오맵 질의 확인 필요")

    # 급속 많은 순 → 충전기 많은 순 (동탄권을 앞에)
    def is_dongtan(x):
        return 1 if ("동탄" in x["addr"] or x["dong"] in DONG_DONGTAN) else 0
    items.sort(key=lambda x: (-is_dongtan(x), -x["fast"], -x["n"], x["name"]))

    type_count = {}
    chargers = {"fast": 0, "slow": 0, "other": 0}
    for x in items:
        for code, n in x["types"].items():
            type_count[code] = type_count.get(code, 0) + n
        for k in chargers:
            chargers[k] += x[k]

    dongtan_n = sum(1 for x in items if is_dongtan(x))
    now = datetime.now(KST)
    return {
        "updated": now.strftime("%Y-%m-%d"),
        "updatedLabel": f"{now.month}월 {now.day}일 {now:%H:%M}",
        "checkedAt": now.isoformat(timespec="seconds"),
        "source": ("카카오맵 전기차 충전소 장소 정보(환경부·한국환경공단 충전소 목록) — "
                   f"{now.month}월 {now.day}일 {now:%H:%M} 조회"),
        "sourceUrl": "https://map.kakao.com/?q=%EC%A0%84%EA%B8%B0%EC%B0%A8%EC%B6%A9%EC%A0%84%EC%86%8C",
        "region": "경기 화성시(동탄1·2신도시 포함)",
        "note": ("충전기 타입과 대수는 카카오맵에 등록된 환경공단 자료 기준입니다. "
                 "이용요금·실시간 빈자리·회원 전용 여부는 표시하지 않으며, 방문 전 카카오맵이나 "
                 "무공해차 통합누리집(ev.or.kr)에서 확인하는 게 좋습니다."),
        "types": [{"code": c, "label": TYPES.get(c, ("기타", None))[0],
                   "speed": TYPES.get(c, ("기타", None))[1]} for c in sorted(type_count)],
        "counts": {
            "total": len(items),
            "dongtan": dongtan_n,
            "fastStations": sum(1 for x in items if x["fast"]),
            "slowOnly": sum(1 for x in items if not x["fast"]),
            "chargers": chargers["fast"] + chargers["slow"] + chargers["other"],
            "fast": chargers["fast"], "slow": chargers["slow"], "other": chargers["other"],
        },
        "items": items,
    }


def main():
    collect("--build" in sys.argv)
    data = build()
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, OUT)
    c = data["counts"]
    log(f"· 저장 data/ev.json · {c['total']}곳(동탄권 {c['dongtan']}) · "
        f"충전기 {c['chargers']}기(급속 {c['fast']}·완속 {c['slow']})")


if __name__ == "__main__":
    main()
