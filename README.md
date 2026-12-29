# 과락도 락(樂)
섬 마을을 산책하며 기사 필기를 공부하는 3D 웹게임. 정적 파일만 있고 빌드 단계가 없다. 이 브랜치(gwarakdo)에 푸시하면 Railway가 배포한다.

- `db/rounds.txt` 20회차 2,400문항의 주제어. 고친 뒤 `python3 db/build.py`를 돌리면 `js/db.js`가 다시 만들어진다
- `js/data.js`, `js/extra.js` 문항 / `js/study.js` 공부모드 대사 / `js/exam.js` 문항을 한데 묶고 출제 빈도로 뽑기
- `js/scenes.js`, `js/more.js`, `js/mep.js` 문항별 장면 / `js/kit.js` 장면 도구
- `js/town.js` 마을 지형·건물·구역 / `js/life.js` 신호등·차·이웃·강아지 / `js/world.js` 걷기와 카메라
- `js/main.js` 진행, 안내판, 자동 산책, 시험
- `a/` 모델과 질감 (출처는 LICENSES.txt)
- 이어서 작업하는 방법과 방향은 `HANDOFF.md`
