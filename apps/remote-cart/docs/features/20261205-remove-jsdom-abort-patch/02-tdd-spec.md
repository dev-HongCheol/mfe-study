# 🧪 [TDD 명세서] remote-cart Vitest v4 전환에 따른 jsdom AbortSignal 몽키패치 제거 (`02-tdd-spec.md`)

> **✍️ 문서 작성 및 한국어 가독성 원칙 (필수 준수)**
> 1. **승인자 중심의 읽기 쉬운 한국어 서술**: 모든 테스트 시나리오(사전 조건, 실행 동작, 기대 결과)는 승인자가 직관적으로 검증 의도를 파악할 수 있도록 자연스러운 한국어 문장으로 작성합니다.
> 2. **문맥에 맞는 한글 표기 우선**: 한글 문장 안에서 한국어로 쓰는 것이 자연스러운 용어(예: 호스트, 리모트, 컴포넌트, 서비스, 모킹, 픽스처, 시드 데이터, 폴백 등)는 억지로 영어를 섞지 않고 한글로 표기합니다.
> 3. **범용 영문 약어 및 코드 키워드 유지**: `PR`, `TDD`, `MFE`, `API`, `DB`, `SQL` 같은 약어나 `Vitest`, `ErrorBoundary`, `Suspense`, `CustomEvent`, `Ark UI`, `TanStack Query` 등 고유 명칭·코드 식별자는 그대로 영어로 표기합니다.

---

## 1. 테스트 환경 및 실행 정보 — `[공통 필수]`
| 항목 | 내용 |
| :--- | :--- |
| **서비스 스코프 (`Scope ID`)** | `cart` (`apps/remote-cart`) |
| **테스트 러너 및 모킹 도구** | `Vitest v4` (`jsdom`), `@testing-library/react`, `MSW v2` |
| **단위 테스트 경로 (`Co-location`)** | `src/features/cart/api/cart-api.test.ts` |
| **통합 테스트 경로 (`Integration`)** | `src/__tests__/CartWidget.integration.test.tsx` (기존 통합 스위트 회귀 검증) |
| **테스트 실행 명령어** | `node scripts/run-tests-compact.mjs apps/remote-cart` (또는 `pnpm --filter @mfe-study/remote-cart test`) |

---

## 2. 핵심 기능 테스트 시나리오 — `[공통 필수]`
> `Red -> Green -> Refactor` 사이클을 위해 `src/testing/setup.ts`의 몽키패치를 제거하기 전, 먼저 실패하는 테스트(`Red`)를 작성해 기존 패치의 결함(진행 중 취소 무시, 사전 취소 누수 및 전역 변조)을 증명한 뒤 패치를 제거해 `Green`을 달성합니다.

### TC-01: 진행 중(in-flight) `fetchCartItems` HTTP 요청의 표준 `AbortSignal` 취소 검증
- **사전 조건 (`Given`)**: MSW `server.use(...)`로 `GET http://localhost:4000/api/cart` 응답을 `500ms` 지연(`delay(500)`)시키도록 오버라이드하고, `new AbortController()`를 생성합니다.
- **실행 동작 (`When`)**: `fetchCartItems({ userId: 'user-1', signal: controller.signal })`을 호출해 실제 HTTP 요청이 진행 중인 상태(`20ms` 후)에서 `controller.abort()`를 호출합니다.
- **기대 결과 (`Then`)**:
  - 기존 몽키패치 상태(`Red`)에서는 `signal`이 제거되어 취소가 무시되고 `500ms` 뒤 정상 응답으로 resolve되어 테스트가 실패해야 합니다.
  - 몽키패치 제거 후(`Green`)에는 `fetchCartItems` Promise가 `unwrapApiResponse` 표준 에러 규약의 `AbortError`(`code === 'AbortError'`)로 즉시 거부(reject)되어야 합니다.

### TC-02: `src/testing/setup.ts` 전역 `Request`/`fetch` 몽키패치 비존재 회귀 검증
- **사전 조건 (`Given`)**: `Vitest v4` `jsdom` 환경이 `src/testing/setup.ts`로 초기화된 상태입니다.
- **실행 동작 (`When`)**: 런타임 전역 `globalThis.Request.name`과 `src/testing/setup.ts` 소스 텍스트를 검사합니다.
- **기대 결과 (`Then`)**:
  - `globalThis.Request.name`은 `'JsdomCompatibleRequest'`가 아니어야 합니다.
  - `src/testing/setup.ts` 파일에 `JsdomCompatibleRequest`, `OriginalRequest`, `OriginalFetch` 문자열이 `0건`이어야 합니다.

