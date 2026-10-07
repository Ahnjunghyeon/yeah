# 예? 앱 Supabase DB · Vercel 배포 가이드

이 문서는 예? 앱을 Next.js로 실행하고, Supabase PostgreSQL을 데이터베이스로 연결해 Vercel에 배포하는 과정을 정리합니다. 실제 비밀번호, 전체 연결 URI, API 키는 이 문서나 GitHub에 기록하지 마세요.

## 1. 전체 구성

- **앱**: Next.js, Vercel에 배포
- **데이터베이스**: Supabase PostgreSQL
- **서버 연결**: Next.js 서버 API가 `DATABASE_URL`로 PostgreSQL에 직접 연결
- **브라우저**: Supabase DB 비밀번호나 `DATABASE_URL`을 받지 않음

문제, 풀이 세션, 정답 시도는 PostgreSQL에 저장됩니다. DB 연결은 서버에서만 이루어지므로 이 앱은 브라우저용 Supabase publishable key를 사용해 DB에 직접 접근하는 구조가 아닙니다.

## 2. Supabase 프로젝트와 테이블 준비

1. Supabase에서 프로젝트를 만듭니다.
2. **SQL Editor**를 열고 앱의 테이블 생성 SQL을 한 번 실행합니다.
3. 다음 테이블과 인덱스가 있는지 확인합니다.

   - `questions`: 문제와 정답, 힌트, 그림 데이터
   - `sessions`: 문제를 푸는 사람별 세션
   - `guesses`: 정답 시도 기록

현재 SQL은 `CREATE TABLE IF NOT EXISTS`와 `CREATE INDEX IF NOT EXISTS`를 사용하므로, 이미 만들어졌다면 전체 테이블을 삭제하고 다시 만들 필요가 없습니다.

### RLS 확인

Supabase에서 `questions`, `sessions`, `guesses`의 RLS가 `true`인 상태는 RLS가 활성화됐다는 뜻입니다. 이 앱은 서버에서 PostgreSQL 연결 URI로 접속하므로, 브라우저용 `anon` 역할에 공개 정책을 추가할 필요가 없습니다. DB 자격 증명을 클라이언트 코드에 노출하거나 `NEXT_PUBLIC_` 변수로 설정하지 마세요.

SQL Editor에서 상태를 확인할 때:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('questions', 'sessions', 'guesses');
```

세 테이블 모두 `rowsecurity = true`인지 확인합니다. 테이블이 조회되지 않으면 다른 Supabase 프로젝트를 보고 있는지, SQL 실행이 완료됐는지 확인하세요.

## 3. Supabase 연결 URI 가져오기

1. Supabase 프로젝트에서 **Connect**를 엽니다.
2. **Transaction pooler**를 선택합니다. Vercel 같은 서버리스 실행 환경에서는 pooler URI를 사용합니다.
3. 표시된 PostgreSQL URI 전체를 복사합니다. 일반적인 형식은 다음과 같습니다.

   ```text
   postgresql://사용자명:비밀번호@호스트:6543/postgres
   ```

4. URI에 `[YOUR-PASSWORD]`가 있다면 대괄호를 포함한 자리표시자만 실제 **Database password**로 바꿉니다. Supabase 계정 로그인 비밀번호, publishable key, secret key를 넣는 자리가 아닙니다.
5. 사용자명, 호스트, 포트, 데이터베이스 이름은 직접 추측해 조합하지 말고 Connect 화면에서 복사한 값을 유지합니다.

### 비밀번호 특수문자 인코딩

비밀번호를 URI의 비밀번호 칸에 넣을 때는 URL 인코딩을 적용해야 합니다. 예를 들어 원래 문자가 다음과 같다면 URI 안에서는 아래처럼 씁니다.

| 원래 문자 | URI 안의 값 |
|---|---|
| `!` | `%21` |
| `%` | `%25` |
| `$` | `%24` |
| `@` | `%40` |
| `#` | `%23` |

비밀번호 전체를 한 번만 인코딩하고, 이미 인코딩된 `%21` 등을 다시 인코딩하지 않습니다. 예를 들어 원래 `%`를 `%25`로 바꾼 뒤 다시 인코딩하면 `%2525`가 되어 다른 비밀번호가 됩니다. URI 전체를 인코딩해서도 안 됩니다.

## 4. 로컬 VS Code 설정

PowerShell에서 프로젝트 폴더로 이동합니다.

```powershell
cd C:\Users\사용자\OneDrive\Desktop\yoiyoi-vercel
```

프로젝트에 `.env.development.local`을 만들거나 열고 다음 한 줄을 입력합니다.

