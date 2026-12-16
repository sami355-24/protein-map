# Protein Map · 여의도 심팩빌딩

Mac에서 Start.command를 실행한 뒤 http://127.0.0.1:8787 을 엽니다. Node.js 20 이상과 인터넷이 필요합니다. 키 입력을 건너뛰려면 Enter를 누릅니다. 종료는 Ctrl+C입니다. JSON을 읽으므로 index.html을 직접 더블클릭하면 동작하지 않습니다.

## 사용법

- [심팩빌딩](https://findby.co.kr/details/07330-115603118002-st-652c09e2f27008be2c4eb532) 국제금융로 52에서 직선거리 1,000m 이내만 조회·등록합니다. 지도 이동과 관계없이 기준은 고정됩니다. 복합건물은 건물 좌표라 출입구와 다를 수 있습니다.
- OSM 검색은 공개 Overpass API로 음식점과 카페 등을 조회합니다. 로컬 서버에서는 파일에 저장하고 공개 사이트에서는 화면에만 반영합니다. 회색 점은 메뉴 미등록 매장입니다. OSM에는 누락, 중복, 폐업 매장이 있을 수 있습니다.
- 식당을 선택해 메뉴를 전환합니다. 목록은 메뉴별, 즐겨찾기는 식당별입니다. 공식값이 없는 경우 단백질 범위의 하한으로 필터링하고 가성비를 계산합니다. 추정치는 실제 제공량과 다를 수 있습니다.
- 로컬에서 메뉴 추가를 선택합니다. 가격은 직접 확인하고 구성에 중량을 적습니다. 메뉴명과 구성만 OpenAI로 전송합니다. 저장 전 검토하세요. 공식 정보는 로컬 AI 분석에서 보호됩니다.

## 데이터

- data/restaurants.json에 매장 ID, 상호, 위경도와 출처를 둡니다.
- data/menus.json에는 고유 ID와 restaurantId, 메뉴명, 가격, 구성, 가격 기준일을 둡니다. 가격만 수정할 때는 price, updatedAt, parts를 함께 확인합니다.
- data/nutrition.json에는 menuId로 연결한 영양값이 있습니다. 메뉴명 또는 구성 변경 시 기존 signature와 맞지 않으면 추정치를 숨깁니다. OFFICIAL은 공식 자료를 확인해 수동으로 갱신합니다. AI_ESTIMATED는 추정치입니다.
- 메뉴와 가격 근거는 각 매장의 출처 링크에, 샐러디 공식 영양정보는 해당 메뉴에 연결했습니다. 좌표 자료는 [백상빌딩](https://findby.co.kr/details/07328-115604154065-st-652c09ebf27008be2c4eccf0), [여의도백화점](https://findby.co.kr/details/07331-115604154065-st-652c09e2f27008be2c4eb525), [롯데캐슬 아이비](https://findby.co.kr/details/07333-115603118002-st-652c09ebf27008be2c4ecd60), [IFC](https://findby.co.kr/details/07326-115603118002-st-652c09ebf27008be2c4eccf7), [샐러디](https://acs.purpleo.kr/article/12496)를 참고했습니다.
- 지도 및 Overpass 데이터 © OpenStreetMap contributors (ODbL). https://www.openstreetmap.org/copyright

## GitHub Pages

프로젝트를 저장소 루트에 두고 기본 브랜치를 main으로 설정합니다. Settings → Pages → Source에서 GitHub Actions를 선택합니다. 갱신 커밋에는 Actions의 contents 쓰기 권한과 해당 브랜치에 대한 push 권한이 필요합니다. .github/workflows/map.yml은 main push 시 정적 파일만 배포합니다.

월요일 오전 7시 17분(한국 시간) 예약 실행과 수동 실행은 매장 수집 후 테스트를 통과한 JSON을 커밋하고 배포합니다. API 키 없이도 매장 수집이 가능합니다.

- 저장소 Actions secret OPENAI_API_KEY가 있으면 영양정보가 없거나 메뉴명·구성이 바뀐 메뉴를 실행당 최대 20개까지 유료 분석해 자동 반영합니다. 가격만 바뀌면 재분석하지 않습니다.
- 추가로 Actions variable PRICE_CHECK를 true로 설정하면 매주 최대 5개 매장을 순환하며 식당 정보와 등록 메뉴를 OpenAI 웹 검색으로 전송합니다. 검색 비용이 발생할 수 있습니다. 가격 및 새 메뉴 후보는 menu-review 아티팩트의 review.json에서 확인해 수동 반영합니다. 추정 가격은 자동 게시하지 않습니다.
- 로컬 갱신은 node scripts/update.mjs, 오프라인 검증은 node scripts/test.mjs 로 실행합니다. 로컬 변경분은 저장소에 반영한 뒤 공개 화면에 적용됩니다.

## 카카오맵 설정

1. [카카오 Developers](https://developers.kakao.com/console/app)에서 앱을 만들고 카카오맵 → 사용 설정을 ON으로 바꿉니다.
2. 앱 설정 → 앱 → 플랫폼 키에서 JavaScript 키를 선택하고 JavaScript SDK 도메인에 `http://127.0.0.1:8787`과 실제 배포 주소의 출처(예: `https://계정명.github.io`)를 등록합니다.
3. GitHub 저장소의 Settings → Secrets and variables → Actions → New repository secret에서 `KAKAO_JS_KEY`에 카카오 JavaScript 키를 저장하고 main에 푸시해 다시 배포합니다. 이 키는 배포된 maps.js와 브라우저 요청에 공개되므로 SDK 도메인을 제한하세요. REST API 키, Admin 키, OpenAI 키는 넣지 마세요. 로컬은 Start.command에서 입력합니다.
4. 키가 없으면 OpenStreetMap을 사용합니다. 카카오 장소 검색이 연결되지 않으면 OpenStreetMap으로 조회합니다. 가격표가 겹치면 초록 점으로 표시합니다. 점을 누르면 메뉴를 확인할 수 있습니다.

[카카오맵 Web 가이드](https://apis.map.kakao.com/web/guide/)

로컬에서는 http://localhost:8787/ 도 지원합니다. 실제 사용하는 주소를 카카오 JavaScript SDK 도메인에 등록하세요. Start.command의 두 번째 입력란에서 기존 카카오 JavaScript 키를 입력하면 실행 중에만 적용됩니다. 서버 수정 후 기존 터미널에서 Ctrl+C로 종료하고 다시 실행하세요.

## 카카오 음식점 조회

카카오맵 연결 후 **카카오 1km 식당 찾기**를 누르면 JavaScript SDK의 services.Places로 음식점(FD6)을 조회합니다. 구역별 15개씩 최대 3페이지를 읽고 45개 이상인 구역은 4분할합니다. 검색 1회당 최대 600번 요청하며 7단계 분할, 오류 3회 또는 중지 시 미확인 결과가 남을 수 있습니다. 검색 요청은 카카오 쿼터를 사용합니다.

심팩빌딩에서 직선거리 1km를 초과하는 장소는 제외합니다. 카카오 ID가 같거나 저장된 매장의 이름과 위치가 일치하면 기존 메뉴를 우선합니다. 카카오 조회 결과는 열린 페이지에서만 합치며 새로고침 시 사라집니다. GitHub Actions의 매장 갱신에는 OSM을 사용합니다. 카카오 응답에는 메뉴와 가격이 없어 별도로 확인해야 합니다.

## 지역 추가 요청

[지역 요청 양식](requests/README.md)을 참고해 requests 폴더에 PR을 제출합니다. GitHub Actions로 Pages를 배포하면 지도에 요청 링크가 생깁니다. 요청 파일은 공개 지도 데이터에 포함되지 않습니다.

[지역 추가 PR 작성 예시](requests/EXAMPLE.md)