---

## 3. 예외 및 경계값 테스트 시나리오 — `[공통 필수]`

### EC-01: 이미 취소된(pre-aborted) `AbortSignal` 전달 시 네트워크 미호출 즉시 중단 검증
- **사전 조건 (`Given`)**: `MSW` `GET http://localhost:4000/api/cart` 핸들러에 호출 카운터를 두고, `controller.abort()`를 호출 전에 미리 실행해 둔 `AbortSignal`을 준비합니다.
- **실행 동작 (`When`)**: 사전 취소된 `controller.signal`을 전달해 `fetchCartItems({ userId: 'user-1', signal: controller.signal })`을 호출합니다.
- **기대 결과 및 폴백 동작 (`Then`)**:
  - 기존 몽키패치 상태(`Red`)에서는 `JsdomCompatibleRequest` 생성자가 `init.signal`을 제거해 MSW 핸들러까지 호출되거나 취소 처리가 누락되어 테스트가 실패해야 합니다.
  - 몽키패치 제거 후(`Green`)에는 Promise가 `code === 'AbortError'`로 즉시 거부(reject)되고, MSW 핸들러 호출 횟수는 `0회`여야 합니다.

### EC-02: `remote-cart` 기존 전체 단위·통합 테스트 회귀 `0건` 검증
- **사전 조건 (`Given`)**: `src/testing/setup.ts`에서 구 `Vitest v3` 몽키패치를 제거하고 `resetMockCartFixtures()`, `sharedQueryClient.clear()`, `window.localStorage.clear()` 등 테스트 격리 로직은 유지한 상태입니다.
- **실행 동작 (`When`)**: `@mfe-study/remote-cart` 전체 9개 테스트 파일(`cart-api`, `cart-schema`, `cart-sync-channel`, `CartWidget.integration` 등)을 실행합니다.
- **기대 결과 및 폴백 동작 (`Then`)**:
  - Mac `Node v24` + `Vitest v4` 환경에서 `TypeError: RequestInit: Expected signal ...` 오류 없이 모든 기존 테스트(43건)와 신규 테스트(3건) 총 46건이 100% 통과해야 합니다.

---

## 4. 모킹 및 테스트 픽스처 전략 — `[공통 필수]`
- **원격 모듈 스텁 (`src/testing/stubs/`)**: 기존 `vitest.config.ts` alias 매핑(`remote_shared/ui`, `remote_shared/theme`, `remote_shared/utils`)을 그대로 유지합니다.
- **네트워크 / API 모킹 (`src/testing/msw/`)**: 기본 핸들러를 유지하되 `TC-01`/`EC-01`에서는 `server.use(...)`로 일회성 지연·카운터 핸들러를 주입하고 `afterEach`의 `server.resetHandlers()` 및 `resetMockCartFixtures()`로 자동 복원합니다.
- **테스트 픽스처**: 기존 `INITIAL_MOCK_CART_ITEMS` 시드 픽스처와 `resetMockCartFixtures()`를 그대로 재사용합니다.

---

## 5. [조건부 A] 프론트엔드 및 MFE 통합 검증 (`shared`, `products`, `cart`, `host-*` 전용)
- **적용 여부**: `적용` (기존 통합 테스트 및 빌드 무영향 검증)
- [ ] **단독 실행 및 컴포넌트 통합 테스트 회귀 없음**: `CartWidget.integration.test.tsx`를 포함한 기존 9개 테스트 파일 전원 통과 확인
- [ ] **타입 검사 및 프로덕션 빌드 무영향**: `pnpm --filter @mfe-study/remote-cart typecheck` 및 `build` (`rsbuild build`) 통과 확인

---

## 6. [조건부 B] 백엔드 API 및 3종 SQL 무결성 검증 (`api` 전용)
- **적용 여부**: `N/A (해당 없음)`

---

## 7. 최종 완료 및 머지 전 체크리스트 — `[공통 필수]`
- [ ] 모든 단위 및 통합 테스트(`Vitest`)가 통과(`Green`)했는가?
- [ ] 6대 주석 원칙(파일 헤더, 상수/함수 JSDoc, 분기문 의도 주석 및 주석 동기화)을 준수했는가?
- [ ] `Biome` 포맷팅 및 린트 검사(`LF` 줄바꿈 포함)를 통과했는가?
- [ ] **(머지 승인 시)** 실제 머지 직전에 루트 `todo.md`, `apps/remote-cart/docs/todo.md` 및 `docs/service-registry.md`를 최신 상태로 업데이트했는가?
