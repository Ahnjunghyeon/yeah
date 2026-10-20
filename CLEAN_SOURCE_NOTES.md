# 정리된 전체 소스

기준: 사용자가 제공한 Yeah_app(5).zip. 이번 변경은 디자인과 정리이며 DB 스키마/게임 규칙은 변경하지 않았습니다.

## 수정
- `app/desktop-ui.css`, `app/layout.tsx`: 1100px 이상 데스크톱에서 좌측 메뉴를 가로 아이콘·텍스트 사이드바로 넓히고, 홈 게임 카드를 낮은 가로형으로 재배치했습니다. 카드 이미지 표시 크기를 제한해 과도한 확대를 막았습니다. 769–1099px의 좁은 웹 화면에는 슬림 메뉴와 축소 아이콘을 적용하며 모바일 스타일은 유지합니다.
- `components/app-navigation.tsx`, `app/clear-ui.css`: 중앙 방 만들기 메뉴는 유지하고, 모바일 하단 바를 화면에서 살짝 떨어진 라운드 흰색 패널로 재디자인했습니다. 바탕은 불투명하며, 활성·hover 색은 항목의 가장자리에서 자연스럽게 사라지는 라벤더 그라데이션으로 표현합니다. hover 시 항목이 살짝 커지고 데스크톱 세로 메뉴는 유지됩니다.
- `app/mini-quiz.css`: 사용하지 않는 옛 커서 효과 스타일 제거.

## ZIP에서 제외
- `components/ui/` 전체(61개), `hooks/use-mobile.ts`, `lib/utils.ts`, `components/center-focused-input.tsx`, `components/cursor-ring-field.tsx`, `components/landing-cursor-field.tsx`: 현재 화면·API에서 참조하지 않는 컴포넌트.
- `app/room-ui.css`: 어느 레이아웃에서도 가져오지 않는 이전 스타일. 실제 UI 스타일 CSS는 모두 유지.
- 오래된 업데이트 기록과 디자인 시안 MD, 이전 패치 설명 TXT, `docs/glass-preview/`: 실행·설정에는 불필요.
- 사용처가 없는 이전 홈·로고 PNG와 Next 기본 SVG. 실제 화면에서 사용하는 게임·로고·마피아 결과 이미지는 유지.
- 위 UI 컴포넌트만을 위해 설치되던 패키지 및 미사용 `tw-animate-css`. `pnpm-lock.yaml` 갱신.
- 설치·빌드 산출물 및 환경변수: `node_modules`, `.next`, `.vercel`, `next-env.d.ts`, `.env.local`, `.env.development.local`.

## 보존
- 현재 UI에서 사용하는 9개의 CSS, 모든 앱·API·실시간 통신 소스, 게임 및 퀴즈 이미지, Pretendard 폰트.
- DB 전체 스키마와 모든 마이그레이션, `db:setup` 스크립트.
- `AGENTS.md`, `CLAUDE.md`, 설치 문서, 소셜 로그인·Supabase 운영 가이드, 법률 게시 체크리스트.
- `docs/lens-control-first-update-backup.css`: 예전 렌즈 컨트롤 백업 요청에 따라 보관.

## 주의
기존 프로젝트에 ZIP을 덮어쓰는 작업은 이전 파일을 지우지 않습니다. `components/ui/`, `lib/utils.ts` 등이 Git에 남아 있으면 제거된 의존성을 참조해 Vercel TypeScript 빌드가 실패합니다. 새 폴더에 압축을 풀어 필요한 환경변수와 Git 연결을 옮기거나, 기존 저장소에서 사용하지 않는 파일을 삭제한 뒤 `pnpm build`를 확인하세요.
DB가 이미 있는 운영 환경에서 `schema.sql`을 중복 실행하지 마세요. 적용하지 않은 마이그레이션만 확인해 적용하세요.
이 ZIP에는 비밀 환경변수가 없으므로 기존 로컬·Vercel 설정을 유지해야 합니다. 실제 네이버/카카오 로그인과 다중 접속 게임은 배포 환경에서 별도 검증해야 합니다.
