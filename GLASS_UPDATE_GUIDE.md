# 예? — Glass UI 업데이트 적용 안내

## 기준 및 범위

- 기준 소스: 첨부한 `yeah__app.zip`.
- 디자인 기준: `GLASS_UI_PHOTO_SEGMENTED_V2_UNIFIED(1).md`.
- 기존 화면 구성, 문구, 라우트, 로그인, 퀴즈 API, DB 스키마 및 게임 처리 로직을 유지했습니다.
- 이번 작업은 소스 제공입니다. GitHub 푸시와 Vercel 배포는 실행하지 않았습니다.

## 적용된 디자인

- 따뜻한 다크 배경과 청회색 빛, 반투명 Glass 패널, 얇은 밝은 테두리.
- 기존 베리 브랜드색을 유지한 주요 버튼, 밝은 로즈 강조 글자, 민트·블루 보조 동작.
- 홈, 로그인, 마이페이지, 기록, 킵, 친구, 알림, 설정, 출제, 풀이, 결과, 관리 및 약관 화면에 공통 스타일 적용.
- 입력 필드·상태 표시·hover·focus·pressed·disabled·오류·로딩 스타일 정리.
- 기존 등장 모션은 작은 이동과 페이드로 정리하고 OS 및 앱의 모션 줄이기 설정 반영.
- 그림 편집기는 흰 종이를 유지합니다. 기존 지우개와 저장된 그림의 색 표현을 보존하기 위한 예외입니다.
- 최근 색상과 상세 팔레트, 굵기·브러시 도구의 터치 크기 및 재질 조정.
- Pretendard Variable을 앱 내부에 포함하여 외부 CDN 실패에 따른 폰트 누락 방지. 라이선스는 `public/fonts/Pretendard-LICENSE.txt`에 포함.

### Photo Glass 전환 버튼

단어·그림 전환 위치는 그대로 두었습니다. 평상시에는 흰 캡슐과 회색 선택 면, 누르면 배경만 부풀고 하나의 유리 렌즈가 움직입니다. 아이콘·문구는 확대하거나 복제하지 않습니다.

- 탭·드래그: 손을 놓을 때 한 번 선택 확정.
- 세로 방향으로 컨트롤 밖 32px 이상 벗어나 놓거나 pointercancel 발생 시 원래 선택 유지.
- 프레임 시간 기반 감쇠 추적 및 연속 터치 시 타이머 정리.
- 방향키, Home/End, Enter/Space 지원.
- 선택 상태와 드래그 미리보기를 분리하고 접근성 선택 상태는 실제 확정된 값에 연결.

## 적용 방법 — Windows / VS Code

1. 현재 개발 서버가 실행 중이면 터미널에서 `Ctrl+C`로 종료합니다.
2. 기존 프로젝트를 백업합니다. Git을 사용한다면 변경사항을 확인하고 백업 커밋을 만들어 둡니다.
3. 이 ZIP을 별도 폴더에 압축 해제합니다. **안쪽의 app, components, public, package.json 등이 있는 내용물을 기존 프로젝트 루트에 덮어씁니다.** 폴더를 중첩해서 넣지 않습니다.
4. 기존 `.env.local`, `.env.development.local`, `.git`, `.vercel`을 유지합니다. 이 ZIP에는 실제 비밀번호/환경변수 파일이 없습니다.
5. 프로젝트 루트의 VS Code 터미널에서 실행합니다.

```powershell
pnpm install
pnpm dev
```

DB 생성·마이그레이션·Supabase 설정 변경은 필요하지 않습니다. 기존에 로그인과 문제 생성이 동작하던 환경변수를 그대로 사용합니다.

기존 스타일이 남아 보이면 브라우저에서 `Ctrl+Shift+R`로 새로고침합니다. 계속되면 개발 서버를 종료한 상태에서 생성 캐시만 정리한 뒤 다시 실행합니다.

```powershell
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
pnpm dev
```

배포 전 로컬에서 `pnpm build`를 실행하고, 기존 GitHub/Vercel 배포 흐름으로 반영합니다. 커밋에는 실제 `.env` 파일을 포함하지 않습니다.

## 변경 파일

| 파일 | 내용 |
| --- | --- |
| app/glass-theme.css | 신규 전체 테마. 색상/재질/모션/반응형 수정은 이 파일에서 수행 |
| components/photo-glass-segmented.tsx | 신규 2개 보기 전환 컨트롤 |
| app/layout.tsx | Glass 테마 로드 및 루트 테마 속성 |
| app/create/create-challenge.tsx | 기존 단어·그림 전환부를 새 컨트롤로 연결 |
| app/globals.css | 기존 레이아웃 유지, 폰트만 로컬 파일로 로드 |
| components/drawing-board.tsx | 굵기 슬라이더 색상을 테마 변수로 연결 |
| public/fonts/ | 기존 Pretendard 폰트와 라이선스 |

`app/api`, `app/auth`, `db`, `lib`, `proxy.ts`, package.json 및 pnpm-lock.yaml은 원본을 유지합니다.

## 롤백

첨부했던 원본 `yeah__app.zip`의 소스 내용물을 프로젝트 루트에 덮어씌우면 원래 디자인과 컨트롤로 돌아갑니다. 현재 정상 동작하는 환경변수 파일은 유지하고, 원본 ZIP 안의 오래된 환경변수 파일로 덮어쓰지 마세요.

추가된 `app/glass-theme.css`, `components/photo-glass-segmented.tsx`, `public/fonts/PretendardVariable.woff2`, `public/fonts/Pretendard-LICENSE.txt` 및 이 안내 문서는 원본 복구 후 정리할 수 있습니다. 원본 layout/globals가 복원되면 신규 테마는 로드되지 않습니다. 실행 중인 서버를 재시작하세요.

## 검증 범위

- Next.js 16.3.4 production build 통과, TypeScript 통과.
- 신규 전환 컴포넌트 ESLint 통과.
- Chromium에서 320/390/768/1440px 가로 넘침 검사 및 홈/출제/로그인/개인정보 화면 확인.
- 단어·그림 탭, 방향키/Home, 드래그 중 선택 미확정, 세로 이탈 취소 확인.
- 그림 편집기: 320×568, 390×844, 844×390, 768×1024에서 도구/팔레트 잘림 확인 및 획 입력 확인.
- 모션 줄이기 동작, 테스트 API 응답을 이용한 정답 결과·순위 화면 확인. 검증 중 브라우저 런타임 오류 없음.
- API/auth/DB 원본 파일 비교로 변경 없음 확인.
- 실제 Kakao/Naver OAuth, 운영 DB 쓰기·읽기, 실물 iPhone Safari와 Android 브라우저는 이번 검증에 포함하지 않았습니다. 정상 환경변수를 가진 로컬 또는 Preview 배포에서 확인해 주세요.
- 원본의 `preferredRegion` 설정에 관한 Next.js deprecation 경고는 남아 있으며 빌드 오류는 아닙니다.

`docs/glass-preview`에 실제 실행 화면 캡처를 포함했습니다. 화면의 샘플 데이터는 테스트에만 사용했으며 앱 소스에 데모 계정·데이터·검증용 라우트는 추가하지 않았습니다.
