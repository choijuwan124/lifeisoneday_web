# 데이터베이스 구조

MySQL, InnoDB, utf8mb4를 사용한다. 실제 SQL은 `backend/src/main/resources/`에 있다.

```mermaid
erDiagram
    users ||--o{ diary_groups : owns
    users ||--o{ diary_group_members : joins
    diary_groups ||--|{ diary_group_members : contains
    users ||--o{ diaries : writes
    diary_groups ||--o{ diaries : contains
    diaries ||--o{ diary_likes : receives
    users ||--o{ diary_likes : likes
    diaries ||--o{ diary_comments : contains
    users ||--o{ diary_comments : writes
    diaries ||--o| diary_photos : attaches
    diary_likes {
        BIGINT id PK
        BIGINT diary_id FK
        BIGINT user_id FK
        TIMESTAMP_6 created_at
    }
    diary_comments {
        BIGINT id PK
        BIGINT diary_id FK
        BIGINT author_id FK
        VARCHAR_1000 content
        TIMESTAMP_6 created_at
        TIMESTAMP_6 updated_at
    }
    diary_photos {
        BIGINT id PK
        BIGINT diary_id FK,UK
        VARCHAR_80 storage_key UK
        VARCHAR_32 content_type
        BIGINT size_bytes
        TIMESTAMP_6 created_at
        TIMESTAMP_6 updated_at
    }
    users {
        BIGINT id PK
        VARCHAR_50 username UK
        VARCHAR_255 password_hash
        VARCHAR_50 nickname
    }
    diary_groups {
        BIGINT id PK
        VARCHAR_100 name
        VARCHAR_500 description
        BIGINT owner_id FK
        TIMESTAMP created_at
    }
    diary_group_members {
        BIGINT id PK
        BIGINT group_id FK
        BIGINT user_id FK
        VARCHAR_10 role
        TIMESTAMP joined_at
    }
    diaries {
        BIGINT id PK
        BIGINT group_id FK
        BIGINT author_id FK
        VARCHAR_200 title
        TEXT content
        TIMESTAMP_6 created_at
        TIMESTAMP_6 updated_at
    }
```

## 제약과 권한

- 모든 PK는 AUTO_INCREMENT다.
- `users.username`은 UNIQUE이며 닉네임은 중복 가능하다. 비밀번호 원문을 저장하지 않는다.
- `diary_groups.description`만 NULL을 허용한다. 생성 직후 방장을 OWNER 멤버로 추가하는 작업은 하나의 트랜잭션이다.
- 멤버의 `(group_id, user_id)`는 UNIQUE다. `role`은 CHECK 제약으로 OWNER/MEMBER만 허용한다.
- 일기의 작성자 FK는 `users`를 참조한다. 멤버 행에 연결하지 않으므로 방을 나가도 글이 보존된다.
- 일기 본문은 애플리케이션에서 10,000자로 제한한다. 정렬용 인덱스는 `(group_id, created_at, id)`다.
- 일기 `updated_at`은 수정 시 갱신한다. DB 연결의 `serverTimezone=Asia/Seoul` 설정을 팀에서 맞춘다.

- 좋아요의 `(diary_id, user_id)`는 UNIQUE다. 댓글 본문 길이는 DB와 Java/JS에서 코드 포인트 기준으로 맞춘다.
- 사진의 `diary_id`와 `storage_key`는 각각 UNIQUE다. 실제 파일은 DB 밖 비공개 저장 폴더에 둔다.
- 사진 DB 제약은 JPEG/PNG와 1~5,242,880바이트를 허용한다. 서버에서 실제 파일 형식·픽셀 수도 검사한다.

## 삭제 관계

| 관계 | FK 삭제 정책 | 애플리케이션 동작 |
| --- | --- | --- |
| 일기장 → 방장 사용자 | RESTRICT | 회원 탈퇴 기능은 없음 |
| 멤버 → 일기장 | CASCADE | 일기장 삭제 시 소속 멤버 행 삭제 |
| 멤버 → 사용자 | CASCADE | 회원 탈퇴 API는 제공하지 않음 |
| 일기 → 일기장 | RESTRICT | 방장 삭제 서비스가 일기 → 일기장 순서로 삭제 |
| 일기 → 작성자 사용자 | RESTRICT | 작성자 계정을 삭제해 글을 고아 데이터로 만들지 않음 |

좋아요·댓글·사진 메타데이터의 일기 FK는 `ON DELETE CASCADE`다.
좋아요 사용자 FK는 CASCADE, 댓글 작성자 FK는 RESTRICT다. 회원 탈퇴 API는 제공하지 않는다.
실제 사진 파일은 CASCADE 대상이 아니다. 삭제 트랜잭션에서 대상 일기·사진을 잠그고 파일 키를 수집한 뒤
commit 콜백에서 파일을 정리한다. rollback 시 파일을 유지하며 삭제 실패 키는 `.cleanup-pending`으로 재시도한다.

방 나가기는 본인의 MEMBER 행 하나만 지운다. 방장은 나가기 대신 일기장 전체 삭제를 선택할 수 있다.
일기장 삭제 서비스는 대상 일기장을 잠그고 권한 검사 후 일기와 일기장을 한 트랜잭션에서 삭제한다.
중간 실패 시 전체 롤백한다. 다른 일기장과 사용자 계정은 변경하지 않는다.

## 초기 적용 순서

1. `lifeisoneday` DB 생성·선택
2. `signup-schema.sql`
3. `group-schema.sql`
4. `diary-schema.sql`
5. `like-schema.sql`
6. `comment-schema.sql`
7. `photo-schema.sql`

SQL은 자동 실행되지 않는다. 기존 테이블이 있을 때 `CREATE TABLE IF NOT EXISTS`는 구조를 고치지 않으므로
기존 컬럼·FK가 위 SQL과 일치하는지 확인한다. 좋아요·댓글·사진용 SQL 3개를 추가 적용한다. 2026-11-29 삭제 연동은 이 6개 SQL 구조를 그대로 사용한다.
