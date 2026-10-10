# GLASS UI + PHOTO GLASS 선택 버튼 V2 — 밝은 테마 통합 구현 명세

> 이 파일 하나로 기존 앱의 GLASS 재질과 두 보기 전환 버튼을 구현합니다. **밝은 라벤더·아이보리 바탕**이 기본이며 흰색 유리 패널과 진한 먹보라 글자를 사용합니다. 제품의 기능·정보 구조·문구·라우팅·데이터는 보존합니다. A는 화면 전체, B는 두 보기 버튼, C는 통합 규칙입니다.

## 0. 적용 지도와 우선순위

| 범위 | 재질·색 | 유지할 동작 |
| --- | --- | --- |
| 화면 바탕 | 아이보리에서 연라벤더로 이어지는 밝은 그라디언트, 저채도 파랑·보라 빛 번짐 | 기존 콘텐츠의 의미와 배치 |
| 메인 패널·카드·일반 버튼 | 흰색 반투명 유리, 얇은 가장자리와 약한 접지 그림자 | 기존 링크·폼·상태 |
| 두 보기 전환 한 곳 | 크림빛 흰 캡슐과 연보라 회색 선택 면 | B의 탭·드래그·복귀·키보드 |

**우선순위:** 기존 제품의 기능 → C의 통합·대비 규칙 → B의 선택 버튼 동작 → A의 일반 화면 재질. 화면 전체를 강한 보라색으로 채우지 않습니다. B의 두꺼운 흰 캡슐과 색 분산은 이 컴포넌트에만 적용합니다. B의 굴절처럼 보이는 면은 장식이며 실제 글자·아이콘은 확대하거나 흐리게 하지 않습니다.

## A. 화면 전체: 밝은 GLASS UI

### A.1 예상 화면

아주 밝은 아이보리 바탕 위에 연보라와 연한 청색 빛이 넓게 퍼집니다. 그 위로 투명한 흰 유리 패널이 떠 있고, 가장자리에는 얇은 흰 반사와 아래쪽에 짧은 보랏빛 그림자가 보입니다. 제목·본문은 진한 먹보라색으로 또렷하게 읽히고, CTA·선택 상태에만 깊은 라벤더를 씁니다. 전체 인상은 낮 시간의 밝고 깨끗한 앱입니다.

사진이나 강한 무늬를 반드시 넣지 않습니다. 배경의 부드러운 빛 레이어만으로 유리 뒤쪽의 깊이를 표현할 수 있습니다. 기존 앱의 콘텐츠를 임의의 예시 카드로 교체하지 않습니다.

### A.2 재질과 대비의 규칙

1. 메인 패널은 완전 불투명 흰 상자가 아니라 **흰색 반투명 면 + 배경 블러 + 얇은 안쪽 반사 + 약한 접지 그림자**를 함께 사용합니다.
2. 바탕이 밝아 유리가 묻히기 쉬우므로 패널 뒤의 색 번짐과 패널 테두리, 그림자의 명도 차이를 확보합니다. 흰색 선만 둘러 유리처럼 보이게 하지 않습니다.
3. 깊이 순서는 배경 → 메인 패널 → 보조 카드·행 → 선택 표시·CTA입니다. 중첩될수록 블러와 채도를 과하게 키우지 않습니다.
4. 일반 텍스트는 어두운 색을 사용합니다. 흰 패널 위 흰색 본문이나 연보라 패널 위 연보라 글자는 사용하지 않습니다.
5. 액센트는 CTA·활성 탭·중요 아이콘에만 배치합니다. 그림자는 짧고 부드럽게 유지합니다.

### A.3 디자인 토큰

아래 수치는 **새 밝은 테마의 구현 시작값**입니다. 원본 영상의 측정값이나 특정 기기의 색상 일치를 뜻하지 않습니다.