```env
DATABASE_URL=postgresql://사용자명:인코딩한비밀번호@호스트:6543/postgres
```

`.env` 로더는 일반적으로 따옴표를 지원하지만, 헷갈림을 줄이기 위해 따옴표 없이 적는 것을 권장합니다. URI 자체에 따옴표가 포함되면 안 됩니다. 특히 `postgresql:"//...`처럼 `postgresql:` 뒤에 따옴표가 들어가면 잘못된 값입니다.

`.env.local`과 `.env.development.local` 둘 다 `DATABASE_URL`이 있다면 값이 서로 다른지 확인합니다. 개발 환경에서는 `.env.development.local` 값이 우선될 수 있어, 한 파일만 고쳤는데 예전 DB 주소가 계속 사용될 수 있습니다. 가능하면 개발용 값을 한 파일에서만 관리하세요.

`.env*` 파일은 Git에 커밋하지 않습니다. 프로젝트의 `.gitignore`가 이를 제외하는지 확인합니다.

환경변수를 바꾼 뒤 개발 서버를 완전히 재시작합니다.

```powershell
# 실행 중인 서버에서 Ctrl+C
pnpm dev
```

`vercel env pull .env.development.local`을 사용하면 Vercel의 Development 변수들을 로컬 파일로 가져올 수 있습니다. 이후 로컬에서 값을 직접 수정했다면, 다음 pull이 그 값을 덮어쓸 수 있으니 주의합니다.

## 5. Vercel 환경변수 설정

1. Vercel에서 **yeah 프로젝트 → Settings → Environment Variables**로 이동합니다.
2. 변수 이름을 정확히 `DATABASE_URL`로 설정합니다.
3. Value에는 `DATABASE_URL=` 접두어 없이, 연결 URI만 넣습니다.
4. Vercel 입력창에는 URI 바깥의 큰따옴표를 넣지 않습니다.
5. 실제 운영 주소에서 쓸 값이면 **Production**을 선택합니다. Preview 배포에서도 테스트할 경우 **Preview**도 선택합니다.
6. 저장한 뒤 새 배포를 실행하거나 해당 배포에서 **Redeploy**합니다. 이미 만들어진 배포에는 변경된 환경변수가 자동으로 소급 적용되지 않습니다.

예시(자리표시자만 사용):

```text
이름: DATABASE_URL
값: postgresql://사용자명:인코딩한비밀번호@호스트:6543/postgres
환경: Production (필요하면 Preview도)
```

Vercel 환경변수 Value가 다음처럼 따옴표까지 포함하면 안 됩니다.

```text
"postgresql://.../postgres"
```

따옴표가 URI 문자열에 포함되면 드라이버가 이를 URL로 해석하지 못해 `ERR_INVALID_URL`이 발생할 수 있습니다.

## 6. 오류가 발생했을 때 확인 순서

문제 생성 화면의 `Failed to execute 'json' on 'Response': Unexpected end of JSON input`은 대개 화면 코드가 서버 응답을 JSON으로 읽으려 했지만, 서버가 빈 응답이나 JSON이 아닌 오류 페이지를 반환했을 때 나타나는 2차 증상입니다. 이 메시지만으로 DB 원인을 특정할 수 없습니다. Vercel의 해당 배포 **Runtime Logs**에서 같은 시각의 API 오류를 확인합니다.

| 오류 | 의미와 확인할 점 |
|---|---|
| `DATABASE_URL 환경변수가 설정되지 않았습니다` | 로컬 파일 또는 Vercel 해당 환경에 변수가 없습니다. 변수 이름과 환경 범위를 확인합니다. |
| `ESSLREQUIRED` | DB 서버가 TLS/SSL 연결을 요구합니다. 앱에서 실제로 사용하는 `db/index.ts` 설정이 적용됐는지 확인합니다. 다른 파일(`index.js`)만 수정하면 TypeScript 앱 코드에 반영되지 않을 수 있습니다. |
| `URIError: URI malformed` | URI 안의 `%` 인코딩이 잘못됐거나 불완전한 `%` 시퀀스가 있습니다. 비밀번호를 정확히 한 번 인코딩합니다. |
| `ERR_INVALID_URL` / `TypeError: Invalid URL` | URI 문자열 자체가 잘못됐을 수 있습니다. 로그의 입력에 앞뒤 큰따옴표나 공백이 포함됐는지 확인합니다. 비밀값이 로그에 찍혔다면 즉시 DB 비밀번호를 재설정합니다. |
| `28P01 password authentication failed` | Supabase가 접속 자격 증명을 거부했습니다. Connect의 정확한 URI, DB 비밀번호 최신 여부, 사용자명, 비밀번호 인코딩, 배포 환경변수 적용 여부를 확인합니다. 이 오류만으로 사용자명과 비밀번호 중 어느 것이 틀렸는지 확정할 수 없습니다. |
| `Unexpected end of JSON input` | 클라이언트가 서버 오류 응답을 JSON으로 읽지 못한 2차 증상일 수 있습니다. 브라우저 메시지만 보지 말고 같은 요청 시각의 API/Runtime 로그를 확인합니다. |

