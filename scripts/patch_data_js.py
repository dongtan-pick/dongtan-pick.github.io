#!/usr/bin/env python3
"""data.js 에 새 데이터(시내·마을버스, 나들이 31곳, 야간·휴일 소아진료, 혜택 31건)를 넣는다.

수집 결과(data/buses.json 등)에서 검증된 값만 옮기고, 설명·태그는 이 스크립트에 적는다.
한 번만 쓰는 빌드 도구이며, 이미 반영된 뒤에 다시 돌려도 중복이 생기지 않게 표시자를 확인한다.
"""
import json
import os
import re

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(BASE, "assets", "data.js")
s = open(P, encoding="utf-8").read()

if "const cityRoutes" in s:
    raise SystemExit("이미 반영됨")

# ── 1. 시내·마을버스 (Metro Lens = 경기버스정보 자료) ──
b = json.load(open(os.path.join(BASE, "data", "buses.json"), encoding="utf-8"))
rows = []
for r in b["routes"]:
    days = ", ".join("{d:'%s',f:'%s',l:'%s',h:'%s'}" % (d["day"], d["first"], d["last"], d["headway"])
                     for d in r.get("days", []))
    stops = [x for x in r.get("stops", []) if "미정차" not in x][:8]
    rows.append("    { num:'%s', from:'%s', to:'%s', stopTotal:%s, days:[%s], stops:[%s], link:'%s' }" % (
        r["num"], r["from"], r["to"], r.get("stopTotal") or 0, days,
        ", ".join("'%s'" % x for x in stops), r["link"]))
city = ("  /* ── 동탄 시내·마을버스 (Metro Lens 노선 정보 = 경기버스정보·TAGO, 2026-12-10 확인) ── */\n"
        "  const cityRoutes = [\n" + ",\n".join(rows) + "\n  ];\n\n")
s = s.replace("  const busTips = [", city + "  const busTips = [", 1)

