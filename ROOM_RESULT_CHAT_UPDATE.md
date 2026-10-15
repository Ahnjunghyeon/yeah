# 결과 화면 채팅 및 입력 표시 업데이트

1. 기존 `20261014_room_prompts_and_chat.sql`을 적용한 Supabase 프로젝트에서 `db/migrations/20261014_room_result_reactions.sql`, `db/migrations/20261015_result_chat_typing.sql`을 순서대로 실행합니다. 이미 첫 파일을 실행했다면 두 번째 파일만 실행합니다.
2. 이 소스를 GitHub에 반영하고 Vercel을 재배포합니다.
3. 서로 다른 계정으로 게임을 마친 뒤 결과창에서 텍스트와 이모티콘 버튼을 보내 봅니다. 다른 참가자에게 채팅이 나타나는지, 입력 중에는 이름과 점 3개 표시가 잠시 보이는지 확인합니다.

이모티콘 버튼은 채팅 메시지로 전송되며, 결과 참여자 표시 위에는 별도의 가벼운 리액션 애니메이션도 나타납니다. 메시지와 입력 상태는 Realtime으로만 전달하고 저장하지 않습니다. 입력 중 신호는 브라우저에서 최대 1.2초에 한 번 보내도록 제한했습니다. Realtime 연결이 실패하면 자동으로 두 번 재연결을 시도합니다.

Supabase SQL Editor 확인:

```sql
select pg_get_functiondef('public.room_result_chat_access(text)'::regprocedure);

select policyname, cmd from pg_policies
where schemaname='realtime' and tablename='messages'
  and policyname='room drawers chat receive';
```

함수 정의에 `ye-room-result-chat:`가 있고, 정책은 `SELECT`여야 합니다. 브라우저에서는 결과 채널에 직접 쓰지 않으며 인증 서버가 발신자 ID를 지정합니다.
