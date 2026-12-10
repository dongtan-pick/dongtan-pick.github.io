# 동탄픽 (dongtan-pick)

동탄1·2신도시에 사는 맞벌이·육아 가정과 서울 출퇴근 직장인을 위한 생활정보 페이지입니다.
GTX-A·동탄역 KTX 시각과 요금, 광역버스 노선, 동탄·화성 나들이, 희망화성지역화폐·다자녀 혜택,
쿠팡 핫딜을 한 화면에 담았습니다. 정적 파일만으로 돌아가 GitHub Pages에 그대로 올릴 수 있습니다.

- 확인 기준일: 2026-12-10
- 아직 GitHub에 `dongtan-pick` 조직이 없어 **커밋·푸시는 하지 않았습니다.** (로컬 제작·검증만)
- 공개 주소에 개인 이름·아이디가 드러나지 않도록, 배포 시 조직 계정과 조직 noreply 작성자를 씁니다.

## 구조

```
index.html                화면 뼈대 (탭 5개: 홈·출퇴근·핫딜·나들이·혜택)
assets/style.css          디자인 토큰·레이아웃 (라이트/다크, 390px 모바일 퍼스트, 720px+ 데스크톱)
assets/data.js            손으로 검증한 데이터 (GTX 시간표·요금, KTX 방면, 광역버스, 스팟, 행사, 혜택, 출처)
assets/app.js             렌더링·검색·필터·지도·집계·PWA 설치 안내
assets/leaflet/           Leaflet 1.9.4 + 마커 이미지 (CDN 의존 없이 동작)
assets/icon-192.png        PWA 아이콘 192
assets/icon-512.png        PWA 아이콘 512
manifest.webmanifest       PWA 매니페스트
sw.js                      서비스워커 (fetch no-op — 설치 조건만 충족)
```

## 화면

- **홈**: GTX-A 요약(21분 · 4,450원 · 편도 60편) + 지금 다음 열차(양방향 3편) + 오늘의 동탄 TOP 3 + 주말·혜택 바로가기
- **출퇴근**: GTX-A 첫차/막차·요금표·전체 시각표, 동탄역 KTX(옛 SRT) 방면별 소요·요금, 환승 팁,
  광역버스 9개 노선 카드(방면 필터·검색·주요 정류장 지도)
- **핫딜**: `cheongju-pick.github.io/data/deals.json` 실시간 로드, 동탄 생활 가중치 + 할인율 정렬,
  7개 카테고리 필터, 내부 검색 → 없으면 검색어 복사 + 쿠팡 파트너스 링크
- **나들이**: 동탄호수공원·반석산·노작공원·메타폴리스·롯데백화점 동탄점·화성시어린이문화센터·융건릉,
  2026년 12월 화성 행사·전시 8건
- **혜택**: 희망화성지역화폐 10%(월 50만원), 12월 코리요 캐시백 10%, 다자녀 4종, 국가 육아급여 3종

## 데이터 출처

`index.html` 하단 "자료 출처와 기준일"에 원문 링크 16개를 그대로 노출합니다.
주요 원문:

- GTX-A 운영사 시간표·자주묻는질문, GTX-A 요금표(2024-12-28~)
- 국토교통부 코레일·에스알 통합 보도자료(2026-08-31), 동탄역 KTX 시간표(2026-12-06 갱신)
- 경기버스정보 광역급행버스 노선현황, 노선별 첫차·막차·배차(2026-12-03 기준)
- 화성특례시 동탄호수공원 루나쇼 일정, 화성시문화관광재단 문화캘린더
- 화성특례시 희망화성지역화폐 안내·코리요 그랜드 페스티벌 보도자료, 화성아이사랑키움 다자녀 지원
- 보건복지부 아동수당·2026년 부모급여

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

검증 항목: 콘솔 에러 0 · 페이지 에러 0 · 390px 가로 넘침 0(모든 탭) · 탭 전환 · 방면 필터 ·
광역버스 검색 · 핫딜 75개 로드·카테고리·검색·결과 없음 폴백 · 지도 모달 열기/닫기 ·
다크모드 · 데스크톱 1280px.

## 배포 메모 (아직 안 함)

1. GitHub에 `dongtan-pick` 조직 생성 → `dongtan-pick/dongtan-pick.github.io` 저장소
2. 이 폴더 내용을 올리고 Pages를 `main` 브랜치 루트로 설정
3. 커밋 작성자를 `dongtan-pick <noreply@dongtan-pick.github.io>`로 고정
4. 배포 후 집계 네임스페이스가 `dongtan-pick.github.io`인지, 핫딜 fetch가 CORS로 열리는지 확인
