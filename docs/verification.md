# 최종 검증 기록

확인일: 2026-11-29. 환경: macOS, Java 21, MySQL 8.4, Node.js 26, Chrome.
최종 통합 브랜치의 애플리케이션 코드 `d5faa43` 기준으로 확인했다. 이후 변경은 문서다.

## 자동 검사 결과

| 검사 | 통과 | 의미 |
| --- | ---: | --- |
| Gradle 전체 build / Java | 83 | 권한·입력·세션·파일 검사, 트랜잭션 콜백 등 |
| Node 프런트 검사 | 59 | API·상태·실패·재시도 회귀 검사 |
| Chrome 화면 검사 | 7 | 실제 DOM·입력·모바일, API는 대역 |
| 실제 MySQL 소셜 HTTP | 14 | 좋아요 3, 댓글 7, 사진 4 |
| 실제 MySQL 삭제 HTTP | 7 | 개별·그룹 삭제, 롤백, 탈퇴, 동시 업로드 |
| Chrome + 실제 MySQL 전체 흐름 | 1 | 실제 화면에서 작성·사진·좋아요·댓글·수정 |
| 합계 | **171** | 실패·건너뜀 없음 |

Java와 Node 단위 검사 통과를 실제 DB 연결 검증으로 표현하지 않는다. 실제 DB 검사는 별도 격리 서버에서 실행했다.
사용자 개발 서버와 DB는 중지하거나 초기화하지 않았다.

```bash
./backend/gradlew -p backend build
node --test frontend/tests/*.test.mjs
node --test scripts/test-diary-social-browser.mjs scripts/test-comments-browser.mjs
```

Windows PowerShell에서는 Gradle 명령을 `.\backend\gradlew.bat -p backend build`로 바꾼다.
Chrome 검사에는 Node.js 22 이상과 Chrome/Chromium이 필요하다.

## 실제 DB 검사 재실행

개발 DB와 분리된 폐기 가능한 MySQL DB에 SQL 6개를 적용하고, 별도 포트의 앱을 그 DB에 연결한다.
각 `*_TEST_PORT`에는 이 격리 앱 포트만 지정한다. 비밀번호 파일은 Git에 올리지 않는다.

```bash
LIKES_TEST_PORT=<격리앱포트> node --test scripts/test-likes-http.mjs
COMMENTS_TEST_PORT=<격리앱포트> node --test scripts/test-comments-http.mjs
PHOTO_TEST_ISOLATED=1 PHOTO_TEST_PORT=<격리앱포트> node --test scripts/test-photos-http.mjs
```

삭제 검사는 `FINAL_TEST_ISOLATED=1`, `FINAL_TEST_PORT`, `MYSQL_TEST_DATABASE`, `MYSQL_BIN`,
`FINAL_TEST_UPLOAD_DIR`와 `MYSQL_TEST_SOCKET` 또는 `MYSQL_TEST_CONFIG`를 지정해
`node --test scripts/test-deletion-photos-http.mjs`를 실행한다. DB 이름은 `liod_final_`로 시작해야 한다.
실제 실패 트리거를 잠시 만들므로 **다른 HTTP 검사와 동시에 실행하지 않는다**. 트리거는 finally에서 제거한다.
일반 개발·운영 DB에서 실행하지 않는다.

실제 브라우저+DB 보조 드라이버는 임시 검증 자료로 보관했다. 저장소의 Chrome 스크립트 두 개는 API 대역 검사다.

## 이번 최종 삭제 연동 확인

