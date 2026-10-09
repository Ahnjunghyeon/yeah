# 예? 소셜 로그인 연결

현재 버전은 카카오·네이버 로그인, 세션 유지, 마이페이지, 출제·정답 기록, 킵 보관함과 로그아웃을 제공합니다. 비로그인 문제 생성과 풀이도 계속 작동합니다.

## 1. Supabase 인증 제공자

Supabase Dashboard → Authentication → Sign In / Providers:

- **Kakao: Custom OIDC 사용**: 기본 제공 `kakao`는 `account_email` scope를 자동으로 요청하므로 이메일 scope를 쓸 수 없는 앱에는 사용하지 않습니다. 카카오 디벨로퍼스에서 Kakao Login과 OpenID Connect를 활성화한 뒤, Supabase의 **Custom Providers → New Provider → Auto-discovery (OIDC)**에서 다음과 같이 만듭니다.
  - Identifier: `custom:kakao`
  - Issuer URL: `https://kauth.kakao.com`
  - Client ID: 카카오 REST API 키
  - Client Secret: 카카오 Client Secret 코드
  - Scopes: `profile_nickname profile_image` (Supabase가 OIDC 필수 scope `openid`를 자동 추가합니다.)
  - Email optional: 켬
- 카카오 이름과 프로필 사진은 OAuth 완료 후 서버가 provider token으로 Kakao 사용자 정보 API를 조회해 `user_metadata`와 `user_profiles`에 저장합니다. 카카오 개발자 설정에서 프로필 닉네임·사진 제공을 켜고 Supabase `custom:kakao` Scopes에도 `profile_nickname profile_image`를 등록해야 합니다. 사진에 동의하지 않은 사용자는 이니셜로 표시합니다. 이메일을 사용하지 않는 앱이면 `account_email`은 요청하지 않습니다. 친구 목록도 사용하지 않습니다. 닉네임 목적: `로그인 후 계정 화면에 사용자 닉네임을 표시하기 위해 사용합니다.`
- Custom OIDC 제공자 생성 화면에 표시되는 Callback URL을 복사해 Kakao Developers의 해당 REST API 키 Redirect URI에 등록합니다. 기존 Kakao 제공자 callback과 같은 값인지 화면에서 확인하세요.
- **Custom Providers → `custom:naver`**: 네이버 제공자를 활성화합니다. 코드의 제공자 식별자가 정확히 `custom:naver`이므로 대시보드 식별자도 같아야 합니다. Scopes는 `openid profile`입니다. 네이버의 이름·별명·사진 제공 설정을 켜야 합니다. OAuth 완료 후 앱 서버가 provider token으로 네이버 회원 프로필 API를 조회해 `name`, `nickname`, `avatar_url`과 앱 `user_profiles`에 저장합니다.

#### 네이버 로그인 프로필이 표시되지 않을 때

1. 네이버 개발자센터의 **내 애플리케이션 → API 설정**에서 네이버 로그인 프로필의 **별명** 또는 **이름** 제공 항목을 확인합니다. 선택 항목이면 해당 사용자가 동의했는지도 확인하세요.
2. 새 앱 버전을 배포한 뒤 로그아웃하고 네이버로 다시 로그인합니다. OAuth 콜백이 provider token으로 `https://openapi.naver.com/v1/nid/me`를 호출해 중첩된 `response.name`, `response.nickname`, `response.profile_image`를 정규화합니다.
3. Supabase **Authentication → Users**의 사용자 메타데이터에서 `name`, `nickname`, `full_name`, `avatar_url`이 채워졌는지 확인합니다. 토큰이나 전체 사용자 JSON은 공유하지 마세요.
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

로그인만으로 과거에 만든 문제를 계정에 자동 연결하지는 않습니다. 기존 문제는 계속 관리 링크로 확인합니다. 기록·킵 기능을 사용하기 전에 `db/migrations/20261007_account_keep.sql`을 Supabase SQL Editor에서 적용하세요.