# ── 2. 나들이 스팟 (카카오맵 장소 정보로 주소·좌표·운영시간 확인) ──
SPOTS = [
    dict(name="주렁주렁 동탄점", cat="kids", age="baby", emoji="🐰",
         addr="경기 화성시 동탄구 동탄대로5길 21 라크몽 B동 4층", lat=37.16689038, lng=127.10519748,
         hours="월~금 11:00~19:00 · 토·일 10:30~20:00",
         tags=["실내동물원", "비오는날", "유아"],
         desc="실내에서 먹이주기 체험을 하는 동물원. 라크몽 4층이라 비 오는 날도 편합니다.",
         info="카카오맵 별점 4.1(후기 145). 화성시 다자녀 우대업소로 둘째 30%·셋째 무료 혜택이 있습니다(방문 전 매장 확인)."),
    dict(name="동탄복합문화센터", cat="indoor", age="all", emoji="🎭",
         addr="경기 화성시 동탄구 노작로 134", lat=37.20079028, lng=127.07499233,
         hours="매일 10:00~17:00 (카카오맵 안내)",
         tags=["공연", "전시", "비오는날"],
         desc="반석아트홀·전시실·도서관이 한 건물에 모여 있습니다. 겨울 주말 아이와 시간 보내기 좋습니다.",
         info="공연 시각은 공연별로 다릅니다. 12월 반석아트홀 일정은 아래 행사 목록을 보세요."),
    dict(name="화성동탄중앙도서관", cat="indoor", age="all", emoji="📚",
         addr="경기 화성시 동탄구 동탄중앙로 120", lat=37.19606642, lng=127.06999569,
         hours="월 휴무 · 화~금 09:00~22:00 · 토·일 09:00~18:00",
         tags=["도서관", "어린이자료실", "비오는날"],
         desc="동탄1 한가운데 있는 국공립 도서관. 어린이자료실과 열람실이 넓습니다.",
         info="월요일 휴관입니다. 주말에는 어린이자료실 좌석이 일찍 차니 오전에 가세요."),
    dict(name="동탄센트럴파크", cat="park", age="all", emoji="🌳",
         addr="경기 화성시 동탄구 반송동 59", lat=37.20415264, lng=127.06326689,
         hours="상시 개방",
         tags=["잔디광장", "산책", "자전거"],
         desc="동탄1 중심의 큰 근린공원. 잔디광장과 산책로가 이어져 공놀이·자전거 연습에 좋습니다.",
         info="카카오맵 별점 4.4(후기 45). 그늘이 적어 여름 한낮보다 아침·저녁이 낫습니다."),
    dict(name="화성시우리꽃식물원", cat="indoor", age="baby", emoji="🌺",
         addr="경기 화성시 만세구 팔탄면 3.1만세로 777-17", lat=37.11543315, lng=126.88287177,
         hours="월 휴무 · 화~일 09:00~17:00",
         tags=["온실", "비오는날", "산책"],
         desc="사계절 온실과 야외 정원. 겨울에도 초록을 볼 수 있어 유아와 걷기 좋습니다.",
         info="동탄에서 차로 20분 안팎. 입장료와 휴관은 방문 전 화성시 안내로 확인하세요."),
    dict(name="제부도", cat="nature", age="kid", emoji="🌊",
         addr="경기 화성시 만세구 서신면 제부리", lat=37.1722092, lng=126.62402279,
         hours="상시 (물때 확인)",
         tags=["바다", "갯벌", "드라이브"],
         desc="물이 빠지면 갯벌이 열리는 섬. 아이와 조개 줍기·갯벌 체험을 하기 좋습니다.",
         info="물때표를 보고 가야 합니다. 차량 통행은 물이 빠진 시간에만 가능합니다."),
    dict(name="전곡항", cat="nature", age="kid", emoji="⛵",
         addr="경기 화성시 만세구 서신면 전곡리", lat=37.18762234, lng=126.65043949,
         hours="상시 개방",
         tags=["바다", "요트", "산책"],
         desc="요트 계류장과 방파제 산책로. 바람 쐬며 걷기 좋은 항구입니다.",
         info="카카오맵 별점 4.1(후기 24). 겨울에는 바람이 강해 방한 준비가 필요합니다."),
    dict(name="궁평항", cat="nature", age="all", emoji="🐟",
         addr="경기 화성시 만세구 서신면 궁평리 713", lat=37.11541343, lng=126.68072309,
         hours="상시 개방",
         tags=["바다", "회", "낚시"],
         desc="횟집과 낚시 좌대가 모인 항구. 아이와 바다 구경하고 회 한 끼 하기 좋습니다.",
         info="주말 점심시간에는 식당 대기가 깁니다. 주차장이 넓습니다."),
    dict(name="국립농업박물관", cat="indoor", age="kid", emoji="🌾",
         addr="경기 수원시 권선구 수인로 154", lat=37.27616535, lng=126.98213978,
         hours="월 휴무 · 화~일 10:00~18:00",
         tags=["박물관", "체험", "비오는날"],
         desc="농업과 식량 이야기를 아이 눈높이로 풀어 놓은 국립 박물관. 실내 위주라 겨울에도 좋습니다.",
         info="카카오맵 별점 4.6(후기 62). 동탄에서 차로 30분 안팎입니다."),
    dict(name="경기도어린이박물관", cat="indoor", age="kid", emoji="🧩",
         addr="경기 용인시 기흥구 상갈로 6", lat=37.267365, lng=127.1096652,
         hours="월 휴무 · 화~일 10:00~17:30 (브레이크 13:30~14:00)",
         tags=["체험", "박물관", "비오는날"],
         desc="손으로 만지고 움직이는 체험형 어린이 박물관. 경기도박물관과 같은 자리입니다.",
         info="카카오맵 별점 4.5(후기 51). 입장 마감이 이르니 오전 방문이 낫습니다."),
    dict(name="아쿠아플라넷 광교", cat="indoor", age="kid", emoji="🐠",
         addr="경기 수원시 영통구 광교호수공원로 300 갤러리아광교 지하1층", lat=37.28439948, lng=127.05846363,
         hours="매일 10:30~19:30",
         tags=["아쿠아리움", "비오는날", "유아"],
         desc="갤러리아광교 지하 대형 아쿠아리움. 비 오는 날·겨울 실내 나들이로 인기입니다.",
         info="카카오맵 별점 4.1(후기 123). 주말 오후보다 오전이 한산합니다."),
    dict(name="광교호수공원", cat="park", age="all", emoji="🏞️",
         addr="경기 수원시 영통구 하동 1020", lat=37.28422019, lng=127.06692545,
         hours="상시 개방",
         tags=["호수", "산책", "자전거"],
         desc="호수 둘레 산책로와 잔디마당. 유아차·자전거로 돌기 좋습니다.",
         info="카카오맵 별점 4.6(후기 259). 주차장이 공원 곳곳에 나뉘어 있습니다."),
    dict(name="스타필드 수원", cat="indoor", age="all", emoji="🛍️",
         addr="경기 수원시 장안구 수성로 175", lat=37.2874825, lng=126.99083737,
         hours="매일 10:00~22:00",
         tags=["실내", "쇼핑", "비오는날"],
         desc="실내 쇼핑몰. 아쿠아리움·키즈 시설·식당가가 한 건물에 있어 겨울 주말에 편합니다.",
         info="카카오맵 별점 3.9(후기 773). 주말 오후 주차장이 붐비니 오전 도착을 권합니다."),
    dict(name="에버랜드", cat="kids", age="kid", emoji="🎢",
         addr="경기 용인시 처인구 포곡읍 에버랜드로 199", lat=37.29310112, lng=127.2021983,
         hours="매일 10:00~22:00 (카카오맵 안내)",
         tags=["테마파크", "겨울축제", "초등"],
         desc="국내 최대 테마파크. 12월은 겨울 축제 시즌으로 야간 조명이 켜집니다.",
         info="카카오맵 별점 4.4(후기 1,271). 운영시간과 퍼레이드 시각은 날짜별로 달라 공식 앱에서 확인하세요."),
    dict(name="한국민속촌", cat="history", age="kid", emoji="🏯",
         addr="경기 용인시 기흥구 민속촌로 90", lat=37.25961523, lng=127.11980072,
         hours="월~목 10:00~19:00 · 금~일 10:00~20:00",
         tags=["전통", "체험", "초등"],
         desc="옛 마을과 전통 공연·체험. 아이와 사극 놀이하듯 돌아보기 좋습니다.",
         info="카카오맵 별점 3.9(후기 493). 겨울에는 해가 일찍 져 오후 일정을 앞당기는 게 좋습니다."),
    dict(name="수원화성", cat="history", age="kid", emoji="🏰",
         addr="경기 수원시 장안구 영화동 320-2", lat=37.28695696, lng=127.01179574,
         hours="상시 개방",
         tags=["성곽", "산책", "초등"],
         desc="성곽 길을 따라 걷는 코스. 아이와 걸으며 역사 이야기하기 좋습니다.",
         info="카카오맵 별점 4.7(후기 373). 유아차는 일부 구간만 다닐 수 있습니다."),
    dict(name="화성행궁", cat="history", age="all", emoji="🏛️",
         addr="경기 수원시 팔달구 정조로 825", lat=37.2819145, lng=127.01404119,
         hours="매일 09:00~18:00",
         tags=["고궁", "야행", "수원"],
         desc="정조가 머물던 행궁. 수원화성과 붙어 있어 함께 걷기 좋습니다.",
         info="카카오맵 별점 4.6(후기 252). 관람료·야간개장은 수원시 안내를 확인하세요."),
    dict(name="경기도박물관", cat="indoor", age="kid", emoji="🏺",
         addr="경기 용인시 기흥구 상갈로 6", lat=37.26818768, lng=127.10865285,
         hours="월 휴무 · 화~일 10:00~18:00",
         tags=["박물관", "비오는날", "초등"],
         desc="경기도의 역사와 생활사를 담은 박물관. 어린이박물관과 이어서 보기 좋습니다.",
         info="카카오맵 별점 4.3(후기 20). 월요일 휴관입니다."),
    dict(name="물향기수목원", cat="nature", age="baby", emoji="🌿",
         addr="경기 오산시 청학로 211", lat=37.1663085, lng=127.0595311,
         hours="월 휴무 · 화~일 09:00~17:00",
         tags=["수목원", "유아", "산책"],
         desc="오산의 수목원. 완만한 산책로와 숲속 놀이터가 있어 유아와 걷기 좋습니다.",
         info="카카오맵 별점 4.3(후기 187). 동탄에서 차로 15~20분. 입장료·휴관은 오산시 안내 확인."),
    dict(name="독산성·세마대", cat="history", age="kid", emoji="⛰️",
         addr="경기 오산시 지곶동 162-1", lat=37.18241635, lng=127.02045528,
         hours="상시 개방",
         tags=["산성", "가벼운 등산", "초등"],
         desc="낮은 산성길. 아이와 30분 남짓 오르면 오산·동탄이 내려다보입니다.",
         info="카카오맵 별점 4.7(후기 41). 흙길·돌계단이 섞여 있어 운동화를 신으세요."),
    dict(name="매향리 평화생태공원", cat="nature", age="all", emoji="🕊️",
         addr="경기 화성시 만세구 우정읍 고온리안길 24-11", lat=37.0436404, lng=126.7556768,
         hours="상시 개방",
         tags=["바다", "습지", "드라이브"],
         desc="옛 사격장 자리를 되살린 생태공원. 넓은 갯벌과 산책로가 이어집니다.",
         info="카카오맵 별점 4.6(후기 28). 동탄에서 차로 30분 넘게 걸립니다."),
    dict(name="기흥호수공원", cat="park", age="all", emoji="🌅",
         addr="경기 용인시 기흥구 하갈동 127", lat=37.25408853, lng=127.09570463,
         hours="상시 개방",
         tags=["호수", "산책", "자전거"],
         desc="호수를 한 바퀴 도는 산책로. 자전거·유아차로 돌기 좋습니다.",
         info="카카오맵 별점 4.0(후기 56). 둘레가 길어 아이 자전거가 있으면 편합니다."),
    dict(name="국립과천과학관", cat="indoor", age="kid", emoji="🔬",
         addr="경기 과천시 상하벌로 110", lat=37.43807677, lng=127.00584756,
         hours="월 휴무 · 화~일 09:30~17:30",
         tags=["과학관", "체험", "비오는날"],
         desc="몸으로 만지는 과학관. 초등 아이와 하루를 보내기 좋습니다.",
         info="카카오맵 별점 4.5(후기 137). 동탄에서 차로 40분 안팎이라 주말 오전 출발을 권합니다."),
    dict(name="화성시육아종합지원센터", cat="indoor", age="baby", emoji="🧸",
         addr="경기 화성시 효행구 봉담읍 와우안길 17", lat=37.20952815, lng=126.9797199,
         hours="월~금 09:00~18:00 (브레이크 12:00~13:00)",
         tags=["장난감도서관", "유아", "육아지원"],
         desc="장난감도서관과 부모 교육, 돌봄 상담을 하는 육아 지원 시설. 아이와 실내에서 놀기 좋습니다.",
         info="주말·공휴일 휴관. 프로그램마다 신청 기간이 따로 있어 센터 안내를 확인하세요."),
]


