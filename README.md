# 동탄픽 (dongtan-pick)

동탄1·2신도시에 사는 젊은 맞벌이·육아 가정과 서울 출퇴근 직장인을 위한 생활정보 페이지입니다.
동탄 맛집·카페 182곳(룸·모임 11곳 포함), 아이와 갈 나들이 31곳, 야간·휴일 소아진료 7곳,
화성·경기·정부 혜택 31건, 화성 주유소 248곳 가격, 전기차 충전소 1,021곳, 광역·시내·마을버스 33개 노선,
GTX-A·동탄역 KTX 시각과 요금, 쿠팡 핫딜을 한 화면에 담았습니다. 정적 파일만으로 돌아갑니다.

- 확인 기준일: 2026-12-10
- 공개 주소에 개인 이름·아이디가 드러나지 않도록 조직 계정과 조직 noreply 작성자를 씁니다.

## 구조

```
index.html                화면 뼈대 (탭 6개: 홈 / 출퇴근·주유 / 맛집·카페 / 핫딜 / 나들이 / 혜택)
assets/style.css          디자인 토큰·레이아웃 (라이트/다크, 390px 모바일 퍼스트, 720px+ 데스크톱)
assets/data.js            검증 데이터 (GTX 시간표·요금, KTX, 광역버스, 시내·마을버스 25개, 나들이 31곳,
                          야간·휴일 소아진료 7곳, 행사, 혜택 31건, 출처)
data/places.json          동탄 맛집·카페 182곳 (카카오맵 별점·영업시간, 네이버 별점 67곳, 구글 별점 160곳,
                          전화번호 180곳)
data/gas.json             화성시 주유소·LPG 248곳 가격 (오피넷)
data/ev.json              화성시 전기차 충전소 1,021곳 (카카오맵=환경공단 자료)
data/buses.json           Metro Lens(경기버스정보·TAGO)에서 받은 시내·마을버스 원본
scripts/                  수집·검증 스크립트 (fetch_places_dongtan.py 등, 재수집용)
assets/app.js             렌더링·검색·필터·지도·집계·PWA 설치 안내
assets/leaflet/           Leaflet 1.9.4 + 마커 이미지 (CDN 의존 없이 동작)
assets/icon-192.png        PWA 아이콘 192
assets/icon-512.png        PWA 아이콘 512
manifest.webmanifest       PWA 매니페스트
sw.js                      서비스워커 (fetch no-op — 설치 조건만 충족)
```

## 화면

- **홈**: GTX-A 요약 + 지금 다음 열차 + 담은 것 요약(맛집 182·나들이 31·주유소 최저가·충전소 1,021)
  + 아이 아플 때(달빛어린이병원) + 오늘의 동탄 TOP 3 + 주말·혜택 바로가기.
  히어로와 담은 것 요약 4칸은 누르면 해당 탭으로 들어갑니다(맛집→맛집·카페, 나들이→나들이,
  주유소·충전소→출퇴근·주유의 주유소·충전소 서브탭, 충전소는 충전소 구역까지 스크롤).
- **출퇴근·주유**: 맨 위 서브탭 2개 — **🚆 출퇴근**(GTX-A 첫차/막차·요금표·전체 시각표, 동탄역 KTX(옛 SRT),
  환승 팁, 버스 33개 노선: 광역 9 + 시내·마을 24, 방면 필터·검색·지도)와
  **⛽ 주유소·충전소**(화성 주유소 최저가 248곳 구·유종·브랜드(SK·GS·S-OIL·HD현대·알뜰·기타) 필터,
  기준 위치(동탄역 기본 / `📍 내 위치` GPS)로부터의 직선거리 `3·5·10km 이내` 필터, 카드마다 거리 표시,
  정렬 `가격 낮은순`·`거리 가까운순`, 전기차 충전소 1,021곳 동탄권·급속 필터).
  서브탭은 주소(`#commute`, `#commute?sub=gas`, `#gas`)로도 열립니다.
- **맛집·카페**: 182곳. 카테고리 6종(한식·고기·회식·일식·중식·양식·브런치·카페·디저트) + 보조 필터
  `🚪 룸·모임`(룸·술집 포함 11곳), `👶 아이랑`(키즈카페·아이 동반 24곳), `🟢 지금 영업 중`(한국 시간 기준
  영업시간·브레이크·휴무를 파싱해 현재 영업 중인 곳만, 개수 표시), 정렬(추천순=3사 별점 평균 × log10(리뷰수+10), ⭐ 별점순, 💬 리뷰 많은순), 검색, 카카오/네이버/구글 별점 아이콘 +
  후기 수, 카드마다 영업 중/브레이크/영업 종료 배지, 영업시간·브레이크타임, 전화·지도 보기
- **핫딜**: 쿠팡 스타일 검색바(검색어 복사 + 쿠팡 이동), `cheongju-pick.github.io/data/deals.json` 로드,
  카테고리 필터
