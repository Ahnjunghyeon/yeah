# 예? 소셜 로그인 연결

현재 버전은 카카오·네이버 로그인, 세션 유지, 계정 화면, 로그아웃까지 제공합니다. 비로그인 문제 생성과 풀이도 계속 작동합니다. 사용자별 출제 기록·풀이 기록·킵 보관함은 아직 연결되지 않았습니다.

## 1. Supabase 인증 제공자

Supabase Dashboard → Authentication → Sign In / Providers:

- **Kakao: Custom OIDC 사용**: 기본 제공 `kakao`는 `account_email` scope를 자동으로 요청하므로 이메일 scope를 쓸 수 없는 앱에는 사용하지 않습니다. 카카오 디벨로퍼스에서 Kakao Login과 OpenID Connect를 활성화한 뒤, Supabase의 **Custom Providers → New Provider → Auto-discovery (OIDC)**에서 다음과 같이 만듭니다.
  - Identifier: `custom:kakao`
  - Issuer URL: `https://kauth.kakao.com`
  - Client ID: 카카오 REST API 키
  - Client Secret: 카카오 Client Secret 코드
  - Scopes: `profile_nickname` (Supabase가 OIDC 필수 scope `openid`를 자동 추가합니다.)
  - Email optional: 켬
- Kakao 동의항목은 `profile_nickname`만 선택 동의로 설정하면 됩니다. 이 로그인 흐름은 `account_email`과 `profile_image`를 요청하지 않으며, 앱도 카카오 친구 목록을 사용하지 않으므로 친구 목록 항목은 **사용 안 함**으로 둡니다. 닉네임 목적: `로그인 후 계정 화면에 사용자 닉네임을 표시하기 위해 사용합니다.`
- Custom OIDC 제공자 생성 화면에 표시되는 Callback URL을 복사해 Kakao Developers의 해당 REST API 키 Redirect URI에 등록합니다. 기존 Kakao 제공자 callback과 같은 값인지 화면에서 확인하세요.
- **Custom Providers → `custom:naver`**: 네이버 OIDC 제공자를 활성화합니다. 코드의 제공자 식별자가 정확히 `custom:naver`이므로 대시보드 식별자도 같아야 합니다.
- 네이버의 Callback URL도 네이버 개발자센터에 등록합니다. Kakao와 Naver 각각 Supabase 화면에 표시된 값을 사용하세요.

## 2. Supabase URL Configuration

Authentication → URL Configuration:

```text
Site URL: https://yeah-lyart.vercel.app
Redirect URLs:
https://yeah-lyart.vercel.app/auth/callback
http://localhost:3000/auth/callback
```

실제 다른 운영 도메인으로 로그인할 때는 해당 도메인의 `/auth/callback`도 추가합니다. 카카오·네이버 개발자센터의 Callback URL은 Supabase의 `/auth/v1/callback`이고, 위 Redirect URL은 Supabase 인증 후 앱으로 돌아오는 주소입니다.

## 3. Vercel 환경 변수와 로컬 개발

Vercel 프로젝트 → Settings → Environment Variables에서 다음 세 값을 Production에 등록하고 **새 배포**를 실행합니다. Preview에서도 로그인할 경우 Preview 환경에도 등록하고 해당 Preview 도메인의 Redirect URL도 추가합니다.

```text
DATABASE_URL=...  (기존 서버 전용 DB 연결 문자열)
NEXT_PUBLIC_SUPABASE_URL=https://kwamwdnaorchulyqfggz.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...  (Supabase API Keys의 게시 가능 키)
```

로컬에는 `.env.development.local`에 같은 변수를 넣거나, Vercel CLI와 연결된 프로젝트에서 `vercel env pull .env.development.local`을 실행합니다. `pnpm install` 후 `pnpm dev`로 확인합니다. `NEXT_PUBLIC_` 변수의 키는 브라우저에 공개되는 게시 가능 키만 사용하세요. DB 비밀번호와 제공자 Client Secret은 코드 및 공개 변수에 넣지 않습니다.

## 4. 확인 순서

1. Supabase에서 `custom:kakao` OIDC 제공자를 만든 뒤 `/login`에서 카카오를 눌러 인증 후 `/account`로 이동하는지 확인합니다.
2. 로그아웃한 후 네이버를 눌러 같은 동작을 확인합니다.
3. 새로고침해도 로그인 상태가 유지되는지, 로그아웃 후 `/account`가 `/login`으로 이동하는지 확인합니다.
4. 로그인하지 않은 브라우저에서 `/create`와 친구의 `/p/[id]` 링크가 작동하는지 확인합니다.

로그인만으로 과거에 만든 문제를 계정에 자동 연결하지는 않습니다. 기존 문제는 계속 관리 링크로 확인합니다. 기록과 킵 기능을 만들 때는 사용자 ID 컬럼·보관 테이블을 추가하고 서버 API에서 인증된 사용자와 데이터 소유자를 확인해야 합니다.
