# 전체 프로젝트 진행 현황 및 마스터 TODO (`todo.md`)

> **문서 목적**: 전체 파일을 매번 탐색하지 않고도 현재 프로젝트가 어디까지 진행되었고 다음 작업이 무엇인지 즉시 파악하기 위한 **최우선 참조 문서(전체 마스터 현황판 + 루트 `Scope: root` 할 일 통합 관리)**입니다.
> - **작업 시작 시(1단계)**: `SessionStart` / `PreInvocation` 훅이 이 파일(`todo.md`)과 대상 마이크로 앱의 `apps/<서비스>/docs/todo.md`를 가장 먼저 읽어 에이전트 컨텍스트에 자동 주입합니다.
> - **머지 승인 시(5단계)**: PR 확인 후 사용자가 머지를 승인하면, **실제 머지가 일어나기 직전에** 반드시 이 문서(`todo.md`)와 해당 서비스의 `apps/<서비스>/docs/todo.md`를 업데이트해야 합니다 (`verify-todo-before-merge.mjs` 훅으로 강제).

---

## 📍 현재 진행 상태 요약 (Current Status)

- **현재 단계**: **Phase 1 — 통합 대시보드 뷰 & 핵심 프로세스 구축 단계** (`Phase 0` 사전 아키텍처·문서·하네스 구축 완료)
- **최근 완료 작업**:
  - **[Step 1.2/1.5 후속 정비 (`shared`)] `remote-shared` `ThemeProvider` `mfe:theme-changed` 발신자 식별(`sourceId`: `remote-shared-theme:<uuid>`) 및 자기 에코 차단(`MfeInspector` 4대 이벤트 `anonymous` 0건 완성), `ThemeContext` 기본 폴백 무효 테마 방어(`isThemeMode`), 공통 유효성·스키마 에러 리포트 유틸리티 5종(`normalizeUserId`, `isThemeMode`, `isSyncMode`, `extractSchemaIssues`, `formatErrorReport`) 및 타입 2종(`SchemaIssueDetail`, `ErrorReport`) 노출 완료** (`apps/remote-shared`, `docs/service-registry.md`, `Vitest 19개 파일 / 54건`·루트 전체 `53개 파일 / 206건` 통과, PR #20)
  - **[`Vitest v4` 후속 정리 2차 (`cart`)] `apps/remote-cart/src/testing/setup.ts`의 구 `Vitest v3` 우회용 `JsdomCompatibleRequest` · `globalThis.Request`/`fetch` 몽키패치 제거 및 진행 중(in-flight)/사전 취소(pre-aborted) 표준 `AbortSignal` TDD 테스트 3건 보강 완료 (워크스페이스 전역 몽키패치 청산 완결)** (`apps/remote-cart`, `docs/service-registry.md`, `Vitest 9개 파일 / 46건`·루트 전체 `52개 파일 / 195건` 통과, PR #24)
  - **[`Vitest v4` 후속 정리 1차 (`products`)] `apps/remote-products/src/testing/setup.ts`의 구 `Vitest v3` 우회용 `JsdomCompatibleRequest` · `globalThis.fetch` 몽키패치 제거 및 진행 중(in-flight)/사전 취소(pre-aborted) 표준 `AbortSignal` TDD 테스트 3건 보강 완료** (`apps/remote-products`, `docs/service-registry.md`, `Vitest 7개 파일 / 41건`·루트 전체 `52개 파일 / 192건` 통과, PR #23)
  - **[AI 하네스 품질 게이트 개편] 매 응답 `Stop` 훅(`verify-stop-gate.mjs`) 제거, 토큰 절약형 테스트 래퍼(`pnpm test:compact` / `run-tests-compact.mjs`) 신설 및 공통 품질 게이트(`verify-quality-gate.mjs`)를 `lefthook pre-push` · `PreToolUse`(`gh pr create` / `git push --no-verify`)로 일원화 완료** (`.agents/hooks.json`, `lefthook.yml`, `scripts/`, `package.json`, `GEMINI.md`, `Study 03`, `Study 06`, `Vitest 52개 파일 / 189건` 통과, PR #22)
  - **[루트 테스트 인프라 정비] 워크스페이스 중앙 `pnpm catalog` `Vitest v4 (4.1.12)` 업그레이드, `engines.node >=22.12.0` 정렬, 루트 `tsconfig.json` 신설 및 Mac `Node v24` + `jsdom` `AbortSignal` 호환성 근본 해결 완료** (`pnpm-workspace.yaml`, `package.json`, `tsconfig.json`, `README.md`, `Study 06`, `Vitest 52개 파일 / 182건` 통과, PR #21)
  - **[Step 1.3/1.5 후속 정비] `remote-products` `Mode A` 이벤트 발신자 식별(`sourceId`: `remote-products:<uuid>` 단일 생성·필수 주입), 단독 쇼케이스 `meta.sourceId` 로그, 로컬 테스트 스텁 정본 동기화, `<QueryClientProvider key={effectiveSyncMode}>` 리마운트 및 `vite.config.ts` React 서브패스 3종(6종 싱글톤) 통일 완료** (`apps/remote-products`, `docs/service-registry.md`, `Vitest 7개 파일 / 38건`·루트 전체 `51개 파일 / 179건` 통과, PR #19)
  - **[Phase 1 - Step 1.5 (`host-vite`)] `Vite 7` 공통 껍데기 호스트(`apps/host-vite:3000`) 통합 대시보드, 3대 리모트(`Vite` 2종 + `Rsbuild/Rspack` 1종) 무-Shim 이종 번들러 결합, `shareStrategy: 'loaded-first'` + `@tanstack/react-query` 선행 로드 레이스 방어, `bootstrap-fallback` `<template>`·CSS 지연 로드 분리, `react-error-boundary` + CSS Modules 장애 격리(`RemoteErrorBoundary`), 실시간 `MfeInspector` 및 공통 호스트 아키텍처 정본(`Study 14`) 구축 완료** (`apps/host-vite`, `docs/study/14-mfe-host-shell-and-inspector-architecture.md`, `docs/service-registry.md`, `Vitest 8개 파일 / 25건`·루트 전체 `51개 파일 / 174건` 통과, PR #18)
  - **[Step 1.4 후속 개선 2차] `remote-cart` `Mode A` 자기 에코(Self-Echo) 중복 `invalidateQueries` 제거, `QueryClient` 단위 동기화 채널(`cart-sync-channel`) 리팩토링, `Mode A ↔ Mode B` `QueryObserver` Split-Brain 해소(`key` 리마운트), `Mode B`·비로그인 빈 채널 생성 `0회` 격리 및 `Study 12` 심화·`Study 13` 신규 작성 완료** (`apps/remote-cart`, `docs/study/`, `docs/service-registry.md`, `Vitest 9개 파일 / 43건`·루트 전체 `43개 파일 / 149건` 통과, PR #17)
  - **[Step 1.4 후속 개선 1차] `remote-shared/utils` `mfeEventBus`·`useMfeEvent` 발신자 식별(`sourceId` / `ignoreSourceId`) 기반 자기 에코(Self-Echo) 자동 필터링, `createMfeEventSourceId(prefix)` 헬퍼 추가 및 `Study 04 (#09)` · `Study 12` 현행화 완료** (`apps/remote-shared`, `docs/study/`, `docs/service-registry.md`, `Vitest 18개 파일 / 43건`·루트 전체 `42개 파일 / 132건` 통과, PR #16)
  - **[Step 1.2/1.4 후속 정리] `remote-shared` `vite.config.ts` React 서브패스 3종(`react/jsx-runtime`, `react/jsx-dev-runtime`, `react-dom/client`) 명시 공유 통일, 미사용 `MFE_EVENTS.CSS_ISOLATION_CHANGED` 이벤트 계약 제거 및 폐기·미등록 이벤트 런타임 방어 가드 보강 완료** (`apps/remote-shared`, `docs/service-registry.md`, `Vitest 18개 파일 / 38건`·루트 전체 `42개 파일 / 127건` 통과, PR #15)
  - **[Phase 1 - Step 1.4] 프로젝트 최초 `Rsbuild(Rspack)` 장바구니 원격 앱(`./CartWidget`, `Port 3003`), `Mode A vs Mode B` 대칭 동기화, 비인증 3중 차단, 이종 번들러(`Rspack` ↔ `Vite`) 무-Shim `@mf-types` 소비·React 서브패스 3종 공유 및 `Study 08(Part 3)` · `Study 11(CSS 폰트 가이드)` · `Study 12(Mode A Self-Echo & QueryClient 동기화)` 구축 완료** (`apps/remote-cart`, `docs/service-registry.md`, `Vitest 8개 파일 / 26건`·루트 전체 `42개 파일 / 124건` 통과, PR #14)
  - **[학습 가이드 정비 & 확장] 스터디 문서(`Study 01 ~ 09`) 현행 코드베이스 정합성 보정, `Study 04 · 05` 명사형 기술 레퍼런스 포맷 통일 및 MFE 실서비스 프로덕션 배포·운영 가이드(`Study 10`, `Step 1.7`) 신설 완료** (`docs/study/`, `GEMINI.md`, `README.md`, `todo.md`, PR #13)
  - **[Step 1.2/1.3 후속 정리] `remote-products`의 `src/vite-env.d.ts` 내 `@ark-ui/react/*` 임시 타입 Shim(80줄) 완전 제거 및 최신 `@mf-types` 기반 무-Shim 소비 검증 완료** (`apps/remote-products`, `docs/service-registry.md`, `Vitest 7개 파일 / 33건`·루트 전체 `98건` 통과, PR #11 — `Study 09` 로드맵 완결)
  - **[Step 1.2/1.3 후속 정리 및 개선] `remote-shared/ui` 노출 Props 13종 경계 캡슐화(`ComponentPropsWithoutRef` 기반 전환으로 `@ark-ui/react` 타입 누출 `0건` 달성), `dev.disableDynamicRemoteTypeHints: true` 적용 및 `src/**` `.js` 확장자 일괄 제거 완료** (`apps/remote-shared`, `GEMINI.md`, `docs/service-registry.md`, `Vitest 18개 파일 / 35건`·루트 전체 `97건` 통과, PR #10)
  - **[Phase 1 - Step 1.3] 상품 목록 원격 앱(`./ProductList`), `Mode A vs Mode B` 상태 동기화, 비인증 3중 방어, UI 책임 분리 및 단독 실행 쇼케이스 구축 완료** (`apps/remote-products`, `docs/service-registry.md`, `Vitest 7개 파일 / 32건` 통과, PR #7)
  - **[학습 가이드 확장] `docs/study/` 3종 신규 작성 완료** (`Study 07` 클로저·`useRef` 패턴, `Study 08` `AbortSignal` 비동기 취소, `Study 09` MFE 원격 타입 경계 캡슐화)
  - **[하네스 & 워크플로우 보강] 1단계 착수 전 작업 브랜치 선생성 강제(`Branch Gate`) 및 5단계 PR 생성·머지 분리(`5-A / 5-B / 5-C`, `PR Gate`) 하네스 구축 완료** (`GEMINI.md`, `Study 03`, `scripts/verify-scope.mjs`, `scripts/verify-todo-before-merge.mjs`)
  - **[Phase 1 - Step 1.2 보강] `remote-shared` Module Federation 2.0 정식 원격 타입(`@mf-types.zip`, `dts.generateTypes: true`) 생성·서빙 활성화 완료** (`apps/remote-shared`, `docs/service-registry.md`)
  - **[Phase 1 - Step 1.2] 원격 공통 디자인 시스템(`Ark UI`), 실시간 4종 테마 & MFE 공통 유틸리티 구축 완료** (`apps/remote-shared`, `docs/service-registry.md`)
  - **[Phase 1 - Step 1.1] 백엔드 API 서버 & 내장 SQLite 3종 SQL 구축 완료** (`apps/api-server`, `docs/service-registry.md`)
  - **[Phase 1 - Step 1.0] Phase 1 서비스 간 공통 연동 계약(API · EventBus · Shared Exposes · Remote Props · `@mf-types` 원격 타입 동기화) 정본 설계 및 머지 완료** (`docs/features/20261027-phase1-service-contracts/01-plan-and-design.md`)
  - 영구 학습 문서 폴더 `docs/study/` 6종 학습 가이드 Q&A 대폭 보강 (Study 01 Q9·Q10, Study 02 Q1.1·Q6·Q6-1·Q10 `@mf-types` 및 CSR vs SSR/Next.js MFE 비교, Study 04 #01·#04 `@mf-types.zip` 원격 타입 자동 동기화, Study 05 #05·#06, Study 06 `pnpm`·`Turborepo`·`Vite` 3계층 관계도 및 `catalog:` 원리 등)
  - 초기 마스터 설계 문서 3종(`02-infra-and-architecture.md`, `03-setup-and-convention.md`, `04-workflow-and-harness.md`)을 Git 미추적 `temp/` 폴더로 격리 보관
  - `docs/templates/` 표준 문서·코드 리뷰·PR 템플릿 5종(`todo`, `01-plan-and-design`, `02-tdd-spec`, `03-code-review`, `pull-request`) 생성 및 한국어 가독성 원칙 반영
  - **[Phase 0 - Step 0.1 & 0.2]** 각 서비스의 코드·테스트 폴더 아키텍처(`exposed/` + 경량 FSD `features/{ui,api,model}` + 단위 테스트 `Co-location` & `testing/`·`__tests__/`) 및 표준 라이브러리(`TanStack Query + ky`, `React Hook Form + Zod`, `date-fns`, `es-toolkit`, `Ark UI + clsx`, `msw`, `supertest`, Node 22 내장 `node:sqlite`, `pnpm catalog:` 다중 앱 공유 전용 분리) 확정 완료
  - **[Phase 0 - Step 0.3 & 0.4]** 루트 크로스 플랫폼 워크스페이스 설정(`biome.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `lefthook.yml`, `README.md`, `GEMINI.md`) 및 Antigravity 5대 라이프사이클 훅(`.agents/hooks.json`, `scripts/*.mjs` 8종) TDD 구현 및 최종 리뷰 승인 완료
- **다음 진행 예정 작업 (Next Up)**:
  1. **[다음 대기 | `Scope: host-rspack` | `Branch: host-rspack/feat/dashboard`] [Phase 1 - Step 1.5 (`host-rspack`)] `Rsbuild(Rspack)` 공통 껍데기 호스트(`apps/host-rspack:3001`) 통합 대시보드, 장애 격리 및 실시간 `MfeInspector` 구축**
  2. **[다음 대기 | `Scope: root` | `Branch: root/test/phase1-mfe-smoke`] [Phase 1 - Step 1.6] Phase 1 실제 Module Federation 6개 서버 런타임 스모크 테스트 구축**

---

## 📋 전체 단계별 TODO 리스트

상태 표기: `[x]` 완료 | `[-]` 진행 중 | `[ ]` 대기 중

### Phase 0. 사전 아키텍처 설계·라이브러리 선정·하네스 구축 및 최종 문서 리뷰 (`Scope: root`)
> 본격적인 서비스 구현(`Phase 1`)에 들어가기 전에 폴더 아키텍처, 공통 유틸리티 라이브러리, 그리고 기본 AI 워크플로우 하네스(`GEMINI.md`, `hooks.json`)까지 모두 반영한 뒤 **승인자(사용자)의 최종 문서·하네스 전체 리뷰**를 거칩니다.

- [x] `docs/study/01-mfe-concepts-and-guide.md` 작성 및 보강 (MFE 개념, Q1~Q10, 6대 프로세스, 3대 디버깅 툴)
- [x] `docs/study/02-polyrepo-and-architecture-decisions.md` 작성 (물리적 멀티레포 5대 학습 요소, 앱별 `docs/` 응집도, 공통 템플릿 설계 Q&A)
- [x] `docs/study/03-ai-harness-and-tdd-workflow-guide.md` 작성 (전체 5단계 TDD 워크플로우, 하네스 3계층 및 5대 훅 동작 원리, 멀티레포 자동 동기화)
- [x] `docs/study/04-mfe-real-world-pitfalls-and-solutions.md` 작성 (**MFE 14대 실전 고유 이슈와 해결 아키텍처** 총정리)
- [x] `docs/study/05-fullstack-service-real-world-issues.md` 작성 (풀스택 서비스 구현 **16대 실전 이슈: FE · BE/DB · 공통 모듈 · 디자인** 총정리)
- [x] `docs/study/06-workspace-and-harness-setup-guide.md` 작성 (빈 폴더부터 따라 하는 워크스페이스·패키지 카탈로그·Lefthook·AI 하네스·GitHub CLI 초기 세팅 명령어 A-to-Z 가이드)
- [x] 임시 설계서 3종(`02-infra-and-architecture.md`, `03-setup-and-convention.md`, `04-workflow-and-harness.md`) 작성 및 최신화 *(Step 0.3에서 Git 미추적 `temp/` 폴더로 이동하여 참조 후, 전체 프로젝트 구축 완료 시점에 삭제)*
- [x] `Context7 MCP` 단일 등록 및 기존 미사용 MCP 제거
- [x] `docs/templates/` 공통 표준 문서·코드 리뷰·PR 템플릿 5종(`todo.template.md`, `01-plan-and-design.template.md`, `02-tdd-spec.template.md`, `03-code-review.template.md`, `pull-request.template.md`) 생성 및 한국어 가독성 원칙 반영
- [x] **Step 0.1: 각 서비스의 코드 및 테스트 코드 폴더 아키텍처 조사·선정 (`Context7` 활용)**
  - 프론트엔드(`exposed/` + 경량 FSD 세그먼트 `features/{ui,api,model}` + `testing/{stubs,msw}`), 백엔드(`app.ts`/`server.ts` 분리 + `modules/`), 테스트 코드(`Co-location` 단위 테스트 + `__tests__/` 통합 테스트) 하이브리드 아키텍처 확정 및 문서 반영 완료
- [x] **Step 0.2: 범용·최신 추천 유틸리티 및 보조 라이브러리 조사·선정 및 학습 문서 업데이트**
  - 클라이언트 패칭(`@tanstack/react-query` + `ky`), 폼·스키마 검증(`react-hook-form` + `@hookform/resolvers` + `zod`), 날짜(`date-fns`), 유틸리티(`es-toolkit`), 스타일 병합(`clsx`), TDD 모킹(`msw`, `supertest`), DB(`node:sqlite`), 버전 통제(`pnpm catalog:`) 선정 및 학습 문서 업데이트 완료
- [x] **Step 0.3: 루트 기본 워크스페이스 설정 및 AI 워크플로우 하네스(`GEMINI.md`, `.agents/hooks.json`, `scripts/*.mjs`) 구축** (`Branch: root/chore/init-workspace-harness`, `root/chore/refine-workflow-gates`, `root/chore/optimize-harness-gates`)
  - 문서 경로: 루트 `todo.md`, `docs/features/20261022-init-workspace-harness/`, `docs/features/20261107-refine-workflow-gates/` 및 `docs/features/20261129-optimize-harness-gates/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - `.gitignore`(`temp/`, `.mf/` 추적 제외 포함) 생성 및 루트 임시 설계서 3종(`02~04`)을 `temp/` 폴더로 이동 완료
  - `.gitattributes`, `.editorconfig`, `biome.json`, `pnpm-workspace.yaml`(`catalog:` 포함), `turbo.json`, `tsconfig.base.json`, `README.md` 생성 완료
  - 에이전트 하네스(`GEMINI.md`, `.agents/hooks.json`, `.agents/active-scope.json`, `scripts/*.mjs` 8종 — `main` 직접 쓰기 차단 및 PR 생성·머지 분리 게이트 포함) 및 Git 훅(`lefthook.yml`) TDD 구축 완료
- [x] **Step 0.4: ★ [필수 승인 게이트] 최종 문서(`docs/study/*`, 템플릿 5종) 및 워크플로우 하네스 전체 리뷰 및 승인**
  - Step 0.1 ~ 0.3의 결과가 모두 반영된 전체 문서와 하네스 최종 리뷰 통과 및 `main` 반영 완료 (`temp/` 폴더 내 초기 설계서는 Git 추적 없이 로컬 참조용으로 유지하며 전체 구축 완료 후 삭제)

---

### Phase 1. 통합 대시보드 뷰 & 핵심 프로세스 구축 (TDD 기반)
> **Step 0.4 최종 리뷰 승인 이후** 순차 진행합니다.
> - **다중 앱 연계 설계 원칙(SSOT)**: 여러 서비스가 연계되는 기능은 **Step 1.0(`Scope: root`)**에서 공통 인터페이스·이벤트·API 계약 설계 문서를 먼저 작성·머지합니다. 이후 각 앱(`Step 1.1 ~ 1.5`)에서는 내용을 중복 작성하지 않고 루트 정본 문서의 **항목(섹션 제목)**만 참조하여 각 앱의 설계 문서를 작성합니다. (앱 작업 중 계약 변경이 필요하면 앱 브랜치를 홀드하고 `root` 브랜치에서 정본을 먼저 업데이트·머지한 뒤 이어서 진행합니다.)

- [x] **Step 1.0: Phase 1 서비스 간 공통 연동 계약(API · EventBus · Shared Exposes · Remote Props) 정본 설계 및 머지** (`Scope: root` | `Branch: root/docs/phase1-service-contracts`, `root/docs/remove-default-userid-fallback`)
  - 문서 경로: `docs/features/20261027-phase1-service-contracts/01-plan-and-design.md` (본 코드 구현 없이 설계 문서만 작성 및 머지 완료; `§ 5.4.2~§ 5.4.3` `userId` 기본값 `'user-1'` 폴백 제거 및 비인증 차단 규약 보완 포함)
- [x] **Step 1.1: 백엔드 API 서버 & 내장 SQLite 3종 SQL 구축** (`Scope: api` | `Branch: api/feat/sqlite-and-rest-api`)
  - 문서 경로: `apps/api-server/docs/todo.md` 및 `apps/api-server/docs/features/20261031-sqlite-and-rest-api/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - DB 3종 SQL (`01-schema.sql`, `02-reset-seed.sql`, `03-drop-all.sql` + `_schema_comments` + `.sql-hashes.json`) 및 REST API TDD 구현 완료 (`Port 4000`, `docs/service-registry.md` 신설)
- [x] **Step 1.2: 원격 공통 디자인 시스템 & 유틸리티 구축** (`Scope: shared` | `Branch: shared/feat/ark-ui-and-utils`, `shared/feat/enable-mf-types`)
  - 문서 경로: `apps/remote-shared/docs/todo.md`, `apps/remote-shared/docs/features/20261102-ark-ui-and-utils/` 및 `apps/remote-shared/docs/features/20261106-enable-mf-types/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - `Ark UI (@ark-ui/react)` 캡슐화 컴포넌트(`Button`, `Heading(H1~H5)`, `Select`, `Skeleton`, `Badge`), 공통 레이아웃(`Container`, `Grid`, `Flex`, `Stack`, `Card`, `Splitter`, `Tabs`, `Collapsible`), 실시간 테마(`Indigo`/`Emerald`/`Rose`/`Dark`), 공통 유틸리티(`mfeEventBus`, `useMfeEvent`, `createScopedStorage`, `formatCurrency`, `formatDate`, `httpClient`, `sharedQueryClient`) 및 Module Federation 2.0 정식 원격 타입 아카이브(`@mf-types.zip`, `dts.generateTypes: true`) TDD 구현·노출 완료 (`Port 3004` / Vite, `docs/service-registry.md` 반영)
- [x] **Step 1.2 후속 정리 (`Scope: shared` | `Branch: shared/refactor/ui-prop-encapsulation`, PR #10 통합 완료)**:
  - `apps/remote-shared/vite.config.ts`의 `federation({ ... })` 옵션에 `dev: { disableDynamicRemoteTypeHints: true }` 추가 및 `apps/remote-shared/node_modules/.vite` 캐시 정리를 통해 소비자 앱(`remote-products` 등) `pnpm dev` 실행 시 발생하는 `dynamic-remote-type-hints-plugin` `ws://127.0.0.1:16322` WebSocket 연결 에러 제거 완료
  - 프론트엔드 번들러 표준(`Study 04 #01`)에 맞춰 `apps/remote-shared/src/**` 내부 상대 경로 import의 `.js` 확장자 일괄 제거 완료 (`0건` 정적 검증 포함)
- [x] **Step 1.2/1.3 후속 개선 (`Scope: shared` PR #10 · `Scope: products` PR #11 최종 완료)**:
  - [x] (`Scope: shared` | `Branch: shared/refactor/ui-prop-encapsulation`, PR #10) `remote-shared/ui` 노출 컴포넌트 Props 13종(`Button`, `Select`, `Splitter`, `Tabs`, `Collapsible` 등)이 `@ark-ui/react` 타입을 직접 상속하지 않고 `React.ComponentPropsWithoutRef` + 허용 속성만 노출하도록 경계 캡슐화 완료 (`dist/@mf-types/**/*.d.ts` 내 `@ark-ui/react` 참조 `0건` 실증, `GEMINI.md` 3조 3항 현행화 및 [`Study 09`](./docs/study/09-mfe-shared-types-and-design-system-encapsulation.md) 반영)
  - [x] (`Scope: products` | `Branch: products/chore/remove-ark-type-shim`, PR #11) `remote-products`의 `src/vite-env.d.ts` 내 `@ark-ui/react/*` 임시 타입 Shim(10~89행) 제거, 정적 회귀 차단 테스트(`TC-01 / EC-01`) 추가 및 갱신된 `@mf-types` 기반 무-Shim 소비 검증 완료 (`vite build` · `tsc --noEmit` · `Vitest 33건` 통과)
- [x] **Step 1.3: 상품 목록 원격 앱 구축** (`Scope: products` | `Branch: products/feat/catalog-list`)
  - 문서 경로: `apps/remote-products/docs/todo.md` 및 `apps/remote-products/docs/features/20261107-catalog-list/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - `./ProductList` 컴포넌트, 장바구니 담기 **비교 학습 모드(`Mode A: 리모트별 독립 QueryClient + CustomEvent` vs `Mode B: 싱글톤 sharedQueryClient + invalidateQueries`)**, 비인증(`userId` 미전달/`null`) 3중 읽기 전용 방어, `DeferredRemoteProxy` 3중 방어, `DEV`/`PROD` 스키마 에러 이원화 및 단독 실행(Standalone) 쇼케이스 TDD 구현·머지 완료 (`Port 3002` / Vite 7, `Vitest 7개 파일 / 32건`·`typecheck`·`vite build`·`Biome` 통과, `docs/service-registry.md` 반영)
- [x] **Step 1.4: 장바구니 원격 앱 구축** (`Scope: cart` | `Branch: cart/feat/cart-widget-sync`, PR #14)
  - 문서 경로: `apps/remote-cart/docs/todo.md` 및 `apps/remote-cart/docs/features/20261123-cart-widget-sync/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - 프로젝트 최초 `Rsbuild(Rspack)` + `@module-federation/rsbuild-plugin(^2.9.3)` 리모트 앱(`Port 3003`) 구축: `./CartWidget` 컴포넌트, **비교 학습 모드(`Mode A: CustomEvent 수신 후 독립 QueryClient 재조회` vs `Mode B: sharedQueryClient 캐시 무효화 자동 감지`)**, 비인증 3중 차단, `.cart-*` 프리픽스 및 전역 태그 선택자 금지 정적 회귀 검증, React 서브패스 3종(`jsx-runtime`/`jsx-dev-runtime`/`react-dom/client`) 명시 공유, `syncCartAfterMutation` 공통 헬퍼 리팩토링 및 단독 실행(`샘플 상품 담기` 포함) 쇼케이스 TDD 구현 완료 (`Vitest 8개 파일 / 26건`·루트 전체 `42개 파일 / 124건`·`rsbuild build`·무-Shim `typecheck`·`Biome` 통과, `docs/service-registry.md` 반영)
- [x] **Step 1.2/1.4 후속 정리 (`Scope: shared` | `Branch: shared/chore/cleanup-subpaths-and-unused-events`, PR #15)**:
  - 문서 경로: `apps/remote-shared/docs/todo.md` 및 `apps/remote-shared/docs/features/20261123-cleanup-subpaths-and-unused-events/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - `apps/remote-shared/vite.config.ts`에 React 서브패스 3종(`react/jsx-runtime`, `react/jsx-dev-runtime`, `react-dom/client`) 명시 공유 통일, 미사용 `MFE_EVENTS.CSS_ISOLATION_CHANGED` 계약 제거(표준 4종 확정), 폐기·미등록 이벤트 런타임 방어 가드 보강 및 `dist/@mf-types` 폐기 심볼 `0건` 검증 완료 (`Vitest 18개 파일 / 38건`·루트 전체 `42개 파일 / 127건` 통과, `docs/service-registry.md` 반영)
- [x] **Step 1.4 후속 개선 1차 (`Scope: shared` | `Branch: shared/feat/event-bus-source-id`, PR #16)**:
  - 문서 경로: `apps/remote-shared/docs/todo.md`, `apps/remote-shared/docs/features/20261124-event-bus-source-id/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`), [`Study 04 (#09)`](./docs/study/04-mfe-real-world-pitfalls-and-solutions.md), [`Study 12`](./docs/study/12-mfe-event-self-echo-and-queryclient-sync.md)
  - `remote-shared/utils` `mfeEventBus`·`useMfeEvent`에 평문 `CustomEvent.detail` 예약 메타 키(`__mfeSourceId`) + `Zod strip` 기반 양방향 100% 하위 호환 `{ sourceId }` / `{ ignoreSourceId }` 자기 에코 자동 필터링과 `createMfeEventSourceId(prefix)` 헬퍼 추가 완료 (`Vitest 18개 파일 / 43건`·루트 전체 `42개 파일 / 132건` 통과, `docs/service-registry.md` 반영)
- [x] **Step 1.4 후속 개선 2차: `remote-cart` `Mode A` 자기 에코(Self-Echo) 제거 및 `QueryClient` 단위 동기화 채널 리팩토링** (`Scope: cart` | `Branch: cart/refactor/queryclient-sync-channel`, PR #17)
  - 문서 경로: `apps/remote-cart/docs/todo.md`, `apps/remote-cart/docs/features/20261124-queryclient-sync-channel/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`), [`Study 12`](./docs/study/12-mfe-event-self-echo-and-queryclient-sync.md), [`Study 13`](./docs/study/13-cart-click-to-render-flow-and-loading-ux.md)
  - `remote-shared/utils`의 `createMfeEventSourceId('remote-cart')` 및 `{ sourceId }` / `{ ignoreSourceId }`를 결합해 `apps/remote-cart` 내부에 `Symbol.for` `WeakMap<QueryClient, Channel>` + Ref-Counting 단일 리스너 + `useSyncExternalStore` 사용자별 수신 카운터를 도입하고, 쿼리 키 `['cart', userId, { apiBaseUrl, simulateDelay }]` 정렬, `emit` 선행(`try/catch` 격리) → `await invalidateQueries` 1회 적용, `<QueryClientProvider key={effectiveSyncMode}>` 리마운트(Split-Brain 해소), `Mode B`·비로그인 빈 채널 생성 `0회` 격리 및 3지표(`receivedEventCount` / `invalidateQueries` / 실제 `GET /api/cart`) 8대 회귀 테스트 구축 완료 (`Vitest 9개 파일 / 43건`·루트 전체 `43개 파일 / 149건` 통과, `docs/service-registry.md` 반영)
- [x] **Step 1.3/1.5 후속 정비: `remote-products` `Mode A` 이벤트 발신자 식별(`sourceId`) 적용 및 이종 번들러·스텁 정합화** (`Scope: products` | `Branch: products/feat/event-source-id`, PR #19)
  - 문서 경로: `apps/remote-products/docs/todo.md` 및 `apps/remote-products/docs/features/20261127-event-source-id/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - `ProductList` 최초 렌더 시 `createMfeEventSourceId('remote-products')` 1회 지연 생성 및 하위 `ProductCatalogView` → `useAddToCartMutation` 필수(`eventSourceId: string`) 주입으로 `Mode A` `mfe:cart-updated`에 `sourceId` 첨부(`host-vite` `MfeInspector` `anonymous` 해소), 단독 쇼케이스 `meta.sourceId` 로그 표기, 로컬 테스트 스텁 정본 동기화(폐기 `CSS_ISOLATION_CHANGED` 제거), `<QueryClientProvider key={effectiveSyncMode}>` 리마운트 및 `vite.config.ts` React 서브패스 3종(6종 싱글톤) 통일 완료 (`Vitest 7개 파일 / 38건`·루트 전체 `51개 파일 / 179건`·`typecheck`·`vite build`·`Biome` 통과, `docs/service-registry.md` 반영)
- [x] **Step 1.2/1.5 후속 정비: `remote-shared` `ThemeProvider` `sourceId` 자기 에코 차단 및 공통 유효성·에러 리포트 유틸리티 노출** (`Scope: shared` | `Branch: shared/feat/theme-source-id-and-validators`, PR #20)
  - 문서 경로: `apps/remote-shared/docs/todo.md` 및 `apps/remote-shared/docs/features/20261128-theme-source-id-and-validators/` (`01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md`)
  - `ThemeProvider` 마운트당 1회 `createMfeEventSourceId('remote-shared-theme')` 지연 생성·`mfe:theme-changed` 발신 및 `ignoreSourceId` 자기 에코 차단(`MfeInspector` 4대 이벤트 `anonymous` 0건 완성), `ThemeContext` 기본 폴백 무효 테마 방어(`isThemeMode`), `remote_shared/utils` 최소 정예 공통 유틸리티 5종(`normalizeUserId`, `isThemeMode`, `isSyncMode`, `extractSchemaIssues`, `formatErrorReport`) 및 타입 2종(`SchemaIssueDetail`, `ErrorReport`) 노출·`dist/@mf-types` 무누출(`@ark-ui/react`·`zod` 참조 `0건`) TDD 구현 완료 (`Vitest 19개 파일 / 54건`·루트 전체 `53개 파일 / 206건`·`typecheck`·`vite build`·`Biome` 통과, `docs/service-registry.md` 반영)
- [-] **Step 1.5: 공통 껍데기 호스트 2종 구축** (`Scope: host-vite` 완료 · `Scope: host-rspack` 대기)
  - [x] **`apps/host-vite` (`Port 3000` | `Branch: host-vite/feat/dashboard`, PR #18)**: `Vite 7` 공통 껍데기 호스트 통합 대시보드, 동종 `Vite`(`remote_shared:3004`, `remote_products:3002`, `type: 'module'`) + 이종 `Rspack`(`remote_cart:3003`, `type: 'var'`) 무-Shim 동시 소비, `shareStrategy: 'loaded-first'` + `@tanstack/react-query` 선행 로드 레이스 방어, `bootstrap-fallback` `<template>`·CSS 지연 로드 분리, `react-error-boundary` + CSS Modules 기반 `RemoteErrorBoundary` 장애 격리, 실시간 `MfeInspector`(`Mode A ↔ Mode B` 비교 전환·4대 이벤트 스트림·`sharedQueryClient` 캐시 스냅샷) 및 공통 정본 [`Study 14`](./docs/study/14-mfe-host-shell-and-inspector-architecture.md) 구축 완료 (`apps/host-vite/docs/features/20261126-dashboard/`, `Vitest 8개 파일 / 25건`·루트 전체 `51개 파일 / 174건` 통과, `docs/service-registry.md` 반영)
  - [ ] **`apps/host-rspack` (`Port 3001` | `Branch: host-rspack/feat/dashboard`)**: `Rsbuild(Rspack)` 공통 껍데기 호스트 통합 대시보드, `Suspense` + `Skeleton` (1.5초 지연 시뮬레이션), `RemoteErrorBoundary` 장애 격리 및 실시간 `MfeInspector` TDD 구현 (`apps/host-rspack/docs/todo.md`, `apps/host-rspack/docs/features/YYYYMMDD-dashboard/`)
- [ ] **Step 1.6: ★ [필수] Phase 1 실제 Module Federation 런타임 연결 스모크 테스트** (`Scope: root` | `Branch: root/test/phase1-mfe-smoke`)
  - 문서 경로: `docs/features/YYYYMMDD-phase1-mfe-smoke/` (`01-plan-and-design.md`, `02-tdd-spec.md`)
  - `Vitest`의 로컬 스텁(`stubs/`) 모킹이 잡아내지 못하는 실제 번들러 런타임 연결(`Host(3000/3001) → remoteEntry.js / mf-manifest.json → Remote(3002/3003) → remote-shared(3004) → 싱글톤 협상 및 실제 렌더링`)이 정상 동작하는지 6개 서버를 실제로 띄워 검증하는 얇은 스모크 테스트(`scripts/verify-mfe-smoke.mjs`) 구축 및 통과 확인
- [ ] **Step 1.7: 실서비스 프로덕션 배포 패키지 정제 및 정적 서빙 통합 검증** (`Scope: root` | `Branch: root/chore/prod-static-deploy-preview`)
  - 참조 가이드: [`docs/study/10-mfe-production-deployment-and-operations.md`](./docs/study/10-mfe-production-deployment-and-operations.md)
  - 5개 프론트엔드 앱 빌드 결과물에서 개발·CI 전용 산출물(`@mf-types*`, `mf-stats.json`, `*.map`)을 제거한 클린 정적 배포 패키지(`deploy-preview/`, `.gitignore` 등록) 조립 스크립트 작성 및 서브패스(`base`·`remotes`) 기반 단일 정적 서버(VS Code Live Server / 경량 Node 정적 서버 + `api-server:4000`) 통합 동작·404 0건 검증

---

### Phase 2. URL 경로(Routing) 전환 및 동적 Remote URL (Phase 1 검토 후 진행)
- [ ] **Step 2.1**: 상단 메뉴(`/`, `/products`, `/products/:id`, `/cart`) 라우팅 연동 및 하위 라우터 동기화
- [ ] **Step 2.2**: 빌드 설정 파일 하드코딩 없이 런타임 동적 URL 등록(`registerRemotes`) 실험

---

### Phase 3. MFE 전문 디버깅 & E2E 테스트 업그레이드
- [ ] **Step 3.1**: `Module Federation DevTools` 매니페스트(`mf-manifest.json`) 연동 확인
- [ ] **Step 3.2**: `Rsdoctor` (`@rsdoctor/rspack-plugin`) 번들 및 공유 의존성 진단 대시보드 연동 (`@rsdoctor/mcp-server` 검토 포함)
- [ ] **Step 3.3**: 분산 마이크로 앱 에러 출처 자동 추적기 (`Sentry` MFE `moduleMetadata` / 콜스택 파서) 구현
- [ ] **Step 3.4**: `Playwright` 멀티 서버 통합 E2E 테스트 구축 (`@playwright/mcp` 검토 포함)

---

### Phase 4. 이종 프레임워크(React Host + Vue Remote) 결합 실험 (선택 진행)
- [ ] **Step 4.1**: `mount(el)` 패턴 기반 Vue 3 원격 마이크로 앱 추가 및 Host 연동 검증