### `28P01`일 때 권장 확인 절차

1. 로컬은 동작하지만 Vercel만 실패하는지 확인합니다.
2. Supabase **Connect → Transaction pooler**에서 URI 전체를 다시 복사합니다.
3. 최근 재설정한 Database password를 URI에 반영하고, 특수문자는 한 번만 인코딩합니다.
4. Vercel `DATABASE_URL`의 환경 범위가 실제 요청 주소와 일치하는지 확인합니다. 운영 주소라면 Production입니다.
5. 새 배포 후 그 배포의 Runtime Logs를 확인합니다.
6. 로컬과 Vercel에서 오류가 모두 같다면 두 환경이 같은 Supabase 프로젝트와 같은 최신 비밀번호를 쓰는지 확인합니다. 실제 값을 서로 복사해 대조하거나 채팅에 붙이지 말고, Supabase에서 URI를 새로 받아 각각 안전하게 입력합니다.

## 7. 이번 진행에서 확인된 문제와 교훈

- 처음에는 로컬 환경에 `DATABASE_URL`이 없어 요청이 실패했습니다. `vercel env pull`이 완료돼도 원하는 DB 변수가 실제 파일에 들어왔는지는 별도로 확인해야 합니다.
- SSL 오류가 났을 때는 연결 설정을 수정해야 했습니다. 단, 수정 대상은 실행에 쓰이는 `db/index.ts`인지 확인해야 합니다.
- 비밀번호에 `%` 같은 문자가 있으면 URI 인코딩이 필요합니다. 인코딩 오류는 `URI malformed`를 만들 수 있습니다.
- `ERR_INVALID_URL` 로그에는 URI 바깥의 큰따옴표가 실제 값에 포함된 흔적이 있었습니다. Vercel Value에는 따옴표 없이 연결 URI만 저장해야 합니다.
- 이후 `28P01`은 URI 파싱을 통과하고 서버 인증에서 거부된 오류입니다. 앞의 URL 형식 오류와는 다른 단계이므로 각각 따로 진단해야 합니다.
- 문제 생성 화면의 JSON 파싱 오류는 서버의 원래 오류를 가릴 수 있습니다. 항상 Vercel Runtime Logs의 근본 오류를 확인합니다.
- Supabase 테이블에 RLS가 켜져 있다는 사실만으로 공개 API 정책을 추가할 필요는 없습니다. 이 앱은 서버 측 DB 접속을 사용합니다.
- 전체 연결 URI/비밀번호를 채팅, 스크린샷, Vercel 로그, GitHub에 올리지 않습니다. 노출된 자격 증명은 사용 중지하고 재설정한 뒤 로컬과 Vercel의 값을 교체합니다.

## 8. 최종 점검 체크리스트

- [ ] Supabase SQL Editor에서 `questions`, `sessions`, `guesses` 테이블이 존재함
- [ ] 세 테이블의 RLS가 활성화됨
- [ ] 앱 서버가 사용하는 URI가 Supabase Transaction pooler에서 복사한 최신 주소임
- [ ] URI의 비밀번호 자리에 최신 Database password가 들어가고 특수문자가 한 번만 인코딩됨
- [ ] 로컬 `DATABASE_URL`에 불필요한 따옴표·공백이 없고, 오래된 중복 값이 없음
- [ ] Vercel 변수 이름이 `DATABASE_URL`이고 Value에는 URI만 있음
- [ ] Vercel의 Production 범위가 설정됨 (Preview 사용 시 Preview도 설정)
- [ ] 환경변수 수정 후 새 배포가 완료됨
- [ ] 새 배포에서 문제 생성, 공유 링크 열기, 정답 제출을 확인함
- [ ] `.env*` 파일 및 DB 비밀번호가 GitHub에 올라가지 않음

## 주의: 프로젝트 문서 확인

현재 저장소의 기존 `README.md`와 `.env.example`에는 Neon 기준 설명이 남아 있습니다. 실제 운영 DB가 Supabase라면 해당 문구는 현재 구성과 다를 수 있으므로, 설치·배포 안내를 따를 때 이 점을 유의합니다.