- 작성자만 개별 일기를 삭제하고 방장만 일기장 전체를 삭제한다.
- DB의 좋아요·댓글·사진 메타데이터와 실제 사진 파일을 함께 정리한다. 다른 일기장·계정·파일은 유지한다.
- 실제 MySQL에서 일기 삭제와 그룹 삭제를 각각 실패시켜 모든 DB 행과 사진 파일이 보존됨을 확인했다.
- 방 나가기는 기존 사진·글·댓글·좋아요를 유지하고 나간 사용자의 접근을 차단한다.
- 업로드와 개별 삭제 6쌍, 업로드와 그룹 삭제 6쌍을 동시에 실행해 고아 사진이 남지 않음을 확인했다.
- Java의 실제 임시 파일 검사에서 commit 후 삭제, rollback 보존, 실패 파일 큐 기록과 재시도를 확인했다.
- 실제 Chrome과 MySQL을 연결해 작성 중 중복 제출 방지, 사진 교체·교체 취소·삭제, 댓글 CRUD,
  좋아요, 새로고침 후 보존, 375px 화면 가로 넘침 없음을 확인했다.

DB commit 직후 프로세스 강제 종료까지 복구하는 영속 outbox는 구현하지 않았다. OS 강제 종료 복구를 검증했다고 표현하지 않는다.

## 이전 기본 기능 검증 (2026-11-13)

기존 개발 데이터와 분리된 임시 DB에서 확인했다. 브랜치의 실제 HTML·JS·CSS를 Chrome에 제공하고
API 주소만 별도 테스트 서버의 18080 포트로 연결했다. 아래 흐름을 localhost와 127.0.0.1 각각 확인했다.
테스트 브라우저의 로컬 네트워크 권한은 해당 임시 컨텍스트에만 부여했다.

- 로그인 → 그룹 상세 → 빈 일기 목록 → 작성 → 상세 이동.
- 작성된 한글·줄바꿈·태그 모양 문자열이 데이터로 보존되고 HTML로 실행되지 않음.
- 일기 5개 API 모두 미로그인 401, 비멤버 404.
- 방장도 타인의 개별 일기는 수정·삭제할 수 없음. 관련 버튼 숨김과 서버 403 모두 확인.
- 다른 일기장의 ID를 붙인 조회·수정·삭제는 404.
- 빈 입력·길이 초과·잘못된 ID·깨진 JSON은 400, 잘못된 데이터가 저장되지 않음.
- 수정 실패 후 입력 유지·재시도, 새로고침 후 내용 유지, 수정 시각 갱신.
- 개별 일기 삭제 취소·확인.
- 작성자는 클라이언트 전달값 대신 서버 세션에서 결정.
- 방 나가기 후 일기 접근을 차단하고 기존 글은 남은 멤버에게 유지.
- 미로그인 보호 화면 접근은 로그인 화면으로 이동.
- 일기장 삭제는 미로그인 401·비멤버 404·일반 멤버 403, 방장만 실행 가능.
- **임시 DB에 삭제 실패 트리거를 설정해 오류를 유발했을 때, 일기·멤버·일기장이 모두 보존됨.**
- 일기장 삭제 취소·네트워크 실패 후 재시도. 성공하면 해당 일기·멤버만 삭제하고 다른 일기장과 사용자 계정은 유지.
- 하위 화면에서 로그아웃 성공, 이후 세션 조회 401과 보호 화면 이동 확인.
- 390px 모바일 화면의 가로 넘침과 메뉴·삭제 안내 확인.

검증용으로 만든 트리거는 검사 후 제거했다. 운영용 데이터에 오류 유발 트리거를 설치하지 않는다.
실제 Windows PC에서의 설치·실행은 이 macOS 검증에 포함되지 않았다. 팀원은 발표 전에 아래 흐름을 본인 PC에서 확인한다.

## 발표 전 남은 수동 확인

- [ ] 실제 Windows PC에서 최신 main, SQL 6개, 서버 실행과 로그인 확인
- [ ] 12/1 리허설: 7분 발표와 2분 시연을 실제 발표 PC에서 측정
- [ ] 교수님 점검·제출 경로 확인 후 저장소 주소 제출

Windows 실행 결과와 제출 경로는 11/29 현재 제공되지 않았다. 미확인 항목을 완료로 표시하지 않는다.
상세 실행은 [로컬 개발 안내](local-development.md), 발표는 [7분 발표 안내](presentation-guide.md)를 따른다.
