# 📋 [remote-products] 작업 현황 및 TODO (`docs/todo.md`)

> **✍️ 문서 작성 및 한국어 가독성 원칙 (필수 준수)**
> 1. **승인자 중심의 읽기 쉬운 한국어 서술**: 모든 항목은 승인자가 한눈에 이해할 수 있도록 자연스러운 한국어로 작성합니다.
> 2. **문맥에 맞는 한글 표기 우선**: 한글 문장 안에서 한국어로 쓰는 것이 자연스러운 용어(예: 호스트, 리모트, 컴포넌트, 서비스, 라우팅, 이벤트 버스, 시드 데이터 등)는 억지로 영어를 섞지 않고 한글로 표기합니다.
> 3. **범용 영문 약어 및 코드 키워드 유지**: `PR`, `TDD`, `MFE`, `API`, `DB`, `SQL` 같은 약어나 `exposes`, `remotes`, `singleton`, `ErrorBoundary`, `Ark UI`, `TanStack Query` 등 고유 명칭·코드 키워드는 그대로 영어로 표기합니다.

---

## 📌 1. 서비스 메타데이터 및 역할
- **스코프 ID (`Scope ID`)**: `products`
- **대상 경로**: `apps/remote-products` (루트 작업은 루트 [`todo.md`](../../../todo.md)에서 통합 관리)
- **기술 스택**: `Vite 7 + React 19 + TypeScript 5.7 + @module-federation/vite + TanStack Query v5 + React Hook Form + Zod + ky + es-toolkit + MSW + Vitest`
- **최종 업데이트**: `2026-12-05`
- **핵심 역할**: 상품 카탈로그 조회·카테고리/검색어 필터링 및 장바구니 담기(`POST /api/cart`) 기능을 담당하는 도메인 원격 마이크로 앱입니다 (`Port 3002`). `remote_shared`(`Port 3004`)의 디자인 시스템·테마·유틸리티를 런타임 소비하는 동시에 호스트(`host-vite:3000`, `host-rspack:3001`)에 `./ProductList` 컴포넌트를 노출하며, **상태 동기화 아키텍처 비교 학습 모드(`Mode A: 독립 QueryClient + CustomEvent` vs `Mode B: 싱글톤 sharedQueryClient + invalidateQueries`)**를 지원합니다.
- **노출 모듈 (`exposes`)**:
  - `./ProductList` (`./src/exposed/ProductList.tsx`): 상품 카탈로그 그리드, 카테고리/키워드 필터 바, 1.5초 로딩 지연 시뮬레이션 스켈레톤 및 장바구니 담기 통합 컴포넌트 (`@mf-types.zip` 원격 타입 생성 포함)
- **소비 모듈 (`remotes`) / 외부 의존성**:
  - `remote_shared` (`http://localhost:3004/mf-manifest.json`): `remote_shared/ui`, `remote_shared/theme`, `remote_shared/utils` 런타임 소비 및 `@mf-types` 자동 동기화 (`@ark-ui/react`, `clsx` 직접 설치 0%)
  - `api-server` (`http://localhost:4000/api`): `GET /api/products`, `POST /api/cart` REST API 연동

---

## 🚀 2. 현재 진행 중인 작업
> 현재 활성화된 브랜치에서 진행 중인 작업입니다. (동시에 1개의 작업만 진행 권장)

- *현재 진행 중인 작업이 없습니다.*

---

## 📝 3. 예정된 작업 목록 (백로그)
> 앞으로 이 서비스 스코프에서 진행할 작업 목록입니다. 작업 시작 시 `features/YYYYMMDD-<작업명>/` 폴더를 생성하고 위 섹션으로 이동합니다.

- [ ] **[Phase 2 - Step 2.1] 상품 상세 하위 라우트(`/products/:id`) 및 호스트 라우터 히스토리 동기화**: 단독 실행(`BrowserRouter`)과 호스트 결합(하위/메모리 라우터) 시 `window.history` 충돌 방지 라우팅 구현
- [ ] **[Phase 3 - Step 3.3] 상품 리모트 에러 출처 메타데이터(`moduleMetadata`) 연동**: 분산 마이크로 앱 콜스택 추적 실험 연동

---

## ✅ 4. 완료된 작업 이력
> 사용자가 PR 머지를 승인한 직후, 실제 머지 실행 전에 완료 체크(`[x]`) 및 완료일을 기록합니다.