| 항목 | 값 | 역할 |
| --- | --- | --- |
| 배경 시작 | `#FAF9FD` | 화면의 밝은 아이보리 윗면 |
| 배경 끝 | `#F0EDF8` | 화면의 연라벤더 아랫면 |
| 배경 빛 | `rgba(189, 182, 246, .32)`, `rgba(178, 215, 243, .30)` | 패널 뒤의 보라·청색 번짐 |
| 메인 패널 | `rgba(255, 255, 255, .58)` | 유리 몸체 |
| 보조 카드·행 | `rgba(255, 255, 255, .50)` | 얇은 내부 유리 |
| 메인 테두리 | `rgba(255, 255, 255, .88)` | 1px 윗면 반사 |
| 내부 경계 | `rgba(105, 87, 153, .13)` | 밝은 바탕에서 구분되는 작은 카드 |
| 주 텍스트 | `#29253B` | 제목·본문 |
| 보조 텍스트 | `#5B566D` | 설명·메타정보 |
| 강조색 | `#5D43B8` | CTA·선택 아이콘·라벨 |
| 강조색 밝은 면 | `#E9E3FA` | 활성 타일·호버의 연한 면 |
| 버튼 글자 | `#FFFFFF` | 진한 CTA 위의 텍스트 |
| 패널 반경 / 카드 반경 | `24px` / `15px` | 큰 창 / 내부 카드 |
| 컨트롤 반경 | `12px` | 입력·일반 버튼 |
| 배경 블러 | 메인 `24–28px`, 내부 `10–12px` | 시각적 위계 |
| 간격 | `4/8/12/16/24/32px` | 전체 레이아웃 |

폰트는 기존 제품 글꼴을 사용합니다. 새 프로젝트에서는 `Pretendard, Inter, system-ui, sans-serif`를 사용합니다. 본문 14–16px, 보조 12–14px, 페이지 제목 24–32px, 행간 1.4–1.55를 시작값으로 합니다.

### A.4 CSS 기준 구현

```css
[data-ui-style="glass-light"] {
  --g-text: #29253b;
  --g-muted: #5b566d;
  --g-accent: #5d43b8;
  --g-soft: #e9e3fa;
  min-height: 100%;
  color: var(--g-text);
  background:
    radial-gradient(circle at 78% 18%, rgba(189,182,246,.32), transparent 37%),
    radial-gradient(circle at 14% 76%, rgba(178,215,243,.30), transparent 42%),
    linear-gradient(145deg, #faf9fd, #f0edf8);
}

[data-ui-style="glass-light"] .glass-panel {
  position: relative;
  border: 1px solid rgba(255,255,255,.88);
  border-radius: 24px;
  background:
    radial-gradient(ellipse at 84% 10%, rgba(255,255,255,.48), transparent 54%),
    rgba(255,255,255,.58);
  -webkit-backdrop-filter: blur(28px) saturate(125%);
  backdrop-filter: blur(28px) saturate(125%);
  box-shadow:
    0 14px 35px rgba(85,71,130,.12),
    0 2px 6px rgba(85,71,130,.07),
    inset 0 1px 1px rgba(255,255,255,.96),
    inset 0 -1px 1px rgba(123,107,172,.11);
}

[data-ui-style="glass-light"] .glass-card,
[data-ui-style="glass-light"] .glass-row {
  border: 1px solid rgba(105,87,153,.13);
  border-radius: 15px;
  background: rgba(255,255,255,.50);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  box-shadow: inset 0 1px rgba(255,255,255,.83);
}

[data-ui-style="glass-light"] .glass-row:hover,
[data-ui-style="glass-light"] .glass-card:hover {
  background: rgba(255,255,255,.70);
}

[data-ui-style="glass-light"] .glass-active {
  border-color: rgba(93,67,184,.28);
  background: #e9e3fa;
  color: #4d379e;
}

[data-ui-style="glass-light"] .glass-primary {
  min-height: 44px;
  border: 1px solid rgba(91,63,181,.72);
  border-radius: 12px;
  color: #fff;
  background: linear-gradient(135deg, #745aca, #593fad);
  box-shadow: inset 0 1px rgba(255,255,255,.34), 0 7px 16px rgba(85,60,168,.20);
}

[data-ui-style="glass-light"] :is(button, a, input, select, textarea):focus-visible {
  outline: 3px solid #5d43b8;
  outline-offset: 3px;
}

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  [data-ui-style="glass-light"] .glass-panel { background: #ffffff; }
  [data-ui-style="glass-light"] .glass-card,
  [data-ui-style="glass-light"] .glass-row { background: #f9f7fd; }
}

@media (prefers-reduced-motion: reduce) {
  [data-ui-style="glass-light"] * { scroll-behavior: auto; animation-duration: .01ms; transition-duration: .01ms; }
}
```

### A.5 컴포넌트별 적용