def js_str(x):
    return "'" + str(x).replace("\\", "\\\\").replace("'", "’") + "'"


blocks = []
for sp in SPOTS:
    blocks.append(
        "    {\n"
        "      name: %s, cat: %s, age: %s, emoji: %s,\n"
        "      addr: %s,\n"
        "      lat: %s, lng: %s,\n"
        "      hours: %s,\n"
        "      tags: [%s],\n"
        "      desc: %s,\n"
        "      info: %s\n"
        "    }" % (
            js_str(sp["name"]), js_str(sp["cat"]), js_str(sp["age"]), js_str(sp["emoji"]),
            js_str(sp["addr"]), sp["lat"], sp["lng"], js_str(sp["hours"]),
            ", ".join(js_str(t) for t in sp["tags"]), js_str(sp["desc"]), js_str(sp["info"])))

spot_txt = ",\n" + ",\n".join(blocks) + "\n  ];\n\n"
anchor = "      info: '유네스코 세계유산 조선왕릉입니다. 동절기에는 입장이 일찍 마감하니 출발 전에 운영 시간을 확인하세요.'\n    }\n  ];\n"
assert anchor in s
s = s.replace(anchor, anchor.rstrip("  ];\n") + spot_txt, 1)

# ── 3. 야간·휴일 소아진료 (화성시 보건소 의료기관 안내, 2026-12 확인) ──
CLINICS = """  /* ── 야간·휴일 소아진료 (화성특례시 보건소 의료기관 안내 기준) ── */
  const clinics = [
    {
      name: '동탄성모병원', kind: '달빛어린이병원', emoji: '🌙',
      addr: '화성시 동탄구 동탄순환대로 127-10, 6~7층', phone: '031-375-1122',
      lat: 37.16739764, lng: 127.10725524,
      hours: '365일 09:00~23:00',
      note: '내과·소아청소년과·이비인후과·피부과. 종합병원이라 검사·입원 연계가 됩니다.'
    },
    {
      name: '베스트아이들병원', kind: '달빛어린이병원', emoji: '🌙',
      addr: '화성시 동탄구 동탄지성로 20', phone: '031-652-8000',
      lat: 37.20527554, lng: 127.07238333,
      hours: '365일 08:30~23:00',
      note: '소아청소년과 전문. 동탄1 반송동 쪽에서 가장 늦게까지 봅니다.'
    },
    {
      name: '센트럴아동병원', kind: '달빛어린이병원', emoji: '🌙',
      addr: '화성시 동탄구 동탄지성로 17', phone: '031-8060-5000',
      lat: 37.20477309, lng: 127.07181848,
      hours: '월·화·수·금 09:00~21:00 · 목 09:00~23:00 · 토·일·공휴일 09:00~18:00',
      note: '소아청소년과. 주말·공휴일은 18시에 문을 닫으니 늦은 밤엔 위 두 곳으로 가세요.'
    },
    {
      name: '화성이엠365의원', kind: '소아 야간·휴일 진료기관', emoji: '🏥',
      addr: '화성시 효행구 봉담읍 상리중심상가길 28-8, 5층', phone: '031-293-0911',
      lat: 37.22623482, lng: 126.94618538,
      hours: '365일 09:00~21:00',
      note: '봉담·효행구 쪽 야간 진료. 동탄 서쪽에서 가깝습니다.'
    },
    {
      name: '아이언소아청소년과의원', kind: '소아 야간·휴일 진료기관', emoji: '🏥',
      addr: '화성시 병점구 병점노을4로 5, 4층', phone: '031-831-3692',
      lat: 37.20488136, lng: 127.02922083,
      hours: '평일 18:00~21:00 · 주말·공휴일 10:00~18:00',
      note: '평일 낮에는 진료하지 않고 저녁·주말만 봅니다. 방문 전 전화 확인.'
    },
    {
      name: '웰봄비에프소아청소년과의원', kind: '소아 야간·휴일 진료기관', emoji: '🏥',
      addr: '화성시 효행구 봉담읍 와우로 24 도원프라자 A동 4층', phone: '031-278-8833',
      lat: 37.21449062, lng: 126.96901568,
      hours: '평일 18:30~21:00 · 주말·공휴일 09:00~15:00',
      note: '봉담 쪽 주말 오전 진료. 동탄 남부에서 차로 15분 안팎.'
    },
    {
      name: '한림대학교동탄성심병원 (권역응급의료센터)', kind: '응급실', emoji: '🚑',
      addr: '화성시 동탄구 큰재봉길 7', phone: '1522-2500',
      lat: 37.21664369, lng: 127.0800036,
      hours: '응급실 24시간',
      note: '경련·호흡곤란·고열 40도 이상처럼 응급 상황이면 달빛어린이병원 대신 여기로. 119 신고도 가능합니다.'
    }
  ];

"""
s = s.replace("  /* ── 생활·혜택 ── */", CLINICS + "  /* ── 생활·혜택 ── */", 1)

