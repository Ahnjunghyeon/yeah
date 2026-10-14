# 실시간 그림 진단과 홈 Cursor Ring 적용

## 적용 내용

- 그림 및 방 상태 채널이 `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`를 반환하면 브라우저 콘솔에 Supabase가 전달한 `code`, `status`, `message`를 남깁니다. 인증 토큰은 기록하지 않습니다.
- 그림 채널은 짧은 지연을 기다린 뒤 최대 두 번 자동 재연결을 시도합니다. 그 사이 DB 복구 경로가 성공하면 연결 지연 알림을 지웁니다.
- 첫 선을 그리는 순간 DB 복구 프레임을 즉시 저장하도록 시도합니다. 이후 저장은 연결 상태에 따라 0.85초 또는 3초 간격으로 제한하고, 그림을 보는 사람은 약 0.95초 간격으로 누락된 프레임을 확인합니다. DB 경로는 화면 복구용이며 매 포인터 이동마다 저장하지 않습니다.
- 연결 실패 로그에 게임 유형·단계·제출 여부·턴과 오류의 `cause`를 포함합니다. 사용자 이름·그림·인증 토큰은 남기지 않습니다.
- 연결 경고는 처음 1.8초 동안 표시하지 않습니다. 복구 API 자체가 실패할 때만 별도 오류를 표시합니다.
- 그림을 기다리는 빈 화면은 움직이는 선 미리보기로 표시합니다. 이 상태는 연결 오류와 분리되어 있습니다.
- 제공된 OriginKit Cursor Ring 코드는 홈 미니 퀴즈 장식에만 사용합니다. 데스크톱의 hover/fine pointer, 화면 안 표시, 탭 활성, 동작 줄이기 미사용 조건을 모두 만족할 때만 WebGL 컴포넌트를 불러옵니다. 실제 그리기·게임 화면에서는 사용하지 않습니다.

## `CHANNEL_ERROR` 진단 순서

`CHANNEL_ERROR`는 채널 구독 실패를 뜻하지만 원인 자체는 아닙니다. 배포 또는 로컬 테스트에서 브라우저 개발자 도구의 Console에 아래 형태가 나타납니다.

```text
[예? Realtime] 그림 채널 구독 실패 { status, error: { code, status, message } }
```

그 값을 Supabase Dashboard의 Realtime 로그와 함께 확인합니다. 우선순위는 다음과 같습니다.

1. Supabase 프로젝트가 활성 상태이고 Realtime 서비스가 켜져 있는지 확인합니다.
2. 최근 SQL 변경까지 순서대로 적용했는지 확인합니다. 이 소스 기준 마지막 방 Realtime 관련 마이그레이션은 `db/migrations/20261014_room_prompts_and_chat.sql`입니다. 이미 실행했다면 무작정 전체 스키마를 다시 실행하지 말고 정책·함수 상태부터 비교합니다.
3. `realtime.messages`에 방 상태/그림용 `SELECT`와 `INSERT` 정책이 있고 `room_realtime_access(text,text)` 함수가 최신 topic 검사 로직을 갖는지 확인합니다. 관련 정책은 `20261013_room_realtime.sql`에서 만들고, 접근 함수는 `20261014_live_recovery_presence.sql`에서 갱신합니다.
4. 두 클라이언트가 동일한 방·라운드·턴으로 구독하는지 확인합니다. 그림 topic은 `ye-room-art:{roomId}:{roundId}:{turnIndex}`입니다.
5. 두 사용자 모두 해당 방의 `game_members` 구성원이고, 로그인 세션/JWT가 유효한지 확인합니다.
6. 프로젝트 Realtime 연결/구독 한도와 브라우저의 WebSocket 종료 사유를 확인합니다.

