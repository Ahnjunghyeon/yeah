# 예? (Yeah)

그림 마피아·그림 이어맞추기 실시간 게임과 단어·그림 퀴즈를 제공하는 Next.js 앱입니다.

## 로컬 실행 (Windows PowerShell)

Node.js 22.13 이상과 pnpm 11.25를 준비하세요.

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env.local
# .env.local의 DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY 입력
pnpm dev
```

DB 생성/마이그레이션은 `db/schema.sql` 및 `db/migrations/`를 확인하세요. 인증 제공자 설정은 `AUTH_SETUP.md`, Vercel·Supabase 연결은 `SUPABASE_VERCEL_GUIDE.md`를 참고하세요. 비밀번호와 환경변수 파일은 Git이나 ZIP에 넣지 마세요.

## 배포 전 검사

```powershell
pnpm build
pnpm lint
```

게임 → 방 만들기 또는 하단 중앙의 방 만들기로 새 방을 만듭니다. 게임 진행 중에는 네비게이션이 숨겨져 플레이에 집중하도록 설계했습니다. 새 방 생성 화면에서는 게임 종류를 먼저 선택해야 합니다.

정리된 파일과 제외 이유는 `CLEAN_SOURCE_NOTES.md`에서 확인할 수 있습니다.