| 요소 | 밝은 테마의 구현 기준 |
| --- | --- |
| 앱 프레임·모달 | 배경빛이 엷게 보이는 흰 유리 패널. 모바일 좌우 16px 이상 간격, 패널 내부 20px. |
| 내비게이션 | 비활성은 투명·진한 보조색, 활성은 연보라 면과 진한 보라 글자. |
| 통계 카드·리스트 행 | 얇은 흰 유리 면. 정보는 진한 글자, 아이콘 타일은 연보라로 소량 사용. |
| 주 버튼 | 진한 라벤더 그라디언트와 흰 라벨. 밝은 유리 배경에서 한눈에 찾을 수 있게 한다. |
| 입력 필드 | 반투명 흰 면과 연보라 회색 경계. 입력값 `#29253B`, placeholder는 구분되는 보조색. |
| 토글·탭 | 선택된 면·손잡이 위치·라벨을 함께 바꾸며 선택을 색만으로 전달하지 않는다. |
| 아이콘 | 같은 세트의 선 아이콘 18–22px, 선 굵기 약 1.8–2px. |

### A.6 화면·상태·접근성

- 좁은 화면에서는 2열/3열을 1열로 바꾸고, 고정 요소에 가리는 본문에 하단 여백을 줍니다. 가로 스크롤을 만들지 않습니다.
- 터치 대상은 최소 44×44 CSS px입니다. 기본·hover·pressed·focus-visible·disabled·selected·error·loading 상태를 유지합니다.
- 일반 텍스트 4.5:1, 큰 글씨와 의미 있는 아이콘 3:1 대비를 목표로 실제 합성된 배경 위에서 검사합니다. 밝은 유리 위의 연보라 선택 라벨은 `#5D43B8` 또는 더 진한 색으로 보정합니다.
- 일반 인터랙션은 160–240ms의 미세한 변화로 제한합니다. B의 선택 면 모션은 별도 규칙을 따릅니다. `prefers-reduced-motion`을 지원합니다.

### A.7 완료 기준

1. 화면은 첫눈에 **밝은 아이보리·연보라**로 보이고, 본문은 또렷한 진한 먹보라입니다.
2. 카드 뒤의 색 번짐과 가장자리 반사·접지 그림자가 보이되 불투명 흰색 대시보드처럼 뭉개지지 않습니다.
3. 제품의 기존 정보·버튼·폼·라우팅·빈 상태·오류 상태를 보존합니다.
4. 모바일과 데스크톱에서 글자·터치 영역·모션을 확인합니다.

## B. 두 보기 전환: 유리 선택 버튼 디자인 2

> 두 보기 전환 컴포넌트에만 적용하는 디자인 2입니다. iPhone 사진 앱의 전환 감각을 참고하지만 Apple 자산·내부 구현은 가져오지 않습니다. 기존 문구·아이콘 의미·보기 전환 로직을 유지합니다.

### B.1 정확히 구현할 경험

- **평상시:** 크림빛 흰색의 긴 캡슐 안에 아이콘 위, 라벨 아래로 배치한 두 항목. 선택된 항목에는 연보라 회색의 둥근 면이 깔리고 아이콘·글자는 통합 라벤더 강조색이다. 비선택 항목은 진한 먹색이다.
- **손가락을 댈 때:** 흰 캡슐의 **배경 면 전체가 아주 조금 부풀어** 오른다. 동시에 선택된 쪽의 연회색 면은 볼록한 유리 선택 면으로 커진다. 두 변화가 같은 원인에 반응하는 것처럼 이어져야 한다.
- **길게 누르고 이동할 때:** 커진 유리 선택 면이 손가락의 가로 위치를 부드럽게 따른다. 아이콘과 라벨은 제자리에 남고, 선택 강조색만 가까운 항목으로 넘어간다. 누른 동안 보기 콘텐츠를 계속 바꾸지 않는다.
- **다른 항목을 짧게 탭할 때:** 유리 선택 면이 현재 위치에서 목표 항목으로 한 번에 이어져 이동한다. 선택을 확정한 뒤 볼록한 면이 기본 연회색 선택 면으로 **서서히 수렴**한다.
- **손을 뗄 때:** 캡슐의 가벼운 부풀음이 천천히 원래 크기로 돌아온다. 유리 테두리·반사는 약해지고, 기본 연회색 면이 그 자리에서 자연스럽게 나타난다. 선택 표시가 중간에 갑자기 사라지지 않는다.