- [x] **[`20261203-remove-jsdom-abort-patch`](./features/20261203-remove-jsdom-abort-patch/01-plan-and-design.md)**: [`Vitest v4` 후속 정리] `src/testing/setup.ts`의 구 `Vitest v3` 우회용 `JsdomCompatibleRequest` · `globalThis.Request`/`fetch` 몽키패치 완전 제거 및 표준 `AbortSignal` 진행 중(in-flight)/사전 취소(pre-aborted) 검증 보강 (`Port 3002`) — **완료일: `2026-12-05`** (PR #23)
  - **작업 브랜치**: `products/chore/remove-jsdom-abort-patch` (`Scope: products`)
  - **관련 문서**: [01-plan-and-design.md](./features/20261203-remove-jsdom-abort-patch/01-plan-and-design.md) | [02-tdd-spec.md](./features/20261203-remove-jsdom-abort-patch/02-tdd-spec.md) | [03-code-review.md](./features/20261203-remove-jsdom-abort-patch/03-code-review.md)
  - **핵심 성과**: `src/testing/setup.ts` 전역 `Request`/`fetch` 몽키패치 완전 제거, `catalog-api.test.ts`에 `TC-01`(MSW 지연 응답 도중 `controller.abort()` 즉시 중단), `TC-02`(몽키패치 비존재 정적·런타임 회귀 차단), `EC-01`(사전 취소 신호 전달 시 네트워크 호출 `0회` 중단) 추가, `Vitest 7개 파일 / 41건`(루트 전체 `52개 파일 / 192건`)·`typecheck`·`vite build`·`Biome` 전원 통과 (`docs/service-registry.md` 반영)

- [x] **[`20261127-event-source-id`](./features/20261127-event-source-id/01-plan-and-design.md)**: [Step 1.3/1.5 후속 정비] `Mode A` 이벤트 발신자 식별(`sourceId`: `remote-products:<uuid>` 단일 생성·필수 주입), 단독 쇼케이스 `meta.sourceId` 로그, 로컬 스텁 정본 동기화, `<QueryClientProvider key={effectiveSyncMode}>` 리마운트 및 `vite.config.ts` React 서브패스 3종(6종 싱글톤) 통일 (`Port 3002`) — **완료일: `2026-11-28`** (PR #19)
  - **작업 브랜치**: `products/feat/event-source-id` (`Scope: products`)
  - **관련 문서**: [01-plan-and-design.md](./features/20261127-event-source-id/01-plan-and-design.md) | [02-tdd-spec.md](./features/20261127-event-source-id/02-tdd-spec.md) | [03-code-review.md](./features/20261127-event-source-id/03-code-review.md)
  - **핵심 성과**: `ProductList` `useRef` 지연 초기화로 인스턴스당 1회 `createMfeEventSourceId('remote-products')` 생성 및 `ProductCatalogView` → `useAddToCartMutation` 필수(`eventSourceId: string`) 전달, 단독 쇼케이스 실시간 로그 `source={log.sourceId}` 표시, 로컬 스텁 표준 4대 이벤트·`sourceId` 정본 동기화, `<QueryClientProvider key={effectiveSyncMode}>` 리마운트 및 `vite.config.ts` React 서브패스 3종 추가(6종 싱글톤 통일), `Vitest 7개 파일 / 38건`(루트 전체 `51개 파일 / 179건`)·무-Shim `typecheck`·`vite build`·`Biome` 전원 통과 (`docs/service-registry.md` 반영)

- [x] **[`20261119-remove-ark-type-shim`](./features/20261119-remove-ark-type-shim/01-plan-and-design.md)**: [Step 1.2/1.3 후속 정리] `src/vite-env.d.ts` 내 `@ark-ui/react/*` 임시 타입 Shim(10~89행) 제거 및 갱신된 `@mf-types` 기반 무-Shim 소비 검증 (`Port 3002`) — **완료일: `2026-11-19`** (PR #11)
  - **작업 브랜치**: `products/chore/remove-ark-type-shim` (`Scope: products`)
  - **관련 문서**: [01-plan-and-design.md](./features/20261119-remove-ark-type-shim/01-plan-and-design.md) | [02-tdd-spec.md](./features/20261119-remove-ark-type-shim/02-tdd-spec.md) | [03-code-review.md](./features/20261119-remove-ark-type-shim/03-code-review.md)
  - **핵심 성과**: `@ark-ui/react/*` 임시 `declare module` Shim 5개 블록(80줄) 완전 제거, `TC-01 / EC-01` 무-Shim 및 `@mf-types` 전이 누출 `0건` 정적 회귀 테스트 추가, 최신 `remote-shared(3004)` `@mf-types.zip` 재수신 기반 무-Shim `vite build`·`tsc --noEmit`·`Vitest 7개 파일 / 33건`(전체 `98건`)·`Biome` 전원 통과 (`Study 09` 로드맵 완결)

- [x] **[`20261107-catalog-list`](./features/20261107-catalog-list/01-plan-and-design.md)**: [Phase 1 - Step 1.3] 상품 목록 원격 앱(`./ProductList`), `Mode A vs Mode B` 상태 동기화, 비인증 3중 방어, UI 책임 분리 및 단독 실행 쇼케이스 구축 (`Port 3002`) — **완료일: `2026-11-19`** (PR #7)
  - **작업 브랜치**: `products/feat/catalog-list` (`Scope: products`)
  - **관련 문서**: [01-plan-and-design.md](./features/20261107-catalog-list/01-plan-and-design.md) | [02-tdd-spec.md](./features/20261107-catalog-list/02-tdd-spec.md) | [03-code-review.md](./features/20261107-catalog-list/03-code-review.md)
  - **핵심 성과**: 양방향 MF 2.0(`remote_shared` 소비 + `./ProductList` 노출·`@mf-types.zip` 양방향 동기화), `DeferredRemoteProxy` 3중 방어, `Mode A`(지연 생성 독립 `QueryClient` + `mfe:cart-updated`) vs `Mode B`(싱글톤 `sharedQueryClient` + `cancelQueries`/`invalidateQueries`), 비인증 3중 방어(`SSOT § 5.4.2`), `DEV`/`PROD` 스키마 에러 이원화 및 `CatalogErrorBanner`·`ProductCatalogContent` 분리, `Vitest 7개 파일 / 32건`·`typecheck`·`vite build`·`Biome` 전원 통과 (`docs/service-registry.md` 등록 완료)
