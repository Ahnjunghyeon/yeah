# 예? — Next.js + Supabase

링크로 단어·그림 문제를 만들고, 친구들이 최대 5번 도전할 수 있는 게임입니다. Next.js API가 Supabase PostgreSQL에 직접 연결합니다.

## 로컬 실행

Node.js 22.13 이상과 pnpm이 필요합니다.

```powershell
pnpm install
```

프로젝트 루트의 `.env.development.local`에 `DATABASE_URL`을 설정합니다. Supabase **Connect → Transaction pooler**의 URI에서 비밀번호 부분을 실제 DB 비밀번호로 교체합니다. URI에 넣는 비밀번호의 특수문자는 URL 인코딩하고, URI 전체를 따옴표로 감싸서 Vercel의 Value에 넣지 마세요. `.env*` 파일은 Git에 올리지 않습니다.

```env
DATABASE_URL=postgresql://사용자명:인코딩한비밀번호@호스트:6543/postgres
```

```powershell
pnpm dev
```

## 데이터베이스 준비

Supabase SQL Editor에서 `db/schema.sql`을 실행합니다. 테이블 `questions`, `sessions`, `guesses`를 만듭니다. 기존 테이블이 이미 있다면 이번 UI/순위 변경을 위한 추가 마이그레이션은 없습니다. 레거시 `questions.hint2` 열은 호환을 위해 스키마에 남아 있지만 새 문제는 사용하지 않습니다.

브라우저의 Supabase 키가 필요하지 않습니다. 서버 전용 `DATABASE_URL`을 사용하므로 DB 비밀번호를 `NEXT_PUBLIC_` 변수에 넣지 마세요.

## Vercel 배포

GitHub 저장소와 연결된 Vercel 프로젝트의 **Settings → Environment Variables**에서 `DATABASE_URL`을 Production에 설정하고 새 배포를 실행합니다. Preview에서도 확인할 경우 Preview 환경에도 설정합니다. Value에는 `DATABASE_URL=`이나 바깥 큰따옴표 없이 URI만 입력합니다.

DB가 서울(`ap-northeast-2`)에 있는 현재 프로젝트에 맞춰 DB를 사용하는 API 함수의 선호 실행 리전을 서울(`icn1`)로 지정했습니다. 정답 판정은 서버에서 트랜잭션으로 처리하므로 동시 요청에서도 5회 제한을 유지합니다.

## 이번 버전의 게임 규칙

- 출제자는 주제(단어 문제), 정답, 첫 번째 힌트만 필수 입력합니다. 그림 문제는 그림도 필요합니다.
- 두 번째 힌트인 글자 수는 한 번 틀린 뒤 자동 공개합니다. 띄어쓰기를 제외한 글자 수입니다.
- 세 번째 힌트는 두 번 틀린 뒤 정답 앞부분의 30%(올림, 최소 한 글자) 초성만 공개합니다. 나머지 글자는 `·`로 표시합니다.
- 정답자 순위는 적은 시도 횟수가 우선이고, 같은 횟수면 먼저 맞힌 순서입니다. 익명 계정이므로 별명은 중복될 수 있습니다.
- 출제자의 관리 링크에는 정답자의 별명과 시도 횟수가 표시됩니다. 한 번에 20명씩 불러오며, 관리 링크에 포함된 접근 키가 있어야 조회할 수 있습니다.
- 문제 생성 후에는 관리 링크를 복사하거나 바로 열 수 있습니다. 링크의 접근 키는 분실하면 복구할 수 없으므로 보관하세요.
- 기존 문제는 그대로 열 수 있지만 예전의 추가 직접 입력 힌트는 화면에 표시하지 않습니다.

정답 요청이 느릴 경우 Vercel의 해당 배포 **Runtime Logs**와 함수 실행 리전을 확인합니다. 데이터베이스를 서울에 둔 채 함수가 기본 미국 리전에서 실행되면 SQL 호출 횟수만큼 장거리 왕복이 누적됩니다.
