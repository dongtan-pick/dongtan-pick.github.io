#!/usr/bin/env python3
"""동탄픽 장소 구글 평점 수집 (이어서 달리기).

data/places.json 의 가게를 구글 지도 검색(공개 응답)으로 조회해
구글 평점(rating)과 리뷰 수(reviewCount)를 읽는다.
이름 유사도 + 좌표 거리 + 도로명주소를 함께 대조해 실제 같은 가게만 반영한다.

사용법:
    python3 scripts/fetch_google_ratings.py run [--limit 40] [--delay 1.2]   # 새 가게 조회(이어서)
    python3 scripts/fetch_google_ratings.py retry [--limit 40]               # 실패분 재조회(질의·매칭 보강)
    python3 scripts/fetch_google_ratings.py apply                            # places.json 반영
"""
import difflib
import json
import math
import os
import re
import subprocess
import sys
import time
from urllib.parse import quote

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data", "places.json")
CACHE = os.path.join(BASE, ".build-cache", "google")
STATE = os.path.join(CACHE, "state.json")
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
PB = ("!4m8!1m3!1d1000!2d{lng}!3d{lat}!3m2!1i1024!2i768!4f13.1!7i20!10b1")
DELAY = 1.2
RULES_VERSION = 6

# 한글 자모 → 로마자 (구글에 영문 상호로 등록된 가게 대조용)
CHO = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"]
JUNG = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"]
JONG = ["", "k", "k", "k", "n", "n", "n", "t", "l", "l", "l", "l", "l", "l", "l", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"]


def log(m):
    print(m, flush=True)


def norm(s):
    return re.sub(r"[\s\.\-_()\[\]·&,+/'\"~]", "", str(s or "")).lower()


def core(s):
    """지점명 접미사(동탄점, 동탄호수공원점 등)를 떼어낸 핵심 이름."""
    s = norm(s)
    s = re.sub(r"(동탄호수공원점|동탄호수직영점|동탄북광장점|동탄센터점|동탄점|호수공원점|직영점|본점|지점)$", "", s)
    return s


def romanize(s):
    out = []
    for ch in norm(s):
        code = ord(ch) - 0xAC00
        if 0 <= code < 11172:
            out.append(CHO[code // 588] + JUNG[(code % 588) // 28] + JONG[code % 28])
        elif ch.isascii() and ch.isalnum():
            out.append(ch)
    return "".join(out)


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


def road_name(addr):
    m = re.search(r"([가-힣]{2,}(?:대로|로|길))", addr or "")
    return m.group(1) if m else ""


def fetch(p, q):
    url = ("https://www.google.com/search?tbm=map&hl=ko&gl=kr"
           f"&pb={PB.format(lng=p['lng'], lat=p['lat'])}&q={quote(q)}")
    for attempt in range(4):
        r = subprocess.run(["curl", "-sS", "-m", "30", "--compressed", "-A", UA,
                            "-H", "Accept-Language: ko-KR,ko;q=0.9",
                            "-H", "Referer: https://www.google.com/maps/", url],
                           capture_output=True, text=True)
        body = r.stdout or ""
        if body.startswith(")]}'"):
            body = body[body.find("\n") + 1:]
        try:
            d = json.loads(body)
            return d
        except Exception:  # noqa: BLE001
            time.sleep(2.5 * (attempt + 1))
    return None


def entries(d):
    out = []
    try:
        res = d[0][1]
    except Exception:  # noqa: BLE001
        return out
    for r in res or []:
        try:
            det = r[14]
            name = det[11]
            addr = det[39] or (det[2][0] if det[2] else "")
            lat = det[9][2] if det[9] else None
            lng = det[9][3] if det[9] else None
            rb = det[4] if len(det) > 4 else None
            rating = rb[7] if isinstance(rb, list) and len(rb) > 8 else None
            count = rb[8] if isinstance(rb, list) and len(rb) > 8 else None
        except Exception:  # noqa: BLE001
            continue
        if not name:
            continue
        out.append({"name": name, "addr": addr, "lat": lat, "lng": lng,
                    "rating": rating, "count": count})
    return out


ANCHOR = re.compile(r"백화점|타임테라스|아울렛|스퀘어|프라자|빌딩|상가|호텔|병원|역사|주차장")


def strip_suffix(s):
    return re.sub(r"(본점|지점|직영점|호점|점)$", "", norm(s))


def is_subseq(a, b):
    """a의 글자가 b에 순서대로 들어 있는지."""
    it = iter(b)
    return all(ch in it for ch in a)


def score(p, c, rank):
    """한 후보를 대조해 (점수, 근거)를 돌려준다. 통과 못 하면 None."""
    nn, nc = norm(p["name"]), core(p["name"])
    cn, cc = norm(c["name"]), core(c["name"])
    if not cn:
        return None
    try:
        dist = km((p["lat"], p["lng"]), (float(c["lat"]), float(c["lng"]))) if c.get("lat") else None
    except Exception:  # noqa: BLE001
        dist = None
    addr_flat = re.sub(r"\s+", "", c.get("addr") or "")
    rt = road_token(p.get("addr"))
    same_road = bool(rt) and rt in addr_flat
    exact = cn == nn or (nc and cc and nc == cc)
    simv = max(difflib.SequenceMatcher(None, nc or nn, cc or cn).ratio(),
               difflib.SequenceMatcher(None, nn, cn).ratio())
    contain = bool(nc and cc and (nc in cc or cc in nc)) and min(len(nc), len(cc)) >= 4
    contain_short = bool(nc and cc and (nc in cc or cc in nc)) and min(len(nc), len(cc)) >= 2
    g_latin = re.sub(r"[^a-z]", "", cn)
    roman = bool(g_latin) and len(g_latin) >= 4 and simv < 0.55 and \
        difflib.SequenceMatcher(None, romanize(p["name"]), g_latin).ratio() >= 0.72
    roman_loose = bool(g_latin) and len(g_latin) >= 4 and simv < 0.55 and \
        difflib.SequenceMatcher(None, romanize(p["name"]), g_latin).ratio() >= 0.6

    # 건물·몰 이름만 걸린 경우는 매장이 아니므로 제외
    if not exact and ANCHOR.search(cn):
        rest = nc.replace(cc, "", 1) if (cc and cc in nc) else None
        if rest is None or len(rest) >= 2:
            return None
    # 1) 상호 사실상 일치
    if exact and ((dist is not None and dist <= 0.25) or same_road):
        return (0.0 + (dist or 0), "name_exact", dist, same_road)
    # 2)철자 차이만 있는 상호 + 가까운 좌표
    if ((contain and not ANCHOR.search(cn)) or simv >= 0.82) and dist is not None and (dist <= 0.12 or same_road):
        return (0.2 + (dist or 0) - (0.05 if same_road else 0), "name_close", dist, same_road)
    # 3) 로마자 표기 상호 + 매우 가까운 좌표(같은 도로이거나 검색 1순위)
    if roman and dist is not None and dist <= 0.035 and (same_road or rank == 0):
        return (0.4 + (dist or 0), "name_roman", dist, same_road)
    if roman_loose and dist is not None and dist <= 0.015 and rank == 0:
        return (0.6 + (dist or 0), "name_roman", dist, same_road)
    # 5) 같은 상호 구성, 순서만 다름 (다미락 동탄역점 ↔ 동탄역 다미락)
    if strip_suffix(p["name"]) and sorted(strip_suffix(p["name"])) == sorted(strip_suffix(c["name"])) \
            and dist is not None and dist <= 0.06 and not exact:
        return (0.7 + (dist or 0), "name_reorder", dist, same_road)
    # 6) 구글 상호가 우리 상호의 부분 순서열 (램미가양갈비양꼬자 동탄4호점 ↔ 램미가 동탄4호점)
    if len(cc) >= 4 and len(cc) / max(len(nc), 1) >= 0.4 and is_subseq(cc, nc) \
            and dist is not None and dist <= 0.015 and rank == 0 and not ANCHOR.search(cn):
        return (0.8 + (dist or 0), "name_subseq", dist, same_road)
    # 4) 짧은 상호가 통째로 들어 있는 이름(예: 다돈 → 제주흑돼자 다돈) + 같은 자리
    if contain_short and dist is not None and dist <= 0.03 and (same_road or rank < 4) \
            and not ANCHOR.search(cn):
        return (0.5 + (dist or 0) - (0.05 if same_road else 0), "name_partial", dist, same_road)
    return None


def phone_hit(p, c):
    """전화번호로 찾은 후보 — 번호가 같아도 동명이 아닌 다른 가게가 나올 수 있어 상호·거리를 함께 본다."""
    try:
        dist = km((p["lat"], p["lng"]), (float(c["lat"]), float(c["lng"]))) if c.get("lat") else None
    except Exception:  # noqa: BLE001
        dist = None
    if dist is None:
        return None
    nn, nc = norm(p["name"]), core(p["name"])
    cn, cc = norm(c["name"]), core(c["name"])
    if not (nc and cc):
        return None
    sm = difflib.SequenceMatcher(None, nc, cc)
    common = sm.find_longest_match(0, len(nc), 0, len(cc)).size
    plausible = (nc in cc or cc in nc) or sm.ratio() >= 0.7 or (common >= 4 and dist <= 0.01)
    if not plausible:
        return None
    rt = road_token(p.get("addr"))
    same_road = bool(rt) and rt in re.sub(r"\s+", "", c.get("addr") or "")
    if dist <= 0.1 or same_road:
        return (0.9 + dist, "phone", dist, same_road)
    return None


def one(p, alt=True):
    qs = [f"{p['name']} 동탄"]
    short = re.sub(r"(롯데백화점|백화점|타임테라스|스타필드마켓|스타필드|아울렛|몰)", "", p["name"]).strip()
    if short and norm(short) != norm(p["name"]):
        qs.append(f"{short} 동탄")
    rn = road_name(p.get("addr"))
    if rn:
        qs.append(f"{p['name']} {rn}")
    if alt:
        qs.append(f"{p['name']} 화성시")
    best, best_score = None, None
    seen_addr = set()
    for qi, q in enumerate(qs):
        d = fetch(p, q)
        if d is None:
            if qi == 0:
                return {"status": "error", "q": q}
            continue
        cands = entries(d)
        for rank, c in enumerate(cands):
            r = score(p, c, rank)
            if not r:
                continue
            s, ev, dist, same_road = r
            if best is None or s < best_score:
                best, best_score = dict(c, evidence=ev, dist=round((dist or 0) * 1000)), s
        if best is not None:
            break
        if not cands:
            seen_addr.add(0)
    if best is None and p.get("phone"):
        d = fetch(p, p["phone"])
        if d is not None:
            cs = entries(d)
            for rank, c in enumerate(cs):
                r = score(p, c, rank)
                if r:
                    s, ev, dist, same_road = r
                    if best is None or s < best_score:
                        best, best_score = dict(c, evidence=ev, dist=round((dist or 0) * 1000)), s
            if best is None:
                for c in cs:
                    r = phone_hit(p, c)
                    if r:
                        s, ev, dist, same_road = r
                        best, best_score = dict(c, evidence=ev, dist=round((dist or 0) * 1000), viaPhone=p["phone"]), s
                        break
    if best is None:
        return {"status": "no_match", "candidates": len(cands), "tried": len(qs)}
    rating = best.get("rating")
    count = best.get("count")
    try:
        rating = float(rating)
        count = int(count) if count is not None else None
    except (TypeError, ValueError):
        return {"status": "norating", "googleName": best["name"]}
    if not (0 < rating <= 5):
        return {"status": "norating", "googleName": best["name"]}
    return {"status": "ok", "rating": round(rating, 1), "count": count,
            "googleName": best["name"], "googleAddr": best.get("addr"),
            "evidence": best.get("evidence"), "distM": best.get("dist"),
            "checked": time.strftime("%Y-%m-%d")}


def load_state():
    return json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {}


def run(limit, only_failed=False):
    doc = json.load(open(DATA, encoding="utf-8"))
    os.makedirs(CACHE, exist_ok=True)
    state = load_state()
    if only_failed:
        todo = [p for p in doc["items"]
                if (state.get(p["id"]) or {}).get("status") in ("no_match", "norating", "error")
                and (state.get(p["id"]) or {}).get("rv") != RULES_VERSION]
    else:
        todo = [p for p in doc["items"] if p["id"] not in state]
    todo.sort(key=lambda p: (-(p.get("ratingCount") or 0), p["name"]))
    if limit > 0:
        todo = todo[:limit]
    log(f"· 구글 조회 {len(todo)}곳 (이미 {len(state)}곳)")
    for i, p in enumerate(todo, 1):
        state[p["id"]] = one(p)
        state[p["id"]]["rv"] = RULES_VERSION
        st = state[p["id"]]["status"]
        if i % 5 == 0 or st != "ok":
            json.dump(state, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
            log(f"  {i}/{len(todo)} {p['name']} → {st} {state[p['id']].get('rating', '')}")
        time.sleep(DELAY)
    json.dump(state, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
    ok = sum(1 for v in state.values() if v.get("status") == "ok")
    log(f"· 저장 {STATE} · 평점 확인 {ok}곳 / {len(state)}곳")


def apply():
    doc = json.load(open(DATA, encoding="utf-8"))
    state = load_state()
    added = kept = 0
    for p in doc["items"]:
        st = state.get(p["id"]) or {}
        if st.get("status") == "ok" and st.get("rating") is not None:
            p["googleRating"] = round(float(st["rating"]), 1)
            if st.get("count") is not None:
                p["googleRatingCount"] = int(st["count"])
            added += 1
        elif p.get("googleRating"):
            kept += 1
    n = sum(1 for p in doc["items"] if p.get("googleRating"))
    doc["counts"]["googleRated"] = n
    tmp = DATA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, DATA)
    log(f"· places.json 반영: 구글 평점 {n}곳 / 전체 {len(doc['items'])}곳 (state ok {added}, 기존 유지 {kept})")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "run"
    if "--delay" in sys.argv:
        DELAY = float(sys.argv[sys.argv.index("--delay") + 1])
    if cmd == "apply":
        apply()
    else:
        lim = -1
        if "--limit" in sys.argv:
            lim = int(sys.argv[sys.argv.index("--limit") + 1])
        run(lim, only_failed=(cmd == "retry"))
