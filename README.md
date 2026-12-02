<h1 align="center">📖 Life Is One Day</h1>

<p align="center">
  <strong>친구와 한 권의 일기장에 각자의 하루를 기록해요.</strong><br>
  사진 한 장과 짧은 글을 남기고, 초대한 친구끼리 좋아요와 댓글을 주고받는 웹 앱입니다.
</p>

<p align="center">
  <strong><a href="https://lifeisoneday-web.netlify.app/">🌿 웹사이트 바로가기</a></strong>
  &nbsp; · &nbsp; <a href="docs/local-development.md">로컬 실행 안내</a>
  &nbsp; · &nbsp; <a href="docs/verification.md">검증 기록</a>
</p>

---

## 일기장 사용법

1. **일기장을 만들어요.** 회원가입 후 로그인하고, 친구들과 쓸 일기장에 이름을 붙여요.
2. **친구를 초대해요.** 멤버 관리에서 이미 가입한 친구의 아이디를 입력하면 같은 일기장에 참여해요.
3. **오늘의 기록을 남겨요.** 글에 사진 한 장을 첨부하고, 친구가 남긴 일기에 좋아요나 댓글로 답해요.

글과 사진은 현재 멤버만 볼 수 있고, 글과 댓글은 작성자만 수정·삭제할 수 있어요. 친구가 방을 나가면 접근 권한은 사라지고, 함께 쓴 기록은 남은 멤버에게 보존돼요.

## 어떻게 만들었나요?

| 구성 | 사용 기술과 역할 |
| --- | --- |
| 화면 | HTML · CSS · JavaScript로 일기 작성, 사진 미리보기, 좋아요·댓글 화면 구현 |
| 서버 | Java 21 · Spring Boot로 로그인 세션과 멤버·작성자 권한 확인 |
| 저장 | MySQL에 일기와 사진의 연결 정보를 저장하고, 사진 원본은 서버의 비공개 폴더에 보관 |
| 배포 | Netlify에서 화면을 제공하고 Railway에서 Spring Boot와 MySQL 운영 |

## 팀 강력함의 개발 기록

오픈소스소프트웨어 수업에서 다섯 명이 기능별로 작업했어요. 각자 브랜치에서 파일 하나를 작업하고 검사한 뒤 커밋·푸시했고, PR에서 변경 내용을 검토한 후 병합했어요.

| 팀원 | 담당 | 대표 PR |
| --- | --- | --- |
| 최주완 · 조장 | 공통 설정, 로그인·로그아웃, 최종 검토와 통합 | [일기 삭제와 사진 정리 #33](https://github.com/choijuwan124/lifeisoneday_web/pull/33) |
| 나현준 | 회원가입, 좋아요 | [좋아요 API와 버튼 #27](https://github.com/choijuwan124/lifeisoneday_web/pull/27) |
| 지용준 | 친구 초대, 멤버 관리, 댓글 | [댓글 API와 입력창 #28](https://github.com/choijuwan124/lifeisoneday_web/pull/28) |
| 림정 | 일기 작성·조회·수정·삭제, 사진 첨부 | [비공개 사진 업로드와 조회 #31](https://github.com/choijuwan124/lifeisoneday_web/pull/31) |
| 박민제 | 단체 일기장, 좋아요·댓글·사진 화면 통합 | [일기 화면 통합 #32](https://github.com/choijuwan124/lifeisoneday_web/pull/32) |

**리뷰에서 발견한 오류** · 사진을 불러오는 동안 저장을 누르면 수정 중인 일기 본문이 주소창에 나타나는 문제가 있었어요. Chrome에서 문제를 재현하고, 저장 준비가 끝날 때까지 버튼을 잠그도록 수정했어요. [재현과 수정 기록](docs/debug/diary-social-ui.md)

## 프로젝트 문서

| 궁금한 내용 | 바로가기 |
| --- | --- |
| 내 컴퓨터에서 실행하기 | [Windows · Mac 실행 안내](docs/local-development.md) |
| 프로젝트 구조와 설계 살펴보기 | [프로젝트 소개](main.md) · [API 명세](docs/api-spec.md) · [ERD](docs/erd.md) |
| 팀 개발 과정 따라가기 | [개발 계획](plan) · [Git 협업 가이드](docs/team-work-guide.md) |
| 검증 결과와 시연 순서 보기 | [통합 검증 기록](docs/verification.md) · [시연 안내](docs/presentation-guide.md) |
