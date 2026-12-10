#!/usr/bin/env python3
"""동탄 시내·마을버스 노선 수집 (Metro Lens 공개 노선 페이지 = 경기버스정보·TAGO 자료).

노선 페이지에서 기점~종점, 요일별 운행 시간대·계획 배차, 경유 정류장 순서를 읽어
data/buses.json 으로 저장한다. 값이 없는 항목은 비워 둔다(추측 없음).

사용법:
    python3 scripts/fetch_buses_dongtan.py
"""
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, "data", "buses.json")
CACHE = os.path.join(BASE, ".build-cache", "metrolens")
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")

# 동탄역(동측 55399)·동탄1 정류장에 실제로 서는 노선 (Metro Lens 노선 slug)
ROUTES = [
    ("H102", "경기-H102-6061"),
    ("H101", "경기-H101-18844"),
    ("H100", "경기-H100-18077"),
    ("H1", "경기-H1-371"),
    ("H2", "경기-H2-21893"),
    ("200", "경기-200-20906"),
    ("203", "경기-203-6354"),
    ("205", "경기-205-21835"),
    ("701A", "경기-701A-22730"),
    ("1000", "경기-1000-12166"),
    ("19-5", "경기-19-5-A-9541"),
    ("709", "경기-709-20866"),
    ("709-1", "경기-709-1-10353"),
    ("동탄1순환", "경기-동탄1순환-A-18747"),
    ("동탄2순환", "경기-동탄2순환-H-23397"),
    ("동탄역3(출근)", "경기-동탄역3-출근-4310"),
    ("8202", "경기-8202-5717"),
    ("G6010", "경기-G6010-808"),
    ("18", "경기-18-11052"),
    ("24", "경기-24-3578"),
    ("65", "경기-65-9047"),
    ("9", "경기-9-14098"),
    ("7-1A", "경기-7-1A-5288"),
    ("90", "경기-90-4807"),
    ("17", "경기-17-22128"),
]
HEAD_EXTRA = {  # 광역·직행좌석 보강 (기존 상세 카드에 없는 노선)
    "8202": ("direct", "수원역·병점 방면 직행좌석"),
    "G6010": ("direct", "강남 방면 직행좌석"),
}


def log(m):
    print(m, flush=True)


def fetch(slug):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, slug.replace("/", "_") + ".html")
    if os.path.exists(path) and os.path.getsize(path) > 3000:
        return open(path, encoding="utf-8", errors="ignore").read()
    url = "https://metrolens.fyi/route/" + urllib.parse.quote(slug) + "/"
    r = subprocess.run(["curl", "-sSL", "-m", "30", "--compressed", "-A", UA,
                        "-H", "Accept-Language: ko-KR,ko;q=0.9", url],
                       capture_output=True, text=True)
    body = r.stdout or ""
    if len(body) < 3000:
        return None
    with open(path, "w", encoding="utf-8") as f:
        f.write(body)
    return body


def text_of(body):
    t = re.sub(r"<script[\s\S]*?</script>", " ", body)
    t = re.sub(r"<style[\s\S]*?</style>", " ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", html.unescape(t))


def parse(body):
    t = text_of(body)
    out = {}
    m = re.search(r"버스 경유 정류장과 노선 정보\s+(.{2,40}?)에서\s+(.{2,40}?)까지 지나는 정류장이 (\d+)곳", t)
    if m:
        out["from"] = m.group(1).strip()
        out["to"] = m.group(2).strip()
        out["stopTotal"] = int(m.group(3))
    # 요일별 계획 배차
    days = []
    for label, pat in (("평일", r"평일\s*([0-9]{2}:[0-9]{2})[–\-~]([0-9]{2}:[0-9]{2})\s*(\d+분)"),
                       ("토요일", r"토요일\s*([0-9]{2}:[0-9]{2})[–\-~]([0-9]{2}:[0-9]{2})\s*(\d+분)"),
                       ("일요일·공휴일", r"일요일·공휴일\s*([0-9]{2}:[0-9]{2})[–\-~]([0-9]{2}:[0-9]{2})\s*(\d+분)")):
        mm = re.search(pat, t)
        if mm:
            days.append({"day": label, "first": mm.group(1), "last": mm.group(2), "headway": mm.group(3)})
    if days:
        out["days"] = days
    # 정류장 순서: "1 동탄2차고지 55998 상행 2 ..." 패턴
    stops = []
    tail = t[t.rfind("정류장 번호 방향"):] if "정류장 번호 방향" in t else t
    for mm in re.finditer(r"(\d{1,3}) (.{1,40}?) (\d{5}) (상행|하행)", tail):
        name = mm.group(2).strip()
        if not name or name in ("정류장", "노선", "순서"):
            continue
        if not stops or stops[-1] != name:
            stops.append(name)
    out["stops"] = stops[:26]
    return out


def main():
    res = []
    for num, slug in ROUTES:
        body = fetch(slug)
        if not body:
            log(f"· {num}: 페이지 없음 ({slug})")
            continue
        d = parse(body)
        if not d.get("from"):
            log(f"· {num}: 해석 실패")
            continue
        d["num"] = num
        d["slug"] = slug
        d["link"] = "https://metrolens.fyi/route/" + urllib.parse.quote(slug) + "/"
        if num in HEAD_EXTRA:
            d["kind"] = HEAD_EXTRA[num][0]
        res.append(d)
        log(f"· {num}: {d['from']} → {d['to']} · 정류장 {d.get('stopTotal')} · {d.get('days') and d['days'][0]}")
        time.sleep(0.3)
    doc = {
        "updated": time.strftime("%Y-%m-%d"),
        "source": "Metro Lens 노선 정보(경기버스정보·국토교통부 TAGO 자료)",
        "sourceUrl": "https://metrolens.fyi/stop/209099/",
        "routes": res,
    }
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, OUT)
    log(f"· 저장 data/buses.json · {len(res)}개 노선")


if __name__ == "__main__":
    sys.exit(main())
