# 결과 화면 리액션 업데이트

1. Supabase SQL Editor에서 기존 `db/migrations/20261014_room_prompts_and_chat.sql`까지 적용됐는지 확인합니다.
2. `db/migrations/20261014_room_result_reactions.sql` 전체를 실행합니다. 기존 방·그림·채팅 기록은 지우지 않습니다.
3. 이 소스를 GitHub에 올리고 Vercel을 다시 배포합니다. 로컬에서도 같은 코드를 실행합니다.
4. 서로 다른 로그인 계정 두 개로 같은 방을 마친 뒤, 결과 창에서 한 명이 이모티콘을 누르면 다른 화면의 해당 참가자 이름 위에 나타나는지 확인합니다. 다른 참가자의 이름으로 나타나면 안 됩니다.

리액션은 서버에서 로그인 계정과 방 참가 여부, 현재 라운드, 게임 종료 상태를 확인합니다. 전송 간격은 같은 참가자 기준 최소 0.6초이며 DB에는 마지막 전송 시각만 남습니다. 이모티콘 자체는 실시간 방송이며 대화 기록으로 저장하지 않습니다. 전용 채널에는 참가자 읽기 정책만 있고 브라우저 직접 쓰기 정책은 없습니다.

확인 SQL:

```sql
select to_regclass('public.room_reaction_cooldowns') as reaction_cooldowns;

select policyname, cmd from pg_policies
where schemaname='realtime' and tablename='messages'
  and policyname='room result reactions receive';
```

첫 결과는 테이블 이름, 두 번째 결과는 `room result reactions receive | SELECT`여야 합니다. 방 상태 채널의 기존 그림 복구·상태 알림 정책은 건드리지 않습니다. 운영 Supabase에 직접 접속할 수 없어 실제 계정 간 송수신은 배포 후 확인해야 합니다.