**중요:** 실제 돋보기 확대 효과는 없다. 아이콘·글자를 복제하거나 확대/블러/굴절하지 않는다. 커지는 대상은 **흰 캡슐 배경**과 **선택된 쪽의 배경 면**이다. 시각적으로 유리 구슬처럼 보이는 반사와 두께만 더한다.

### B.2 레이어 구조

아래에서 위로 쌓는다.

| 순서 | 레이어 | 역할 |
| --- | --- | --- |
| 1 | 흰 캡슐 배경 | `::before` 등의 별도 시각 레이어. 터치 시 가로 약 1.027배·세로 약 1.045배 부풀어 오름. 실제 터치 영역과 콘텐츠 레이아웃은 고정. |
| 2 | 연보라 연보라 회색 기본 선택 면 | 쉬고 있을 때 선택된 항목에만 표시. 유리 면이 펼쳐지면 숨기고, 접힐 때 맞는 위치에 다시 보임. |
| 3 | 유리 선택 면 | 누름·드래그·탭 이동 중의 볼록한 둥근 면. 기본 선택 면과 **같은 중심**에서 시작하며 이동과 크기 변화가 결합됨. |
| 4 | 실제 아이콘·텍스트 | 원래 크기와 위치를 유지하는 버튼 콘텐츠 한 벌. 선택 면보다 위에 렌더링. |

유리 선택 면과 기본 선택 면이 동시에 따로 보이며 두 항목이 선택된 듯한 상태를 만들지 않는다. 광택과 색 분산은 유리 면 안쪽에서 잘라낸다. 유리 면 외곽의 그림자만 바깥으로 보이도록 한다.

### B.3 디자인 토큰: 시작값

아래 수치는 제공 영상에서 측정한 원본 값이 아니라 웹 미리보기 **디자인 2의 구현값**이다. 앱 크기와 기기에서 확인해 조정한다.

| 항목 | 값 | 규칙 |
| --- | --- | --- |
| 외부 캡슐 | `#fffefd`, 높이 `80px`, 반경 `44px` | 폭은 두 라벨에 맞추고 좌우 항목은 동일 너비 |
| 기본 선택 면 | `#eae6f2`, 위아래·좌우 여백 `4px` | 항목의 중심과 정렬 |
| 비선택 색 | `#302b3c` | 아이콘·라벨에 동일 적용 |
| 선택 색 | `#5d43b8` | 아이콘·라벨에 동일 적용 |
| 아이콘·라벨 | 아이콘 `27px`, 라벨 `15px`, 사이 `3px` | 아이콘·라벨은 모션 중 별도로 확대하지 않음 |
| 캡슐 부풀음 | 가로 `1.027`, 세로 `1.045` | **캡슐 배경만** 변형, 버튼 콘텐츠는 변형하지 않음 |
| 유리 면 크기 | 선택 칸보다 가로 약 `12px`, 전체 캡슐보다 세로 약 `12px` 큼 | 중심 정렬, 주변 UI를 크게 가리지 않음 |
| 유리 외곽 | 흰색 계열 `1–2px`, 옅은 내부 하이라이트 | 두꺼운 네온 윤곽선 금지 |
| 색 분산 | 청록·연보라·연노랑의 낮은 투명도 | 움직일 때 일부 가장자리만, 렌즈 밖으로 절대 빠져나가지 않음 |
| 터치 영역 | 항목당 최소 `44×44 CSS px` | 작은 아이콘만 터치 영역으로 삼지 않음 |

다른 색상의 브랜드에 적용할 경우 선택 색은 이 통합 명세의 라벤더 강조색을 사용한다. 흰 캡슐·연회색 기본 면·투명한 가장자리의 관계는 유지한다.

### B.4 시간과 움직임

| 단계 | 권장값 | 구현 기준 |
| --- | --- | --- |
| 최초 누름 | 즉시 인지되게 시작 | 선택 면과 캡슐 배경이 동시에 반응 |
| 캡슐 부풀음 | 약 `460ms`, 빠르게 시작해 천천히 멈춤 | 콘텐츠를 포함한 `transform: scale` 대신 **배경 레이어**를 확대해 글자를 선명하게 유지 |
| 유리 면 펼침 | 약 `240–420ms` | 기본 면의 자리에서 볼록하게 자람. 바운스는 거의 없음 |
| 드래그 추종 | 시간 기반 감쇠, 반응 시간 약 `44ms` | 터치 좌표를 향해 연속 이동, 중간에서 순간이동하지 않음 |
| 탭 이동 | 시간 기반 감쇠, 반응 시간 약 `80ms` | 기존 중심에서 목표 중심으로 부드럽게 이동 |
| 선택 후 짧은 머무름 | 약 `220ms` | 사용자가 새 위치의 유리 면을 인지할 시간 |
| 복귀 | 유리 면 수렴 약 `420ms`, 테두리 페이드 약 `230ms` | 기본 면이 약 `160ms` 후 교차해 나타나도록 배치. 선택 표시가 끊기지 않아야 함 |

