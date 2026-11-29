# 7분 발표 안내

발표일은 2026-12-02. 실제 화면 시연은 2분이다.

| 시간 | 설명 |
| --- | --- |
| 0:00–0:55 | 친구끼리 공유하는 일기장, 기본 기능에서 좋아요·댓글·사진으로 확장 |
| 0:55–1:40 | HTML/CSS/JS 화면, Spring Boot 권한 검사, MySQL 저장 |
| 1:40–2:35 | 기능 브랜치, 파일별 커밋·푸시, PR 검토·병합, 이슈·마일스톤·레이블 |
| 2:35–3:20 | 팀원 5명의 GitHub 기여 달력과 저장소 PR의 역할 |
| 3:20–4:15 | 댓글 이모지 잘림과 일기 수정 폼 오류, 별도 실패 실습 |
| 4:15–6:15 | 사진 일기 작성, 친구 계정에서 좋아요·댓글, 새로고침 |
| 6:15–7:00 | 사진 삭제 연동과 검증 결과 |

## 시연 준비

1. [로컬 실행 안내](local-development.md)에 따라 MySQL과 서버를 실행한다.
2. `node scripts/seed-demo.mjs`로 발표용 계정과 예비 일기를 준비한다.
3. 서로 다른 브라우저 프로필에서 방장과 친구 계정으로 미리 로그인한다.
4. 발표용 JPG 또는 PNG, 제목, 본문을 준비한다. 시연 실패에 대비해 PPT의 실제 화면 캡처를 사용한다.
5. 리허설에서는 시연 창 전환까지 포함해서 7분을 확인한다.

## 근거

- [좋아요 PR #27](https://github.com/choijuwan124/lifeisoneday_web/pull/27) · [댓글 PR #28](https://github.com/choijuwan124/lifeisoneday_web/pull/28) · [사진 PR #31](https://github.com/choijuwan124/lifeisoneday_web/pull/31) · [화면 통합 PR #32](https://github.com/choijuwan124/lifeisoneday_web/pull/32)
- 실제 오류: `5a7bea5` 이모지 입력 검사, `ccd05bc` 화면 재현 검사, `5887eb7` 저장 초기화와 위젯 실행 수정.
- 의도적 실패 실습: `b4018ca` 중복 일기 생성 재현, `7a20314` 사진만 재시도.
- GitHub 프로필 달력은 계정 전체 기여 활동이다. 프로젝트의 구체적인 작업은 PR과 커밋에서 확인한다.
- [최종 검증 기록](verification.md)
