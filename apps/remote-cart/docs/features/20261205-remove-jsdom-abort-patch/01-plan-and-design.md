# 📐 [기획 및 설계] remote-cart Vitest v4 전환에 따른 jsdom AbortSignal 몽키패치 제거 (`01-plan-and-design.md`)

> **✍️ 문서 작성 및 한국어 가독성 원칙 (필수 준수)**
> 1. **승인자 중심의 읽기 쉬운 한국어 서술**: 기획 배경, 설계 의도, 아키텍처 흐름은 승인자가 읽기 편하도록 명확하고 자연스러운 한국어 문장으로 작성합니다.
> 2. **문맥에 맞는 한글 표기 우선**: 한글 문장 안에서 한국어로 쓰는 것이 자연스러운 용어(예: 호스트, 리모트, 컴포넌트, 서비스, 라우팅, 이벤트 버스, 상태 공유, 모킹, 시드 데이터 등)는 억지로 영어를 섞지 않고 한글로 표기합니다.
> 3. **범용 영문 약어 및 코드 키워드 유지**: `PR`, `TDD`, `MFE`, `API`, `DB`, `SQL` 같은 약어나 `exposes`, `remotes`, `singleton`, `ErrorBoundary`, `Suspense`, `Ark UI`, `TanStack Query` 등 고유 명칭·코드 식별자는 그대로 영어로 표기합니다.

---

## 1. 작업 메타데이터 — `[공통 필수]`
| 항목 | 내용 |
| :--- | :--- |
| **작업 폴더명** | `20261205-remove-jsdom-abort-patch` |
| **서비스 스코프 (`Scope ID`)** | `cart` (`apps/remote-cart`) |
| **작업 브랜치** | `cart/chore/remove-jsdom-abort-patch` |
| **기술 스택 / 번들러** | `Rsbuild (Rspack) + React 19 + TypeScript 5.7 + Vitest 4 + jsdom 26 + MSW 2 + ky` |
| **작성일** | `2026-12-05` |
| **작업 규모 평가** | `적정 (단일 PR)` — 테스트 셋업 임시 몽키패치 제거 및 표준 `AbortSignal` 진행 중(in-flight)/사전 취소(pre-aborted) TDD 테스트 보강 |

---

## 2. 기획 의도 및 핵심 학습 포인트 — `[공통 필수]`
### 2.1 기획 배경 및 목적
- 기존 `Vitest v3` 환경에서는 `jsdom`이 전역 `AbortController`/`AbortSignal`을 덮어쓰면서 Node 내장 `undici`의 `Request`/`fetch`와 인스턴스 브랜드 불일치 `TypeError`가 발생했기 때문에, `apps/remote-cart/src/testing/setup.ts`에 `JsdomCompatibleRequest` 및 `globalThis.fetch` 몽키패치를 임시로 두었습니다.
- 해당 몽키패치는 `new JsdomCompatibleRequest(...)` 생성자에서 `init.signal`을 제거한 채 원본 `Request`/`fetch`로 위임하는 우회 방식이어서, **이미 시작된 진행 중(in-flight) HTTP 요청에 `controller.abort()`를 호출해도 실제 요청이 중단되지 않고, 사전 취소(`pre-aborted`) 신호마저 `Request` 생성 단계에서 제거되어 네트워크 핸들러로 흘러 들어가는 구조적 결함**이 있었습니다.
- 선행 머지된 PR #21([`20261202-upgrade-vitest-v4`](../../../../../docs/features/20261202-upgrade-vitest-v4/01-plan-and-design.md))을 통해 워크스페이스 중앙 카탈로그가 `Vitest v4(4.1.12)`로 업그레이드되었고, 1차 정리 PR #23(`products/chore/remove-jsdom-abort-patch`)으로 `remote-products`의 동일 몽키패치 제거 및 표준 `AbortSignal` 검증 패턴이 확립되었습니다.
- 본 작업은 2차 정리로서 `remote-cart`의 임시 몽키패치를 완전히 제거해 `apps/host-vite` · `apps/remote-products`와 동일한 클린 테스트 환경으로 정렬하고, 기존 장바구니 픽스처 초기화(`resetMockCartFixtures()`) 등 격리 로직은 유지하면서 진행 중(in-flight)·사전 취소(pre-aborted) `AbortSignal` 및 몽키패치 회귀 차단 테스트를 추가하는 것을 목적으로 합니다.

### 2.2 MFE / 아키텍처 핵심 학습 포인트
- **우회 몽키패치 청산과 표준 웹 API 복원**: 테스트 환경의 전역 래퍼는 실제 비동기 취소 누락 결함을 가리는 기술 부채가 되므로, 업스트림 해결(`Vitest v4`)에 맞춰 모든 도메인 리모트(`products` → `cart`)에서 일관되게 제거하고 표준 동작을 TDD로 고정합니다.
- **진행 중(in-flight) · 사전 취소(pre-aborted) `AbortSignal` 검증**: `MSW v2` `delay(...)` 지연 응답 도중 `controller.abort()` 호출과 사전 취소된 `signal` 전달 시 `fetchCartItems`가 표준 `{ code: 'AbortError' }`로 즉시 중단되고 불필요한 네트워크 호출이 차단됨을 검증합니다.