시간 기반 추종은 프레임 속도에 독립적으로 구현한다. 예를 들어 매 프레임 `alpha = 1 - exp(-elapsedMs / responseMs)`, `x += (targetX - x) * alpha`를 쓴다. 드래그 중에는 손가락에서 과하게 뒤처지지 않도록 응답을 빠르게 하고, 탭 이동은 조금 더 부드럽게 한다. 이동 목표는 항목 중심 사이에서 제한한다. 작은 탄성 느낌은 괜찮지만 목표를 크게 지나쳐 왕복하지 않는다.

### B.5 상태·이벤트 계약

`selectedIndex`(확정), `previewIndex`(가까운 항목), `phase`(`idle | pressing | dragging | settling`), `lensX`(캡슐 내부 좌표)를 분리한다.

1. `pointerdown`: 실제 버튼에서만 시작한다. 캡슐 배경의 부풀음과 선택 면의 펼침을 시작한다. 선택을 이 순간에 중복 확정하지 않는다.
2. `pointermove`: 시작점에서 가로 `8px` 이상 이동하면 드래그다. 포인터 캡처를 유지하고 `lensX`를 캡슐의 로컬 X에 맞춰 계속 갱신한다. 가장 가까운 항목의 색을 미리 보여준다.
3. `pointerup`: 드래그라면 가까운 항목, 짧은 탭이라면 누른 항목을 **한 번만** 확정한다. 유리 면을 최종 중심에 정렬하고 천천히 기본 면으로 수렴시킨다.
4. 위아래로 캡슐 경계에서 약 `32px` 이상 벗어나 놓거나 `pointercancel`이 발생하면 기존 선택으로 되돌린다.
5. 이동 중 연속으로 다시 누르면 이전 타이머를 취소하고 현재 상태에서 새 애니메이션으로 이어진다. 이미 선택된 항목을 다시 눌러도 데이터 전환 이벤트를 중복 발생시키지 않는다.

**좌표 계산:** 항목 중심은 변형되지 않은 레이아웃 좌표에서 측정한다. 캡슐 배경만 커지므로 버튼과 실제 포인터 좌표계는 고정된다. 리사이즈·회전·동적 글자 크기 변경 때 다시 측정한다. 유리 면의 시각 레이어에는 `pointer-events: none`을 적용한다.

### B.6 CSS 기준 구조

아래는 재질과 레이어의 기준이다. 실제 프로젝트 클래스명은 자유롭게 바꿀 수 있다. 캡슐 배경과 콘텐츠를 한 요소째 확대하지 않는 점이 핵심이다.