실제 이 프로젝트의 로그에는 그림 제출 전 `Unauthorized: You do not have permissions to read from this Channel topic`이 나타났습니다. 그림 제출 전에는 다른 사람의 그림을 볼 수 없도록 `art-read`를 거절하는 것이 의도한 정책입니다. 그래서 해당 단계에서는 그림 topic을 **구독하지 않고**, `httpSend()`로만 보냅니다. 그림 제출 후에 읽기 권한이 생기면 구독하여 친구들의 그림을 받습니다. 이전의 `send()` 경고는 구독되지 않은 채널에서 호출해 REST로 자동 전환되었다는 뜻입니다. 명시적인 `httpSend()`로 바꿨습니다.

다음 조회는 Supabase SQL Editor에서 읽기 전용으로 실행할 수 있습니다. 결과에는 정책 정의가 들어가므로 공개 게시물에는 그대로 올리지 마세요.

```sql
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'realtime' and tablename = 'messages'
  and policyname in ('room art receive after submit', 'room art send', 'room state receive', 'room state send');

select pg_get_functiondef('public.room_realtime_access(text,text)'::regprocedure);
```

`room art receive after submit`와 `room art send` 정책이 각각 `SELECT`·`INSERT`로 있어야 하고, 함수에 `round_id`·`turn_index`를 포함한 그림 topic 조건이 있어야 합니다. 이 프로젝트의 로컬 소스에는 실제 Supabase 접속 정보가 없으므로 운영 DB의 적용 상태와 모바일 WebSocket 오류 코드는 별도로 확인해야 합니다.

화면의 DB 복구 표시는 REST API로 최신 그림 프레임을 저장·조회하는 대체 경로입니다. 이는 빠른 WebSocket Broadcast를 대체하는 정상 경로가 아니라, 채널이 복구되는 동안의 안전망입니다. 연결 배너가 지워지더라도 콘솔의 실패 원인을 별도로 추적해야 근본 원인을 찾을 수 있습니다.

## 현재 그림 마피아 제시어 쌍

전체 60쌍은 `lib/rooms.ts`의 `WORD_PAIRS` 상수에 있습니다. 동물·음식·과일·음료·탈것·사물·자연·장소·스포츠·캐릭터로 구분합니다. 게임을 **시작할 때** 참가자의 `room_word_history`를 확인해 최근 30일 동안 그들이 보았던 쌍은 피합니다. 후보가 모두 소진되면 가장 오래전에 나온 쌍을 다시 사용합니다. 이 테이블은 사용자당 단어 쌍별 마지막 이용 시각만 보관하며, 그림이나 채팅 메시지는 저장하지 않습니다.

## OriginKit 컴포넌트 라이선스 메모

첨부한 컴포넌트는 `components/cursor-ring-field.tsx`에 두었습니다. 상업적 서비스에 넣기 전 OriginKit의 현재 [Licensing & Usage 안내](https://www.originkit.dev/docs/licensing)와 해당 컴포넌트 페이지의 개별 의존성·에셋 조건을 다시 확인합니다. 공개된 일반 안내에서는 상업적 제품 사용을 허용하지만, 컴포넌트 자체를 판매하거나 템플릿·UI 키트로 재배포하는 용도는 허용 범위가 아닙니다. 라이선스는 바뀔 수 있으므로 프로젝트에 적용한 날짜와 이용 조건을 함께 보관하세요.

## 디자인 원칙

- 연결 중은 조용한 중립색 안내, 지속 실패는 복구 버튼이 있는 오류로 구분합니다.
- 빈 그림 대기 상태는 애니메이션으로 진행 중임을 알리되, 성공을 보장하는 표현은 사용하지 않습니다.
- 게임 입력 화면은 그림과 입력에 집중하도록 장식 WebGL 효과를 배제합니다.
- 동작 줄이기 설정에서는 로딩 선 애니메이션을 멈추고, 모바일·터치 기기에는 Cursor Ring WebGL을 불러오지 않습니다.
- 한 번의 짧은 연결 실패로 빨간 경고를 띄우지 않고, 실제 DB 복구 실패에만 강한 오류 표시를 사용합니다.
