# 이번 변경 사항

## 반영 파일

- `app/games/page.tsx`: 게임 카드의 `방 보기`와 `방 만들기` CTA를 나란히 배치.
- `app/clear-ui.css`: 게임 카드 2열/모바일 1열, CTA 디자인, 실제 게임 헤더의 제목·타이머·나가기 버튼 정렬 스타일 추가.
- `components/profile-menu.tsx`: 프로필 메뉴에 `내 친구` 추가.
- `app/auth/callback/route.ts`: 소셜 로그인 완료 후 홈(`/`)으로 이동.
- `app/login/page.tsx`: 이미 로그인한 사용자가 로그인 페이지에 들어와도 홈(`/`)으로 이동.
- `components/game-room.tsx`: 진행 중 게임에서 방장도 방 닫기 대신 나가기만 가능하게 하고, 참가자가 떠나 라운드가 초기화되면 대기실 안내를 표시.
- `app/api/rooms/[id]/route.ts`: 진행 중 참가자 이탈 시 해당 판을 정리해 남은 사람을 대기실로 돌려보내고, 방장이 이탈하면 방장 권한 이전. 방이 비면 방 삭제. 진행 중 `close` 요청은 서버에서도 차단.

## 확인

- `pnpm lint`: 오류 0건. 기존 `<img>` 사용 관련 경고 11건.
- `pnpm build`: 성공. `preferredRegion` 설정 관련 기존 Next.js 경고가 표시됨.

이 변경에는 Supabase 스키마 변경이나 신규 환경변수가 필요하지 않습니다.