```css
.glass-segmented {
  position: relative;
  display: flex;
  height: 80px;
  border-radius: 44px;
  touch-action: pan-y;
}

.glass-segmented::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: #fffefd;
  box-shadow: 0 8px 24px rgba(75,60,116,.10);
  transform: scale(1);
  transition: transform 460ms cubic-bezier(.16,1,.3,1), box-shadow 460ms;
  pointer-events: none;
}

.glass-segmented.is-pressing::before {
  transform: scale(1.027, 1.045);
  box-shadow: 0 13px 30px rgba(75,60,116,.14);
}

.glass-segmented__rest {
  position: absolute;
  top: 4px;
  bottom: 4px;
  /* 선택된 항목의 실제 x·width를 기준으로 배치 */
  border-radius: 40px;
  background: #eae6f2;
  transition: transform 320ms cubic-bezier(.2,.85,.2,1), opacity 320ms ease;
}

.glass-segmented.is-active .glass-segmented__rest { opacity: 0; }
.glass-segmented.is-settling .glass-segmented__rest {
  opacity: 1;
  transition: opacity 320ms ease 160ms;
}

.glass-segmented__glass {
  position: absolute;
  z-index: 1;
  top: -6px;
  left: var(--selected-center-x);
  width: calc(var(--selected-width) + 12px);
  height: 92px;
  border-radius: 50px;
  transform: translateX(-50%);
  pointer-events: none;
  opacity: 0;
}

.glass-segmented__glass.is-open { opacity: 1; }
.glass-segmented__glass.is-closing {
  opacity: 0;
  transition: opacity 230ms ease 190ms;
}

.glass-segmented__glass-surface {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border: 1.5px solid rgba(255,255,255,.98);
  border-radius: 999px;
  background: linear-gradient(155deg, rgba(255,255,255,.93), rgba(246,249,255,.79), rgba(255,255,255,.93));
  box-shadow: inset 0 2px 3px #fff, inset 0 -4px 8px rgba(156,167,212,.17),
              0 10px 18px rgba(75,60,116,.13);
  clip-path: inset(10px 10px round 40px);
  transition: clip-path 420ms cubic-bezier(.16,1,.3,1), box-shadow 380ms ease;
}

.glass-segmented__glass.is-open .glass-segmented__glass-surface {
  clip-path: inset(0 round 50px);
}
.glass-segmented__glass.is-closing .glass-segmented__glass-surface {
  clip-path: inset(10px 10px round 40px);
}

/* 색 분산은 glass-surface의 자식으로 넣어 둥근 경계 안에서 잘린다. */
.glass-segmented__item {
  position: relative;
  z-index: 2;
  /* 아이콘과 글자는 고정된 원본 한 벌만 렌더링 */
}

@media (prefers-reduced-motion: reduce) {
  .glass-segmented::before,
  .glass-segmented__rest,
  .glass-segmented__glass,
  .glass-segmented__glass-surface { transition-duration: .01ms; transition-delay: 0ms; }
}
```

실제 구현에서는 `--selected-center-x`에 **현재 애니메이션 중인 `lensX`의 px 값**, `--selected-width`에 측정한 항목 너비를 넣는다. 드래그 중 `lensX`만 갱신하면 유리 면이 끊김 없이 움직인다. 위 예시는 80px 높이의 두 항목을 기준으로 한 시작값이며, 다른 높이에서는 `top`, `height`, 접힌 `clip-path`의 여백을 함께 맞춰야 한다.

유리 면의 내부 반사 요소는 `.glass-segmented__glass-surface` **안에** 넣는다. `clip-path`로 선택 면이 기본 크기에서 확장·축소할 때 원본 글자/아이콘은 마스크 안으로 옮기지 않는다. 반사는 유리 면의 윗부분·움직이는 앞쪽 일부에만 낮은 투명도로 둔다.

### B.7 접근성·반응형

- 보기 전환은 의미에 맞는 탭 또는 라디오 그룹으로 표현한다. 선택된 항목을 `aria-selected` 등으로 알리고 실제 버튼은 키보드로 조작 가능하게 한다. 장식용 유리 면은 `aria-hidden`이다.
- 포커스 링은 밝은 배경에서도 보이게 한다. 선택 상태를 색상만으로 전달하지 않고 선택 면의 위치도 함께 사용한다.
- 좁은 화면과 긴 번역문에서는 항목 폭·중심을 측정해 다시 배치한다. 글자를 무작정 줄이거나 잘라 의미를 잃지 않는다.
- `prefers-reduced-motion`에서는 긴 추종·반사 모션을 없애고 즉시 또는 짧은 전환으로 선택 상태를 보여준다.
- 실제 아이콘·라벨을 담은 DOM에 `filter: blur`, `backdrop-filter`, `scale` 또는 복제 콘텐츠를 적용하지 않는다. 화면 확대 시에도 글자 가독성을 확인한다.

### B.8 완료 기준

- 손가락을 대면 흰 캡슐 배경과 선택 면이 같은 흐름으로 살짝 커지며, 원래 아이콘·글자는 선명하다.
- 누른 채 옮기면 유리 면이 손가락을 따라가고, 다른 쪽을 탭해도 그 자리로 이어져 이동한다.
- 손을 떼면 유리 면이 축소하고 연보라 회색 기본 선택 면이 같은 위치에 이어져 나타난다. 중간에 빈칸처럼 사라지거나 두 선택 면이 따로 보이지 않는다.
- 색 분산은 유리 경계 안에 머문다. 지속적인 강한 무지개 테두리나 화면 밖 빛줄기를 만들지 않는다.
- 탭·드래그·취소·연속 입력·키보드 입력에서 선택 확정은 정확히 한 번 이루어진다.

