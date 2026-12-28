# 허브 데이터

- `taxonomy.json` — 시험 트리: 시험종류(types) → 분야(groups) → 종목(certs). 종목 이름이 곧 `/cert/<이름>` 주소다.
- `items.json` — 자료 목록. 배포할 때 읽으므로 고친 뒤 push 하면 반영된다.
- `posts.json` — 게시판 글: 합격후기 `pass`, 면접후기 `interview`, 자유게시판 `free`, 뉴스 `news`. 종목(`cert`)별 게시판에 나오고, `cert`가 `null`이면 공통 게시판에 나온다. 본문과 작성자는 옮기지 않는다.
- `criteria.json` — 출제기준·제도 변경.
- `apps.json` — 공부 앱.
- `progress.json`, `COLLECT.md` — 수집 진행 상황과 절차.

## items.json 항목

| 필드 | 설명 |
|---|---|
| `id` | 겹치지 않는 값 (`<사이트>-<상품번호>`) |
| `cert` | `taxonomy.json`의 종목 이름과 똑같이. 특정 종목이 아니면 `null` |
| `kind` | `note`(서브노트) · `video`(동영상) · `lecture`(인강) · `book`(교재) · `free`(무료 자료) |
| `own` | ProLab 자체 상품이면 `true` — 줄 맨 앞에 'ProLab' 표시와 함께 나온다 |
| `title` | 판매 페이지의 제목 그대로 |
| `seller`, `source` | 판매자·저자, 그리고 사이트 이름 |
| `url` | `https://`로 시작하는 원문 주소. 없으면 화면에 나오지 않는다 |
| `price` | 원문에 적힌 대로. 확인하지 못했으면 비운다 |
| `rating`, `reviews` | 그 상품 자체의 평점(숫자)과 리뷰 수. 판매자 전체 평점은 쓰지 않는다. 없으면 비운다 |
| `ratingScale` | 만점이 5가 아닐 때만 (예: 교보문고 10) |
| `ratingAt` | 평점을 확인한 날짜가 `checkedAt`과 다를 때만 |
| `summary` | 한두 문장 요약. 원문 문장을 옮기지 않고 새로 쓴다 |
| `thumb` | 원문 페이지의 대표 이미지(og:image) 주소. 상품·게시글을 가져올 때 함께 가져온다. 없거나 깨지면 종목 도해가 나온다 |
| `checkedAt` | 마지막으로 확인한 날짜 `YYYY-MM-DD` |

## 지키는 것

- 확인하지 못한 가격·평점·링크는 넣지 않는다.
- 외부 글·리뷰의 본문은 옮기지 않는다. 요약과 원문 링크만 둔다.
- 없어진 페이지는 항목을 지운다.
