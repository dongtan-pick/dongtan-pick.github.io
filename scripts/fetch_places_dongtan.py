#!/usr/bin/env python3
"""동탄픽 맛집·카페·키즈 장소 수집 (카카오맵 공개 검색·장소 패널 응답 기반).

동탄1·2신도시(법정동 반송·석우·능·기산·청계·영천·목·산척·오산·방교·송·신·여울·중동)의
식당·카페·베이커리·키즈 공간을 카카오맵 검색으로 모으고, 장소 패널에서
영업시간·카카오 별점·후기수·태그를 실제 값으로만 채운다. 없는 값은 비워 둔다.

사용법:
    python3 scripts/fetch_places_dongtan.py
출력: data/places.json
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, "data", "places.json")
CACHE = os.path.join(BASE, ".build-cache", "places-" + datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d"))
KST = timezone(timedelta(hours=9))
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
SEARCH = "https://search.map.kakao.com/mapsearch/map.daum"
PANEL = "https://place-api.map.kakao.com/places/panel3/"
DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
WK = {"월": "mon", "화": "tue", "수": "wed", "목": "thu", "금": "fri", "토": "sat", "일": "sun"}
DAY_KO = {"mon": "월", "tue": "화", "wed": "수", "thu": "목", "fri": "금", "sat": "토", "sun": "일"}

DONG_DONGTAN = ["반송동", "석우동", "능동", "기산동", "청계동", "영천동", "목동",
                "산척동", "오산동", "방교동", "송동", "신동", "여울동", "중동", "장지동", "홍도동"]

QUERIES = [
    "동탄 맛집", "동탄2 맛집", "동탄역 맛집", "동탄호수공원 맛집", "메타폴리스 맛집",
    "동탄 한식", "동탄 고기집", "동탄 삼겹살", "동탄 회식", "동탄 국밥", "동탄 백반",
    "동탄 일식", "동탄 초밥", "동탄 중식", "동탄 마라탕", "동탄 파스타", "동탄 양식",
    "동탄 돈까스", "동탄 냉면", "동탄 쌀국수", "동탄 분식", "동탄 치킨", "동탄 정육식당",
    "동탄 가족외식", "동탄 아이랑 식당", "동탄 키즈카페", "동탄 아이랑 카페",
    "동탄 카페", "동탄 베이커리", "동탄 디저트", "동탄 브런치", "동탄 커피",
    "반송동 맛집", "석우동 맛집", "청계동 맛집", "영천동 맛집", "목동 맛집", "산척동 맛집",
    "오산동 맛집", "여울동 맛집", "능동 맛집", "기산동 맛집", "방교동 맛집", "송동 맛집",
    "반송동 카페", "청계동 카페", "영천동 카페", "여울동 카페", "동탄역 카페",
    # 룸·단체 모임 (연말 회식·가족식사)
    "동탄 룸 식당", "동탄 룸 술집", "동탄 룸 고기집", "동탄 단체룸 식당", "동탄 개별실 식당",
    "동탄 회식 장소", "동탄 이자카야 룸", "동탄 한정식 룸", "동탄 중식 룸", "동탄 룸 있는 맛집",
    "동탄역 룸 식당", "동탄호수공원 룸 식당", "반송동 룸 식당", "청계동 룸 식당",
    "동탄 프라이빗룸", "동탄 단체석 식당", "동탄 상견례 식당", "동탄 룸 소고기", "동탄 룸 삼겹살",
    "동탄 가족모임 식당", "동탄 연말 회식", "동탄 룸 한정식", "동탄 룸 중식당", "동탄 룸 이자카야",
]
PAGES = 3

FAMILY_RE = re.compile(r"(아이랑|아이와|아이동반|키즈|유아|어린이|놀이|베이비|육아|영유아)")
KIDS_CAT_RE = re.compile(r"(키즈카페|키즈|어린이|놀이|실내놀이|트램폴린|점핑|베이비|유아|아동|체험)")
KIDS_NAME_RE = re.compile(r"(키즈|놀이|베이비|어린이|아이랑|아이와)")
ROOM_RE = re.compile(r"(룸식당|룸술집|개별룸|단체룸|프라이빗룸|개별실|단체석|룸$)")
ROOM_HINT = re.compile(r"(장소|단체|회식|개별실|프라이빗|세미나|모임)")
ROOM_Q = re.compile(r"(룸|회식|단체|프라이빗|상견례|가족모임)")
BAR_RE = re.compile(r"(술집|호프|이자카야|포차|주점|와인바|바$|요리주점)")


def log(m):
    print(m, flush=True)


def get_json(url, referer, tries=3):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Referer": referer,
                                               "Accept-Language": "ko-KR,ko;q=0.9"})
    for i in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return json.loads(r.read().decode("utf-8", "replace"))
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                log(f"  ! {url[-70:]} {type(e).__name__}: {str(e)[:50]}")
                return {}
            time.sleep(0.6 * (i + 1))
    return {}


def search(q, page):
    import hashlib
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, hashlib.md5((q + str(page)).encode()).hexdigest() + ".json")
    if os.path.exists(path) and os.path.getsize(path) > 100:
        try:
            return json.load(open(path, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            pass
    url = SEARCH + "?" + urllib.parse.urlencode({"q": q, "msFlag": "A", "sort": "0", "page": page})
    d = get_json(url, "https://map.kakao.com/")
    if d:
        json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False)
    return d


def dong_of(addr):
    for t in addr.split():
        if t.endswith(("읍", "면", "동")) and not t.endswith("구"):
            return t
    return ""


def cat_of(p):
    d1 = p.get("cate_name_depth1") or ""
    blob = f"{p.get('cate_name_depth2') or ''} {p.get('cate_name_depth3') or ''} {p.get('last_cate_name') or ''}"
    name = p.get("name") or ""
    if d1 == "음식점" and re.search(r"(초밥|스시|돈까스|라멘|우동|덮밥)", blob):
        return "japanese"
    if KIDS_CAT_RE.search(blob) or KIDS_NAME_RE.search(name):
        return "kids"
    if "카페" in blob or d1 == "카페" or re.search(r"(디저트|베이커리|제과|커피|빙수|아이스크림|도넛|와플)", blob):
        return "cafe" if "음식점" not in d1 or "카페" in blob else "cafe"
    if d1 != "음식점":
        return None
    if re.search(r"(술집|호프|이자카야|포차|주점|와인바|바$)", blob):
        return "bar"  # 룸·단체 태그가 확인되면 finalize 에서 살린다
    if re.search(r"(고기|삼겹|갈비|정육|곱창|족발|보쌈|육회|구이|숯불|철판)", blob):
        return "meat"
    if re.search(r"(일식|초밥|스시|라멘|돈까스|우동|이자카야|사시미|덮밥|규동)", blob):
        return "japanese"
    if re.search(r"(중식|중국|마라|짬뽕|딤섬|양꼬치)", blob):
        return "chinese"
    if re.search(r"(양식|이탈리|파스타|스테이크|버거|피자|멕시|프렌치|브런치|리조또|샐러드|뷔페)", blob):
        return "western"
    return "korean"


def hhmm(t):
    m = re.match(r"(\d{1,2}):(\d{2})", str(t or ""))
    return f"{int(m.group(1)):02d}:{m.group(2)}" if m else None


def _rng(desc):
    """'11:00 ~ 01:00' → '11:00~01:00'"""
    if not desc:
        return ""
    m = re.search(r"(\d{1,2}:\d{2})\s*[~-]\s*(\d{1,2}:\d{2})", desc)
    return f"{hhmm(m.group(1))}~{hhmm(m.group(2))}" if m else desc.strip()


def _short(desc, words=("브레이크타임", "라스트오더")):
    """'15:00 ~ 17:00 브레이크타임' → '15:00~17:00'"""
    if not desc:
        return ""
    m = re.search(r"(\d{1,2}:\d{2})\s*[~-]\s*(\d{1,2}:\d{2})", desc)
    return f"{hhmm(m.group(1))}~{hhmm(m.group(2))}" if m else ""


def parse_hours(panel):
    """open_hours.week_from_today → 요일별 문자열. 확인 불가면 None."""
    oh = panel.get("open_hours") or {}
    week = (oh.get("week_from_today") or {}).get("week_periods") or []
    per = {}
    for wp in week:
        for d in wp.get("days") or []:
            wd = (d.get("day_of_the_week_desc") or "")[:1]
            key = WK.get(wd)
            if not key:
                continue
            on = d.get("on_days") or {}
            base = _rng(on.get("start_end_time_desc"))
            if not base:
                per[key] = "휴무"
                continue
            extra = []
            br = [_short(x) for x in (on.get("break_times_desc") or []) if _short(x)]
            lo = [_short(x) for x in (on.get("last_order_times_desc") or []) if _short(x)]
            if br:
                extra.append("브레이크 " + br[0])
            if lo:
                extra.append("라스트오더 " + lo[0])
            per[key] = base + (" (" + " · ".join(extra) + ")" if extra else "")
    if not per:
        return None
    # 값이 모두 같으면 한 줄로
    vals = [per.get(d, "") for d in DAYS]
    if len(set(vals)) == 1 and vals[0]:
        return "매일 " + vals[0]
    # 연속된 요일 묶기 (월→일 순서)
    groups = []
    for i, d in enumerate(DAYS):
        v = per.get(d, "")
        if not v:
            continue
        if groups and groups[-1][2] == v and DAYS.index(groups[-1][1]) == i - 1:
            groups[-1][1] = d
        else:
            groups.append([d, d, v])
    parts = []
    for a, b, v in groups:
        if a == b:
            parts.append(f"{DAY_KO[a]} {v}")
        elif DAYS.index(b) == DAYS.index(a) + 1:
            parts.append(f"{DAY_KO[a]}·{DAY_KO[b]} {v}")
        else:
            parts.append(f"{DAY_KO[a]}~{DAY_KO[b]} {v}")
    closed = [DAY_KO[d] for d in DAYS if per.get(d) == "휴무" and not any(
        DAY_KO[d] in p for p in parts)]
    return _fit_hours(parts, closed)


def _fit_hours(parts, closed, limit=76):
    """70자 안에서 요일 구간을 온전히 남긴다. 넘치는 구간은 괄호(브레이크·라스트오더)만 덜어낸다."""
    out = ""
    for p in parts:
        cand = (out + " · " + p) if out else p
        if len(cand) <= limit:
            out = cand
            continue
        base = p.split(" (")[0]
        cand2 = (out + " · " + base) if out else base
        if len(cand2) <= limit:
            out = cand2
        break
    if closed and len(closed) <= 2:
        add = " · " + "·".join(closed) + " 휴무"
        if len(out + add) <= limit + 10:
            out += add
    return out


def panel(cid):
    path = os.path.join(CACHE, "panel-" + cid + ".json")
    if os.path.exists(path) and os.path.getsize(path) > 200:
        try:
            return json.load(open(path, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            pass
    d = get_json(PANEL + cid, f"https://place.map.kakao.com/{cid}")
    if d:
        json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False)
    return d


def collect():
    pool = {}
    jobs = [(q, pg) for q in QUERIES for pg in range(1, PAGES + 1)]

    def run(job):
        q, pg = job
        return q, pg, search(q, pg)

    with ThreadPoolExecutor(max_workers=5) as ex:
        for q, pg, d in ex.map(run, jobs):
            for p in d.get("place") or []:
                addr = p.get("address") or p.get("new_address") or ""
                if "화성시" not in addr:
                    continue
                dong = dong_of(addr)
                if dong not in DONG_DONGTAN and "동탄" not in addr and "동탄" not in (p.get("name") or ""):
                    continue
                cid = str(p.get("confirmid") or "")
                if not cid:
                    continue
                if cid in pool:
                    if ROOM_Q.search(q):
                        pool[cid]["_rq"] = (pool[cid].get("_rq") or 0) + 1
                    continue
                cat = cat_of(p)
                if not cat:
                    continue
                pool[cid] = {
                    "kakaoId": cid,
                    "name": (p.get("name") or "").strip(),
                    "cat": cat,
                    "sub": (p.get("last_cate_name") or p.get("cate_name_depth2") or "").strip(),
                    "dong": dong,
                    "addr": (p.get("new_address") or addr or "").strip(),
                    "phone": (p.get("tel") or "").strip(),
                    "lat": float(p["lat"]), "lng": float(p["lon"]),
                    "reviewCount": p.get("reviewCount") or 0,
                }
                if ROOM_Q.search(q):
                    pool[cid]["_rq"] = 1
            time.sleep(0.03)
    log(f"· 수집 후보 {len(pool)}곳")
    return pool


def enrich(pool):
    ids = list(pool)

    def one(cid):
        return cid, panel(cid)

    with ThreadPoolExecutor(max_workers=5) as ex:
        for cid, d in ex.map(one, ids):
            p = pool[cid]
            if not d:
                continue
            hours = parse_hours(d)
            if hours:
                p["hours"] = hours
            rv = (d.get("kakaomap_review") or {}).get("score_set") or {}
            if rv.get("average_score"):
                p["rating"] = round(float(rv["average_score"]), 1)
                p["ratingCount"] = int(rv.get("review_count") or p.get("reviewCount") or 0)
            elif p.get("reviewCount"):
                p["ratingCount"] = int(p["reviewCount"])
            tags = ((d.get("place_add_info") or {}).get("tags")) or []
            tags = [str(t).strip() for t in tags if str(t).strip()][:6]
            if tags:
                p["tags"] = tags
            # 카카오 AI 매장 요약(좌석 옵션·제공 서비스) — 룸·단체석 판별에 쓴다
            am = (d.get("place_add_info") or {}).get("ai_mate") or {}
            bits = []
            for x in (am.get("summary") or {}).get("contents") or []:
                bits.append(str(x))
            bs = am.get("bottom_sheet") or {}
            bits.append(str(bs.get("title") or ""))
            for sh in bs.get("sheets") or []:
                bits.append(str(sh.get("title") or ""))
                for it in sh.get("list") or []:
                    bits.append(str(it.get("title") or ""))
                    bits.extend(str(k) for k in (it.get("keywords") or []))
                for kw in sh.get("keywords") or []:
                    bits.append(str(kw))
            p["_am"] = " ".join(b for b in bits if b)
            summ = d.get("summary") or {}
            if not p.get("phone"):
                ph = summ.get("phone_numbers") or []
                if ph:
                    p["phone"] = str(ph[0]).strip()
            addr = ((summ.get("address") or {}).get("disp") or "")
            if addr:
                p["addr"] = addr
                p["dong"] = p.get("dong") or dong_of(addr)
    return pool


QUOTA = {"korean": 34, "meat": 26, "japanese": 18, "chinese": 12,
         "western": 24, "cafe": 36, "kids": 14, "bar": 12}


def finalize(pool):
    items = list(pool.values())
    for p in items:
        hay = (p.get("name") or "") + " " + (p.get("sub") or "") + " " + " ".join(p.get("tags") or [])
        kidsroom = "키즈룸" in hay or "키즈카페" in hay or "키즈" in (p.get("name") or "")
        am = p.get("_am") or ""
        p["_room"] = (not kidsroom) and bool(
            re.search(r"(프라이빗룸|루프탑룸|단독룸|룸식당|룸술집|개별룸|단체룸|단체석|룸\b|룸으로|룸이|룸 있|룸좌석)", am)
            or ROOM_RE.search(hay))
        if p["cat"] == "bar" and not p["_room"]:
            # 룸·단체 태그가 확인된 술집만 남긴다 (연말 모임용)
            p["_drop"] = True
        if not p.get("phone") and (p.get("ratingCount") or 0) < 10:
            p["_drop"] = True
    items = [p for p in items if not p.get("_drop")]
    picked, used = [], set()
    for cat, n in QUOTA.items():
        cand = [p for p in items if p["cat"] == cat]
        cand.sort(key=lambda p: (-(p.get("ratingCount") or 0), p["name"]))
        for p in cand[:n]:
            picked.append(p)
    # 아이랑 갈 만한 곳·룸 있는 곳은 후기 수와 무관하게 추가
    have = {p["kakaoId"] for p in picked}
    rooms = [p for p in items if p.get("_room") and p["kakaoId"] not in have]
    rooms.sort(key=lambda p: (-(p.get("ratingCount") or 0), p["name"]))
    for p in rooms[:28]:
        picked.append(p)
        have.add(p["kakaoId"])
    for p in items:
        if p["kakaoId"] in have:
            continue
        if FAMILY_RE.search(" ".join(p.get("tags") or []) + " " + (p.get("sub") or "")) and (p.get("ratingCount") or 0) >= 5:
            picked.append(p)
            have.add(p["kakaoId"])
    picked.sort(key=lambda p: (0 if (p.get("rating") or p.get("_naver")) else 1,
                                -(p.get("ratingCount") or 0), p["cat"], p["name"]))

    res, seen = [], set()
    for p in picked:
        pid = str(p["kakaoId"])
        if pid in seen:
            continue
        seen.add(pid)
        hay = (p.get("name") or "") + " " + (p.get("sub") or "") + " " + " ".join(p.get("tags") or [])
        item = {
            "id": pid, "name": p["name"], "cat": p["cat"], "sub": p.get("sub") or "",
            "dong": p.get("dong") or "", "addr": p.get("addr") or "",
            "phone": p.get("phone") or "", "lat": p["lat"], "lng": p["lng"],
        }
        if p.get("hours"):
            item["hours"] = p["hours"]
        if p.get("rating"):
            item["rating"] = p["rating"]
        if p.get("ratingCount"):
            item["ratingCount"] = int(p["ratingCount"])
        tags = [t for t in (p.get("tags") or []) if len(t) <= 8][:4]
        if tags:
            item["tags"] = tags
        if p.get("_room"):
            item["room"] = True
        if FAMILY_RE.search(hay) or p["cat"] == "kids":
            item["kids"] = True
        item["map"] = (f"https://map.kakao.com/link/map/{urllib.parse.quote(p['name'])},"
                       f"{p['lat']},{p['lng']}")
        res.append(item)
    return res


def preselect(pool):
    """패널 조회 대상을 업종별 상위 + 룸·모임 질의에서 나온 곳으로 줄인다."""
    items = list(pool.values())
    keep = {}
    for cat, n in QUOTA.items():
        cand = [p for p in items if p["cat"] == cat]
        cand.sort(key=lambda p: (-(p.get("reviewCount") or 0), p["name"]))
        for p in cand[:int(n * 2.2) + 8]:
            keep[p["kakaoId"]] = p
    room = [p for p in items if p.get("_rq")]
    room.sort(key=lambda p: (-(p.get("_rq") or 0), -(p.get("reviewCount") or 0)))
    for p in room[:170]:
        keep[p["kakaoId"]] = p
    log(f"· 패널 조회 대상 {len(keep)}곳 (룸·모임 질의 {min(len(room), 170)}곳 포함)")
    return keep


def main():
    pool = enrich(preselect(collect()))
    items = finalize(pool)
    if len(items) < 90:
        raise RuntimeError(f"수집 결과가 너무 적습니다 ({len(items)}곳)")
    from collections import Counter
    cnt = Counter(x["cat"] for x in items)
    now = datetime.now(KST)
    doc = {
        "updated": now.strftime("%Y-%m-%d"),
        "updatedLabel": f"{now.month}월 {now.day}일 기준",
        "source": f"카카오맵 장소 정보(영업시간·별점·후기) — {now.month}월 {now.day}일 조회",
        "sourceUrl": "https://map.kakao.com/",
        "region": "경기 화성시 동탄1·2신도시",
        "note": ("영업시간·카카오 별점은 카카오맵에 등록된 값, 네이버 별점은 네이버 플레이스에서 확인된 곳만 표시합니다. "
                 "구글 별점은 확인된 곳이 없어 비워 두었습니다. 브레이크타임·라스트오더·휴무는 매장 사정으로 바뀔 수 있으니 "
                 "방문 전에 카카오맵에서 한 번 더 확인하세요."),
        "cats": [
            {"key": "korean", "label": "한식"}, {"key": "meat", "label": "고기·회식"},
            {"key": "japanese", "label": "일식"}, {"key": "chinese", "label": "중식"},
            {"key": "western", "label": "양식·브런치"}, {"key": "cafe", "label": "카페·디저트"},
            {"key": "kids", "label": "아이와 함께"}, {"key": "bar", "label": "룸·술집"},
        ],
        "counts": {"total": len(items), "byCat": dict(cnt),
                   "kids": sum(1 for x in items if x.get("kids")),
                   "room": sum(1 for x in items if x.get("room")),
                   "kakaoRated": sum(1 for x in items if x.get("rating"))},
        "items": items,
    }
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, OUT)
    log(f"· 저장 data/places.json ({os.path.getsize(OUT):,} bytes) · {len(items)}곳 {dict(cnt)}")


if __name__ == "__main__":
    sys.exit(main())