## C. 함께 적용할 때의 연결 규칙

### C.1 색과 계층

1. 아이보리/연보라 배경 → 흰 유리 메인 패널 → 옅은 내부 카드 → 흰 전환 캡슐 → 볼록한 선택 면 → 원본 아이콘·라벨 순서입니다.
2. 밝은 바탕에서 전환 캡슐이 사라져 보이지 않도록 아래쪽의 보라 회색 그림자와 얇은 경계를 둡니다. 흰 캡슐은 실제 두 보기 전환 버튼 한 곳에만 사용합니다.
3. 앱 전체의 CTA와 활성 상태, B의 선택 아이콘·라벨은 같은 **진한 라벤더 `#5D43B8`**를 사용합니다. 흰 배경에서 원본의 밝은 `#9B85F5`를 작은 글자색으로 사용하지 않습니다.
4. B의 흰 캡슐 위 비선택 글자는 `#302B3C`, 선택 면은 `#EAE6F2`, 앱 일반 글자는 `#29253B`입니다. 카드 내부 텍스트에 기존 어두운 테마의 흰색을 상속하지 않습니다.

### C.2 위치·동작

- 전환 캡슐은 현재 제품의 실제 두 보기 전환 위치에 놓습니다. 모바일 하단에 둔다면 iPhone 안전 영역 위에 고정하고 본문에는 바 높이만큼 아래 여백을 줍니다. 화면에 새 탭을 임의로 추가하지 않습니다.
- 누름 상태에서 캡슐 배경과 선택 면이 커질 여유 8–12px을 확보합니다. 패널의 `overflow: hidden`으로 렌즈 외곽, 그림자, 포커스 링이 잘리지 않게 클리핑 래퍼를 분리합니다. 색 분산만 유리 면 안에 가둡니다.
- 확정 상태 `selectedIndex`, 누름 중 시각 예고 `previewIndex`, 유리 면 좌표 `lensX`를 분리합니다. 콘텐츠 전환은 확정할 때 한 번만 일어납니다.
- 모바일 320px과 긴 번역문에서는 실측한 항목 폭으로 유리 면 크기·중심을 다시 계산합니다. 두 항목의 터치 영역은 각각 44×44px 이상입니다.

### C.3 CSS 연결 토큰

```css
[data-ui-style="glass-light"] {
  --g-accent: #5d43b8;
  --g-segment-bg: #fffefd;
  --g-segment-rest: #eae6f2;
  --g-segment-ink: #302b3c;
}
[data-ui-style="glass-light"] .glass-segmented__item { color: var(--g-segment-ink); }
[data-ui-style="glass-light"] .glass-segmented__item[aria-selected="true"] { color: var(--g-accent); }
[data-ui-style="glass-light"] .glass-segmented::before { background: var(--g-segment-bg); }
[data-ui-style="glass-light"] .glass-segmented__rest { background: var(--g-segment-rest); }
```

### C.4 검증 체크리스트

- 라벤더빛 아이보리 배경, 흰 유리 패널, 진한 먹보라 본문, 깊은 라벤더 CTA의 대비가 분명합니다.
- 렌즈 뒤의 원본 아이콘·텍스트는 선명하며, 탭·드래그·취소·연속 입력·키보드에서 선택 면이 자연스럽게 이동하고 정확히 한 번 확정됩니다.
- 색 분산이 렌즈 밖으로 빠져나가지 않고 기본 선택 면으로 복귀할 때 시각적 공백이나 이중 선택 상태가 없습니다.
- 320px 모바일, 회전, 데스크톱, 스크롤, 안전 영역, 블러 미지원, 모션 감소 상태를 확인합니다.

## 코딩 에이전트에 전달할 지시문

> `GLASS_UI_PHOTO_SEGMENTED_V2_LIGHT.md`를 전체 읽고 현재 프로젝트에 적용해 주세요. A의 밝은 아이보리·라벤더 배경과 흰 반투명 GLASS 재질을 기존 패널·카드·일반 버튼에 반영하고, 실제 두 보기 전환 버튼에만 B의 디자인 2 유리 선택 모션을 적용하세요. C의 색상·대비·레이어·클리핑 규칙을 우선하세요. 기존 콘텐츠와 기능을 유지하며 모바일/데스크톱에서 눌림·드래그·탭·키보드·접근성 상태를 검증하세요.