# ── 4. 혜택 (2026-12 기준 공식 출처 확인) ──
start = s.index("  /* ── 생활·혜택 ── */")
end = s.index("  const sources = [")
BEN = open(os.path.join(BASE, "scripts", "benefits.js.txt"), encoding="utf-8").read()
s = s[:start] + BEN + s[end:]

# ── 5. 출처·반환값 ──
s = s.replace(
    "    { label: '보건복지부 — 2026년 부모급여', url: 'https://www.korea.kr/news/policyNewsView.do?newsId=148957936' }\n  ];",
    "    { label: '보건복지부 — 2026년 부모급여', url: 'https://www.korea.kr/news/policyNewsView.do?newsId=148957936' },\n"
    "    { label: '화성특례시 보건소 — 의료기관·약국 안내(달빛어린이병원)', url: 'https://www.hscity.go.kr/health/user/bbs/BD_selectBbsList.do?q_bbsCode=1006&q_clCode=2' },\n"
    "    { label: '화성특례시 — 출산지원금 안내', url: 'https://hsikium.hscity.go.kr/contents/content1.jsp?seq=56' },\n"
    "    { label: '화성특례시 보건소 — 난임부부 시술비 지원', url: 'https://www.hscity.go.kr/health/business/region/motherchild/motherchild02.jsp' },\n"
    "    { label: '화성특례시 보건소 — 임산부 영양제·검사 지원', url: 'https://www.hscity.go.kr/health/business/region/motherchild/motherchild09.jsp' },\n"
    "    { label: '경기도 — The 경기패스 안내', url: 'https://gnews.gg.go.kr/news/news_detail.do?newsType=N&number=202506040933552132C052&s_code=C401' },\n"
    "    { label: '경기도 산후조리비 지원 (시·군 안내)', url: 'https://www.suwon.go.kr/sw-www/deptHome/dep_welfare/welfare14/welfare14-01/welfare14-01-14.jsp' },\n"
    "    { label: '아이돌봄서비스 — 2026년 이용요금·정부지원', url: 'https://www.idolbom.go.kr/front/srvcGuide' },\n"
    "    { label: '국세청 — 2025년 귀속 근로·자녀장려금', url: 'https://nts.go.kr/nts/na/ntt/selectNttInfo.do?nttSn=1350768' },\n"
    "    { label: '고용노동부 — 국민내일배움카드 운영규정', url: 'https://www.law.go.kr/admRulInfoR.do?admRulSeq=2100000279150&chrClsCd=010201' },\n"
    "    { label: '금융위원회 — 청년미래적금 2차 모집 (2026-09-16)', url: 'https://fsc.go.kr/no010101/87726' },\n"
    "    { label: '대한민국 정책브리핑 — 아동수당 9세 미만 확대', url: 'https://www.korea.kr/news/policyNewsView.do?newsId=148963446' },\n"
    "    { label: 'Metro Lens — 동탄역 정류장·노선 정보(경기버스정보)', url: 'https://metrolens.fyi/stop/209099/' },\n"
    "    { label: '무공해차 통합누리집 — 전기차 충전소 안내', url: 'https://www.ev.or.kr/' }\n  ];", 1)

s = s.replace(
    "  return { CHECKED, gtx, ktx, transfer, transferBuses, routes, extraRoutes, busTips, spots, events, benefits, sources };",
    "  return { CHECKED, gtx, ktx, transfer, transferBuses, routes, extraRoutes, cityRoutes, busTips,\n"
    "           spots, clinics, events, benefits, sources };", 1)

open(P, "w", encoding="utf-8").write(s)
print("data.js 갱신 완료", len(s), "bytes")
