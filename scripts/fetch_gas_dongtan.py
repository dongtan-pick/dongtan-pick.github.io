#!/usr/bin/env python3
"""동탄픽 주유소 유가 수집 (한국석유공사 오피넷 공시).

경기도 화성시(동탄1·2신도시 포함) 주유소·LPG 충전소를 한 번에 조회해
data/gas.json 으로 저장한다. 실제 신고가만 쓰고, 없는 유종은 비워 둔다.

사용법:
    python3 scripts/fetch_gas_dongtan.py            # data/gas.json 갱신
    python3 scripts/fetch_gas_dongtan.py --dry-run  # 저장 없이 확인
"""
import json
import os
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import opinet as G  # noqa: E402

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, "data", "gas.json")
KST = timezone(timedelta(hours=9))

# 화성특례시 행정구(2026년 기준) + 읍·면
GUS = [("동탄구", "dongtan"), ("효행구", "hyohaeng"), ("병점구", "byeongjeom"), ("만세구", "manse")]


def log(m):
    print(m, flush=True)


def gu_of(addr):
    for gu, key in GUS:
        if gu in addr:
            return gu, key
    # 구가 붙지 않은 읍·면 주소
    return "읍·면", "eupmyeon"


def dong_of(addr):
    """법정동/읍/면 이름 (화성시 뒤 첫 토큰)."""
    parts = addr.split()
    for i, t in enumerate(parts):
        if t in ("화성시",):
            for nxt in parts[i + 1:]:
                if nxt.endswith(("읍", "면", "동")) and not nxt.endswith("구"):
                    return nxt
    return ""


def build():
    now = datetime.now(KST)
    G.SIDO_NM, G.SIGUNGU_NM, G.SIDO_CD, G.SIGUN_CD = "경기도", "화성시", "02", "0213"
    sess = G.login()
    log("· 오피넷 세션 확인")
    st = G.parse(G.search(sess, "os_btn", ""), "station")
    lp = G.parse(G.search(sess, "lpg_btn", "Y"), "lpg")
    log(f"· 화성시 주유소 {len(st)}곳 · LPG 충전소 {len(lp)}곳")

    items, by_id = [], {}
    for rec in st + lp:
        rid = rec["id"] or (rec["name"] + rec["addr"])
        if rid in by_id:
            prev = by_id[rid]
            prev["prices"].update(rec["prices"])
            prev["dates"].update(rec["dates"])
            prev["lpgStation"] = True
            continue
        label, bkey = G.BRANDS.get(rec["brand_raw"], (rec["brand_raw"] or "기타", "etc"))
        gu, gu_key = gu_of(rec["addr"])
        item = {
            "id": rid, "name": rec["name"], "brand": label, "brandKey": bkey,
            "gu": gu, "guKey": gu_key, "dong": dong_of(rec["addr"]), "addr": rec["addr"],
            "phone": rec["phone"], "self": rec["self"], "kind": rec["kind"],
            "lat": rec["lat"], "lng": rec["lng"], "prices": rec["prices"],
            "dates": rec["dates"], "lpgStation": False,
        }
        by_id[rid] = item
        items.append(item)
    if len(items) < 40:
        raise RuntimeError(f"수집 결과가 너무 적습니다 ({len(items)}곳) — 오피넷 지역 코드 확인 필요")

    # 동탄구(동탄1·2) 먼저, 그 안에서는 휘발유 싼 순
    items.sort(key=lambda x: (x["guKey"] != "dongtan", x["prices"].get("gasoline", 9999), x["name"]))

    counts = {
        "total": len(items),
        "station": sum(1 for x in items if x["kind"] == "station"),
        "lpg": sum(1 for x in items if x["kind"] == "lpg"),
        "lpgPriced": sum(1 for x in items if "lpg" in x["prices"]),
        "byGu": {g: sum(1 for x in items if x["gu"] == g) for g, _ in GUS},
        "byProduct": {},
    }
    counts["byGu"]["읍·면"] = sum(1 for x in items if x["gu"] == "읍·면")
    lowest = {}
    for p in G.PRODUCTS:
        have = [x for x in items if p["key"] in x["prices"]]
        counts["byProduct"][p["key"]] = len(have)
        if have:
            top = sorted(have, key=lambda x: (x["prices"][p["key"]], x["name"]))[0]
            lowest[p["key"]] = {
                "id": top["id"], "name": top["name"], "brand": top["brand"], "gu": top["gu"],
                "dong": top["dong"], "price": top["prices"][p["key"]],
                "date": top["dates"].get(p["key"], ""),
            }
    # 동탄구 안에서만 따로 최저가 (화면 상단 카드용)
    dongtan = [x for x in items if x["guKey"] == "dongtan" and "gasoline" in x["prices"]]
    if dongtan:
        top = sorted(dongtan, key=lambda x: x["prices"]["gasoline"])[0]
        lowest["gasolineDongtan"] = {
            "id": top["id"], "name": top["name"], "brand": top["brand"], "dong": top["dong"],
            "price": top["prices"]["gasoline"], "date": top["dates"].get("gasoline", ""),
        }

    fresh = sorted({d for x in items for d in x["dates"].values()})
    return {
        "updated": now.strftime("%Y-%m-%d"),
        "updatedLabel": f"{now.month}월 {now.day}일 {now:%H:%M}",
        "checkedAt": now.isoformat(timespec="seconds"),
        "source": f"한국석유공사 오피넷(www.opinet.co.kr) 지역별 주유소·충전소 가격 — {now.month}월 {now.day}일 {now:%H:%M} 조회",
        "sourceUrl": "https://www.opinet.co.kr/searRgSelect.do",
        "region": "경기 화성시(동탄1·2신도시 포함)",
        "note": ("가격은 각 주유소가 오피넷에 마지막으로 신고한 값입니다(카드에 신고일 표시). "
                 "고급휘발유·LPG를 팔지 않는 곳은 해당 가격이 없습니다."),
        "products": [{"key": p["key"], "label": p["label"], "emoji": p["emoji"]} for p in G.PRODUCTS],
        "gus": [{"key": k, "label": n} for n, k in GUS] + [{"key": "eupmyeon", "label": "읍·면"}],
        "counts": counts, "lowest": lowest, "priceDates": fresh, "items": items,
    }


if __name__ == "__main__":
    data = build()
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    if "--dry-run" in sys.argv:
        print(payload[:600] + " …")
    else:
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        tmp = OUT + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(payload)
        os.replace(tmp, OUT)
        log(f"· 저장 data/gas.json ({os.path.getsize(OUT):,} bytes)")
    for p in G.PRODUCTS:
        lo = data["lowest"].get(p["key"])
        if lo:
            log(f"  {p['label']:<6} 최저 {lo['price']:,}원/L · {lo['name']} ({lo['gu']}) · {data['counts']['byProduct'][p['key']]}곳")
