# 그림 마피아 제시어·채팅 업데이트

## 적용 순서

1. 기존 Supabase 프로젝트에 `db/UPDATE_V19.sql` 또는 그에 해당하는 이전 마이그레이션까지 적용됐는지 확인합니다.
2. Supabase SQL Editor에서 **`db/migrations/20261014_room_prompts_and_chat.sql` 전체**를 실행합니다. 기존 퀴즈·친구·방 데이터는 지우지 않습니다. 테이블과 정책을 추가하고 기존 방 접근 함수를 최신 상태로 교체합니다.
3. 이 소스를 GitHub에 올려 Vercel 배포를 갱신합니다. 로컬도 같은 소스로 실행합니다. 코드를 먼저 배포하면 게임 시작 시 `room_word_history` 테이블이 없어 오류가 날 수 있습니다.
4. 로컬 세 계정 또는 본인과 봇 둘을 이용해 대기실 채팅 → 준비 → 시작 → 역할 확인 → 그림 제출 → 채팅 → 다음 판을 확인합니다. 서로 다른 계정에서 선이 바로 보이는지는 봇 테스트와 별도로 확인합니다.

새 DB라면 최신 `db/schema.sql` 후 `db/UPDATE_V19.sql`을 실행하고, 마지막에 이 마이그레이션을 실행합니다. `UPDATE_V19.sql`을 다시 실행해도 최신 채팅 권한이 유지되도록 스크립트 끝부분도 동기화했습니다. 두 파일은 반복 실행해도 기존 채팅 기록이나 퀴즈 데이터는 지우지 않습니다.

## 변경 내용

- 마피아로 선택된 사람에게만 그림을 그리는 동안 **당신은 마피아입니다.**를 표시합니다. 다른 사람에게는 역할과 상대 단어를 공개하지 않습니다.
- 그림으로 표현할 수 있는 비슷한 단어 쌍을 17개에서 **60개**로 늘렸습니다. 캐릭터 이름은 이름·그림 주제 텍스트로만 쓰며 공식 이미지나 로고를 추가하지 않았습니다.
- 방 생성 시 단어는 비워 두고 **게임 시작 직전** 실제 참가자의 최근 기록을 확인합니다. 한 참가자라도 지난 30일에 본 단어 쌍은 후보에서 제외하고, 분야를 돌아가며 뽑습니다. 모든 쌍을 썼다면 가장 오래된 후보를 다시 사용합니다. `room_word_history`는 사용자당 단어 쌍별 최신 시각 1개 행만 보관합니다.
- 대기실 참가자는 채팅할 수 있습니다. 게임 시작 시 화면의 대화는 지워집니다. 마피아는 본인의 그림을 제출한 뒤 채팅하고, 릴레이는 마지막 정답 차례에 그림 담당자끼리 채팅합니다. 대화 내용은 앱 DB에 저장하지 않습니다. 메시지는 인증된 서버가 발신자를 지정하며, 동일 사용자는 0.8초 간격으로 보낼 수 있습니다.
- 제출 전 마피아 참가자는 그림 채널의 읽기 권한이 없으므로 구독하지 않습니다. 이때는 명시적인 `httpSend()`로 그림을 방송하고, 제출한 뒤 채널을 구독해 다른 참가자의 그림을 받습니다. 기존 `send()`의 자동 REST 전환 경고가 사라집니다. 선 저장용 DB 복구 경로는 그대로 유지합니다.

## 점검

```sql
select to_regclass('public.room_word_history') as word_history,
       to_regclass('public.room_chat_cooldowns') as chat_cooldowns;

select policyname,cmd from pg_policies
where schemaname='realtime' and tablename='messages'
  and policyname in ('room drawers chat receive','room drawers chat send');

select
  position('ye-room-lobby-chat:' in pg_get_functiondef(
    'public.room_realtime_access(text,text)'::regprocedure)) > 0 as lobby_chat_rule,
  position('ye-room-mafia-chat:' in pg_get_functiondef(
    'public.room_realtime_access(text,text)'::regprocedure)) > 0 as mafia_chat_rule;
```

첫 조회는 두 테이블 이름이 나와야 합니다. 두 번째 조회에는 `room drawers chat receive | SELECT`만 있어야 합니다. `lobby_chat_rule`과 `mafia_chat_rule` 모두 `true`여야 합니다. 질문에 나온 `Unauthorized ... ye-room-lobby-chat...`는 앱의 채팅 메시지 전송 전, Supabase가 비공개 Broadcast 채널의 읽기 구독을 거부했다는 뜻입니다. 이 경우 위 마이그레이션을 다시 실행한 뒤 새로고침하세요. 이 프로젝트에는 운영 Supabase 접속 정보가 없어 실제 서버 정책은 직접 검증하지 못했습니다.