- **나들이**: 31곳. 전체·실내·비오는날·유아·아기·초등·체험·공원·산책·바다·자연·역사·숲길·놀이·동물 필터,
  `🟢 지금 문 연 곳` 토글(한국 시간 기준 운영시간·휴관을 파싱해 판정, 카테고리 필터와 조합, 카드마다
  운영 중/상시 개방/브레이크/운영 종료/휴관 배지),
  2026년 12월 화성 행사·전시 8건
- **혜택**: 야간·휴일 소아진료 7곳(달빛어린이병원 3·소아 야간휴일 2·365의원·응급실) + 혜택 31건
  (화성·동탄 13 / 경기도 3 / 정부·전국 15, 출산·육아·교통·생활 필터)

## 데이터 출처

`index.html` 하단 "자료 출처와 기준일"에 원문 링크 16개를 그대로 노출합니다.
주요 원문:

- GTX-A 운영사 시간표·자주묻는질문, GTX-A 요금표(2024-12-28~)
- 국토교통부 코레일·에스알 통합 보도자료(2026-08-31), 동탄역 KTX 시간표(2026-12-06 갱신)
- 경기버스정보 광역급행버스 노선현황, 노선별 첫차·막차·배차(2026-12-03 기준)
- 화성특례시 동탄호수공원 루나쇼 일정, 화성시문화관광재단 문화캘린더
- 화성특례시 희망화성지역화폐 안내·코리요 그랜드 페스티벌 보도자료, 화성아이사랑키움 다자녀 지원
- 보건복지부 아동수당·2026년 부모급여, 아이돌봄서비스 2026년 이용요금
- 화성특례시 보건소 의료기관 안내(달빛어린이병원 3곳·소아 야간휴일 진료기관), 난임 시술비·임산부 영양제
- 경기도 The 경기패스, 경기도 산후조리비
- 한국석유공사 오피넷(주유소 가격), 카카오맵 장소 정보(맛집·충전소), Metro Lens(경기버스정보·TAGO)

## 집계 (Abacus)

`?notrack`이 붙거나 `localhost`·`127.0.0.1`(또는 `file://`)로 열면 아무것도 보내지 않습니다.
네임스페이스는 `dongtan-pick.github.io`이고 키는 아래 형태입니다.

| 시점 | 키 |
| --- | --- |
| 방문 | `total`, `day-YYYY-MM-DD` |
| 순 방문자 | `uv-YYYY-MM-DD` (localStorage로 하루 1회) |
| 핫딜 탭 열기 | `deals-tab-YYYY-MM-DD` |
| 핫딜 카드 클릭 | `deals-click-YYYY-MM-DD` |
| 쿠팡 이동 | `coupang-go-YYYY-MM-DD` |
| 지도 열기 | `map-click-YYYY-MM-DD` |

## 로컬 미리보기·검증

```bash
cd repos/dongtan-pick
python3 -m http.server 8765 --bind 127.0.0.1
# 다른 터미널에서
python3 research/dongtan-pick/check.py      # 렌더링 점검 + browser/dongtan-pick-preview/ 스크린샷
```

검증(2026-12-10, 라이브 페이지): 390px·360px·1280px에서 6개 탭 가로 넘침 0(문서 scrollWidth = 뷰포트),
탭 글자 폭 ≤ 칸 폭(360px에서 최대 44/58px), 탭 전환·hashchange·`#commute?sub=gas` 진입,
맛집 182곳·룸·모임/아이랑/지금 영업 중 필터·정렬(별점·리뷰), 구글·네이버 별점과 전화 버튼, 주유소 248곳·구/유종 필터,
충전소 1,021곳·동탄권/급속 필터, 나들이 31곳 필터, 혜택 31건 필터, 홈 요약 카드→탭 이동,
스모크 테스트(scripts/smoke_app.py).

## 데이터 다시 받기

```bash
python3 scripts/fetch_gas_dongtan.py        # 오피넷 화성시 주유소 가격
python3 scripts/fetch_ev_dongtan.py         # 카카오맵 전기차 충전소
python3 scripts/fetch_places_dongtan.py     # 카카오맵 맛집·카페 (별점·영업시간·룸 태그)
python3 scripts/fetch_naver_places.py run --limit 60   # 네이버 별점 (이어서)
python3 scripts/fetch_naver_places.py apply
python3 scripts/fetch_google_ratings.py run            # 구글 평점·리뷰 수 (이어서)
python3 scripts/fetch_google_ratings.py apply
python3 scripts/fetch_naver_phone.py run               # 전화번호 빈 가게만 네이버 플레이스에서
python3 scripts/fetch_naver_phone.py apply
python3 scripts/fetch_buses_dongtan.py      # Metro Lens 시내·마을버스
python3 scripts/smoke_app.py                # data.js·app.js 스모크 검증
```

수집 스크립트는 `.build-cache/`에 원본 응답을 캐시합니다(저장소에는 올리지 않음).

## 배포

- 저장소: `dongtan-pick/dongtan-pick.github.io` (main 브랜치 루트)
- 커밋 작성자: `dongtan-pick <noreply@dongtan-pick.github.io>`
- 배포 후 확인: 집계 네임스페이스 `dongtan-pick.github.io`, 핫딜·data/*.json fetch CORS
