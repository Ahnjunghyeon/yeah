# 예? — Next.js + Supabase

### 이번 업데이트: 정답자 프로필

배포 전에 Supabase SQL Editor에서 `db/migrations/20261008_solver_profile.sql`을 실행하세요. 기존 기록을 유지하면서 `sessions.profile_image` 컬럼을 추가합니다. 로그인 상태로 정답을 제출한 사용자부터 제공자 닉네임과 동의한 프로필 사진이 저장됩니다. 기존 정답자 사진은 자동으로 채워지지 않습니다.

링크로 단어·그림 문제를 만들고, 친구들이 최대 5번 도전할 수 있는 게임입니다. Next.js API가 Supabase PostgreSQL에 직접 연결합니다.

## 화면과 현재 구현 범위

- `/`: 첫 방문 메인 화면. 문제 만들기와 단어·그림 선택으로 진입합니다.
- `/create`: 로그인 없이 문제를 만드는 기존 기능입니다. `?type=drawing`으로 그림 모드를 바로 열 수 있습니다.
- `/p/[id]`, `/manage/[id]`: 기존 문제 풀이와 결과 관리 링크입니다.
- `/login`: 카카오·네이버 소셜 로그인 화면입니다. 로그인하지 않아도 기존 게임을 이용할 수 있습니다.
- `/account`: 로그인 계정과 출제·정답·킵 현황을 보여주는 마이페이지입니다.
- `/records`: 로그인 상태에서 낸 문제와 맞힌 문제의 최근 기록을 각각 보여줍니다. 본인이 낸 문제의 결과 페이지도 열 수 있습니다.
- `/keeps`: 로그인한 사용자가 문제 화면에서 킵한 문제를 최대 5개까지 보관하고 해제할 수 있습니다.
- 모든 페이지 우측 상단 프로필 메뉴에서 마이페이지·내 기록·킵 보관함·로그아웃에 접근합니다.

메인 화면과 작성 화면은 버터 옐로·라즈베리·피스타치오 CLAY 기준을 사용합니다. 작성 화면의 `lens-control`은 모든 화면 크기에서 기존처럼 하단에 고정됩니다. 첫 메인 화면 업데이트의 변경안은 `docs/lens-control-first-update-backup.css`에 보관했습니다.

## 로컬 실행

Node.js 22.13 이상과 pnpm이 필요합니다.

```powershell
pnpm install
```

프로젝트 루트의 `.env.development.local`에 `DATABASE_URL`과 Supabase Auth의 공개 URL·게시 가능 키를 설정합니다. Supabase **Connect → Transaction pooler**의 URI에서 비밀번호 부분을 실제 DB 비밀번호로 교체합니다. URI에 넣는 비밀번호의 특수문자는 URL 인코딩하고, URI 전체를 따옴표로 감싸서 Vercel의 Value에 넣지 마세요. `.env*` 파일은 Git에 올리지 않습니다.

```env
DATABASE_URL=postgresql://사용자명:인코딩한비밀번호@호스트:6543/postgres
NEXT_PUBLIC_SUPABASE_URL=https://kwamwdnaorchulyqfggz.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_실제_게시_가능_키
```

```powershell
pnpm dev
```

## 데이터베이스 준비

**이번 버전을 배포하기 전에** Supabase SQL Editor에서 `db/migrations/20261007_account_keep.sql`을 실행하세요. 새 DB를 처음 만든다면 `db/schema.sql` 전체를 실행해도 됩니다. 기존 `questions`, `sessions`, `guesses` 데이터는 유지하고 계정 연결용 `user_id` 열과 `saved_questions` 테이블을 추가하는 반복 실행 가능한 SQL입니다. SQL을 적용하지 않으면 새 문제 생성과 마이페이지가 DB 오류를 냅니다. 실행 후 Vercel에서 새 버전을 배포하세요.

로그인 전에 만든 문제와 이전의 익명 정답 기록은 계정 소유자를 확인할 수 없어서 마이페이지에 자동으로 나타나지 않습니다. 기존 관리 링크는 그대로 사용할 수 있습니다. 로그인 상태에서 새로 만드는 문제는 내 기록에 연결되고, 킵은 최대 5개입니다. 레거시 `questions.hint2` 열은 호환을 위해 스키마에 남아 있지만 새 문제는 사용하지 않습니다.

로그인에 사용하는 Supabase **게시 가능 키**는 브라우저에 공개됩니다. 기존 게임 API는 서버 전용 `DATABASE_URL`을 사용합니다. DB 비밀번호나 Supabase Secret 키를 `NEXT_PUBLIC_` 변수에 넣지 마세요.

## Vercel 배포

GitHub 저장소와 연결된 Vercel 프로젝트의 **Settings → Environment Variables**에서 `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 Production에 설정하고 새 배포를 실행합니다. Preview에서도 확인할 경우 Preview 환경에도 설정합니다. Value에는 변수명이나 바깥 큰따옴표 없이 값만 입력합니다.

카카오 Custom OIDC·네이버 제공자 설정, 콜백, Supabase의 허용 Redirect URL은 [AUTH_SETUP.md](AUTH_SETUP.md)를 참고하세요.

DB가 서울(`ap-northeast-2`)에 있는 현재 프로젝트에 맞춰 DB를 사용하는 API 함수의 선호 실행 리전을 서울(`icn1`)로 지정했습니다. 정답 판정은 서버에서 트랜잭션으로 처리하므로 동시 요청에서도 5회 제한을 유지합니다.

## 이번 버전의 게임 규칙

- 출제자는 주제(단어 문제), 정답, 첫 번째 힌트만 필수 입력합니다. 그림 문제는 그림도 필요합니다.
- 두 번째 힌트인 글자 수는 한 번 틀린 뒤 자동 공개합니다. 띄어쓰기를 제외한 글자 수입니다.
- 세 번째 힌트는 두 번 틀린 뒤 정답 앞부분의 30%(올림, 최소 한 글자) 초성만 공개합니다. 나머지 글자는 `·`로 표시합니다.
- 정답자 순위는 적은 시도 횟수가 우선이고, 같은 횟수면 먼저 맞힌 순서입니다. 익명 계정이므로 별명은 중복될 수 있습니다.
- 출제자의 관리 링크에는 정답자의 별명과 시도 횟수가 표시됩니다. 한 번에 20명씩 불러오며, 관리 링크에 포함된 접근 키가 있어야 조회할 수 있습니다.
- 문제 생성 후에는 관리 링크를 복사하거나 바로 열 수 있습니다. 로그인 상태에서 만든 문제는 내 기록에서도 결과 페이지를 열 수 있습니다. 로그인 없이 만든 문제는 관리 링크를 보관하세요.
- 기존 문제는 그대로 열 수 있지만 예전의 추가 직접 입력 힌트는 화면에 표시하지 않습니다.

정답 요청이 느릴 경우 Vercel의 해당 배포 **Runtime Logs**와 함수 실행 리전을 확인합니다. 데이터베이스를 서울에 둔 채 함수가 기본 미국 리전에서 실행되면 SQL 호출 횟수만큼 장거리 왕복이 누적됩니다.
