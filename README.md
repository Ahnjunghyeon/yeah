# 예? — Next.js + Neon

Vercel에서 실행하도록 정리한 Next.js 버전입니다. 문제·세션·정답 시도 데이터는 PostgreSQL(Neon)에 저장합니다. 현재 버전은 ChatGPT Sites의 D1 데이터베이스와 별개이며, 기존 사이트의 데이터는 자동 복사되지 않습니다.

## 요구 사항

- Node.js 22.13 이상
- pnpm 11.25.0
- Neon PostgreSQL 데이터베이스

## 로컬 실행 (Windows PowerShell)

프로젝트 폴더에서:

```powershell
npm install --global pnpm@11.25.0
pnpm install
Copy-Item .env.example .env.local
```

처음 `pnpm install`은 `pnpm-lock.yaml`을 생성합니다. GitHub에 올릴 때 이 파일도 함께 커밋하세요. 이후에는 `pnpm install --frozen-lockfile`로 설치할 수 있습니다.

`.env.local`을 열고 `DATABASE_URL`에 Neon의 pooled connection string을 넣습니다. 이 파일은 Git에 올리지 마세요.

```powershell
pnpm db:generate
pnpm db:migrate
pnpm dev
```

브라우저에서 `http://localhost:3000`을 열어 문제 생성, 공유 링크, 정답 제출을 확인합니다.

## Neon 데이터베이스 연결

Vercel 대시보드에서 프로젝트에 Neon Marketplace integration을 추가하고 데이터베이스를 생성합니다. Vercel 프로젝트의 **Settings → Environment Variables**에서 `DATABASE_URL`이 Production, Preview에 설정되어 있는지 확인합니다. 로컬에서는 같은 변수명을 `.env.local`에 설정합니다.

새 데이터베이스를 처음 준비할 때 로컬 환경변수에 Neon `DATABASE_URL`을 넣고 테이블과 인덱스를 만듭니다:

```powershell
pnpm db:setup
```

이 명령은 `db/schema.sql`을 실행합니다. 또는 Neon 대시보드의 SQL Editor에서 같은 파일 내용을 실행할 수 있습니다. 원본 D1 프로젝트의 SQLite 마이그레이션을 Neon에서 실행하지 마세요.

## Vercel 배포

1. 프로젝트와 생성된 `pnpm-lock.yaml`을 GitHub 저장소에 push합니다.
2. Vercel에서 **Add New → Project**를 눌러 저장소를 Import합니다.
3. Framework Preset이 **Next.js**, Build Command가 `pnpm build`인지 확인합니다.
4. Neon integration을 연결해 `DATABASE_URL`을 추가합니다.
5. 배포 전에 Neon 데이터베이스에 마이그레이션을 한 번 적용합니다.
6. DB 준비가 끝나면 Deploy를 실행하고 퀴즈 생성과 풀이를 테스트합니다.

환경변수에 DB 비밀번호를 소스 코드나 GitHub에 직접 넣지 마세요. 문제 관리 링크의 토큰은 한 번 생성되며 분실 시 복구할 수 없습니다.

## 동작 방식

- Next.js App Router API routes run in the Node.js runtime.
- PostgreSQL statements use the `postgres` driver with short-lived/serverless-friendly connection settings.
- Attempt writes are serialized per play session so concurrent requests cannot exceed the five-attempt limit.
- Drawing data remains JSON text in PostgreSQL, preserving the existing canvas format.