### 2.3 루트 공통 설계 정본(SSOT) 참조 — `[타 서비스 연계 작업 시 필수]`
- **참조 정본 문서**: [워크스페이스 Vitest v4 업그레이드 설계서](../../../../../docs/features/20261202-upgrade-vitest-v4/01-plan-and-design.md)
- **참조 항목(섹션 제목)**:
  - `§ 2.1 기획 배경 및 목적` (후속 `products` · `cart` 스코프의 `JsdomCompatibleRequest` 몽키패치 제거 및 표준 `AbortSignal` 검증 계획)
  - `§ 3 최신 기술 스펙 확인 요약` (`Vitest v4` `jsdom` `AbortSignal` 호환성 수정)

---

## 3. 최신 기술 스펙 확인 요약 — `[공통 필수]`
- **대상 라이브러리**: `vitest@4.1.12` (`catalog:`), `jsdom@^26.0.0` (`catalog:`), `msw@^2.7.0` (`catalog:`), `ky@^1.8.1` (`catalog:`)
- **핵심 스펙 및 주의사항**:
  - `Vitest v4` `jsdom` 환경은 `globalThis.AbortController` / `globalThis.AbortSignal`과 Node 22/24 `undici` 내장 `Request` / `fetch` 간 호환성을 공식 지원하므로 별도 `Request`/`fetch` 몽키패치가 불필요합니다.
  - `MSW v2`의 `delay(...)` 유틸리티와 `server.use(...)` 일회성 핸들러를 조합하면, `ky` → `fetch` → `MSW` 경로에서 진행 중(in-flight) 취소 및 사전 취소(pre-aborted) 미호출 동작을 결정론적으로 검증할 수 있습니다.
  - `remote-cart`의 `unwrapApiResponse`는 `ky`/`fetch`가 던진 `AbortError`를 `normalizeError`를 통해 `{ code: 'AbortError', ... }` 표준 에러 객체로 변환합니다.

---

## 4. 생성 및 수정 대상 파일 목록 — `[공통 필수]`
| 구분 (`NEW` / `MOD` / `DEL`) | 파일 경로 (서비스 루트 기준) | 역할 및 변경 요약 |
| :---: | :--- | :--- |
| `NEW` | `docs/features/20261205-remove-jsdom-abort-patch/01-plan-and-design.md` | 1단계 기획 및 설계서 |
| `NEW` | `docs/features/20261205-remove-jsdom-abort-patch/02-tdd-spec.md` | 2단계 TDD 명세서 |
| `NEW` | `docs/features/20261205-remove-jsdom-abort-patch/03-code-review.md` | 5단계-A PR 생성 전 심층 코드 리뷰서 |
| `MOD` | `src/testing/setup.ts` | `JsdomCompatibleRequest` 클래스 및 `globalThis.Request` / `globalThis.fetch` 몽키패치 완전 제거, `resetMockCartFixtures()`·`sharedQueryClient.clear()`·`localStorage.clear()` 유지 및 상단 JSDoc·분기문 의도 주석 동기화 |
| `MOD` | `src/features/cart/api/cart-api.test.ts` | 진행 중(in-flight) `fetchCartItems` `AbortSignal` 취소 검증(`TC-01`), `setup.ts` 전역 몽키패치 비존재 회귀 검증(`TC-02`), 사전 취소된 `AbortSignal` 전달 시 네트워크 미호출 중단 검증(`EC-01`) 추가 |

---

## 5. 상세 인터페이스 및 데이터 설계 (`TypeScript` & `Zod` 스키마) — `[공통 필수]`
본 작업은 도메인 인터페이스, 노출 Props(`./CartWidget`), REST API 계약 또는 `Zod` 스키마를 변경하지 않습니다.
기존 `FetchCartItemsParams.signal?: AbortSignal`, `PostIncrementCartItemParams.signal?: AbortSignal`, `DeleteCartItemParams.signal?: AbortSignal`이 테스트 환경에서도 훼손 없이 그대로 `ky` → `fetch` 계층으로 전달되는 것을 불변식으로 유지합니다.

---

## 6. [조건부 A] 프론트엔드 및 MFE 연동 설계 (`shared`, `products`, `cart`, `host-*` 전용)
- **적용 여부**: `N/A (해당 없음)` — `exposes`, `remotes`, `shared`, 런타임 UI 및 이벤트 계약 변경 없이 `remote-cart` 테스트 환경(`src/testing/setup.ts`)과 단위 테스트만 정비합니다. (단, 기존 `remote-cart` 9개 테스트 파일 전체 통과 및 `typecheck` · `rsbuild build` 무영향 확인 필수)

---

## 7. [조건부 B] 백엔드 API 및 DB 3종 SQL 설계 (`api` 전용)
- **적용 여부**: `N/A (해당 없음)`
