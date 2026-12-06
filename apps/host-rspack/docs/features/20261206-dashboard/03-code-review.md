# 🔍 [코드 리뷰 및 품질·보안 검증서] `host-rspack` 공통 껍데기 호스트 대시보드 · 장애 격리 · `MfeInspector` 구축 (`03-code-review.md`)

> **✍️ 문서 목적 및 한국어 가독성 원칙 (필수 준수)**
> 1. **작성 시점**: 4단계 본 코드 및 TDD 구현(`Green`) 완료 직후, 5단계 PR 생성 승인 요청 전에 설계 일치도·보안·MFE 14대 이슈·풀스택 16대 이슈를 심층 검증한 기록입니다.
> 2. **승인자 중심의 읽기 쉬운 한국어 서술**: 승인자가 모든 소스 코드를 직접 열지 않고도 구현 범위, 검증 증거, 방어 설계를 명확히 파악할 수 있도록 정리했습니다.

---

## 1. 리뷰 핵심 입력 데이터 요약 (Review Context & Data Exchange) — `[공통 필수]`

### 1.1 설계 대비 실제 구현 일치도 (`Plan vs Actual Diff`)
| 파일 경로 | 설계서(`01-plan`) 계획 | 실제 구현 상태 | 일치 여부 및 변경 사유 |
| :--- | :--- | :---: | :--- |
| `apps/host-rspack/package.json` · `tsconfig.json` · `rsbuild.config.ts` · `vitest.config.ts` · `index.html` | `NEW` | `NEW` | `일치` (`Port 3001`, `shareStrategy: 'loaded-first'`, 3대 매니페스트, 6종 싱글톤, `html.template` 무-`<script>` 준수) |
| `apps/host-rspack/src/rsbuild-env.d.ts` · `main.ts` · `bootstrap.tsx` · `bootstrap-fallback.{ts,css,test.ts}` · `App.tsx` | `NEW` | `NEW` | `일치` (`@tanstack/react-query` 선행 로드 + `remote_shared` 3대 프리로드 + `<template>` 폴백 지연 로드, 임시 Shim `0줄`) |
| `apps/host-rspack/src/features/auth/{api,model}/*` | `NEW` | `NEW` | `일치` (`normalizeUserId` 활용, `AbortController` 언마운트 취소 및 `AbortSignal` 테스트 보강) |
| `apps/host-rspack/src/features/dashboard/{model,ui}/*` | `NEW` | `NEW` | `일치` (`hostType="rspack"`, `isThemeMode` 가드 무효 테마 방어, `RemoteErrorBoundary` `remote_shared/ui` 비의존 CSS Modules) |
| `apps/host-rspack/src/features/inspector/{model,ui}/*` | `NEW` | `NEW` | `일치` (4대 이벤트 스트림 · `sourceId` · 3대 리모트 메타 카드 · `sharedQueryClient` 캐시 스냅샷) |
| `apps/host-rspack/src/testing/**` · `src/__tests__/HostDashboard.integration.test.tsx` | `NEW` | `NEW` | `일치` (`Vitest v4` 무-패치 표준 `jsdom` + `MSW v2` + PR #20 정합 스텁, 8개 테스트 파일 / 27건) |
| `[루트] vitest.config.ts` · `package.json` · `pnpm-lock.yaml` | `MOD` | `MOD` | `일치` (`host-rspack` 프로젝트·`dev:host-rspack` 단축 명령·워크스페이스 링크 반영) |

### 1.2 핵심 데이터 흐름 및 입출력 요약 (`Data Flow & Contracts`)
- **입력 데이터**:
  - 백엔드 REST API: `GET /api/users`, `POST /api/auth/login` (`Zod` 스키마 `userListSchema`·`userEntitySchema` 검증)
  - 로컬 스토리지: `mfe:host-rspack:auth-session`, `mfe:host-rspack:preferences` (`createScopedStorage('host-rspack')` + `Zod` 오염 폴백)
  - 이벤트 버스: 표준 4대 이벤트(`CART_UPDATED`, `AUTH_CHANGED`, `THEME_CHANGED`, `SYNC_MODE_CHANGED`) + `meta.sourceId`
- **내부 핵심 처리 로직**:
  - `main.ts`에서 `@tanstack/react-query` → `remote_shared/{utils,theme,ui}` 순차 프리로드 후 `bootstrap.tsx` 마운트 (실패 시 `bootstrap-fallback.ts` + CSS만 지연 로드)
  - `App.tsx`에서 `createHostEventSourceId()`(`host-rspack:<uuid>`) 1회 지연 생성, `useHostAuth`로 인증·스토리지·`AUTH_CHANGED` 전파, `isSyncMode`·`isThemeMode`·`normalizeUserId` PR #20 공통 가드로 런타임 무효 입력 차단
  - `DashboardWorkspace.tsx`에서 `ProductList(:3002)`와 `CartWidget(:3003)`를 `React.lazy` + 독립 `<RemoteWidgetSlot>`(`<RemoteErrorBoundary>` + `<Suspense>`)으로 격리
- **출력 데이터**:
  - 두 도메인 리모트(`ProductList`, `CartWidget`)로 `hostType="rspack"`, `userId`, `syncMode`, `simulateDelay` Props 전파
  - `MfeInspector`에 실시간 4대 이벤트 스트림(`sourceId` 포함), 연결 3대 리모트 메타 카드, `sharedQueryClient.getQueryCache()` 6필드 불변 스냅샷 테이블 렌더링

### 1.3 TDD 테스트 실행 증거 (`Test Execution Evidence`)
- **단독 실행**: `./node_modules/.bin/vitest run --project host-rspack` → **`8개 파일 / 27건 통과` (`0`건 실패, `5.60s`)**
- **워크스페이스 전체 회귀**: `node scripts/run-tests-compact.mjs` → **`[Test Compact] PASS | 61 files, 233 tests, 0 failed (18.1s)`**
- **주요 검증 시나리오 요약**:
  - `[TC-01 ~ TC-04]` Rspack Host(`:3001`) 초기 마운트(`hostType="rspack"`, `userId: null`), 로그인/전환/게스트 복귀, `ThemeProvider` `remote-shared-theme:<uuid>` 이벤트, 1.5초 지연 토글, `Mode A ↔ Mode B` 전환 및 `sharedQueryClient` 캐시 스냅샷 통과
  - `[TC-05 ~ TC-07]` 4대 이벤트 스트림·언마운트 클린업, `CartWidget` 장애 격리 + `[다시 시도]` 복구, `package.json`/`rsbuild.config.ts`/`index.html`/`rsbuild-env.d.ts`/`host-dashboard.css` 정적 불변식 통과
  - `[EC-01 ~ EC-04]` 로그인 500/404 에러 처리, `AbortSignal` 취소, 오염 JSON 폴백, `Suspense` 스켈레톤, `<template>` 폴백 XSS 차단, `RemoteErrorBoundary` `remote_shared/ui` 미의존 및 `HostHeader` `isThemeMode` 무효 테마 방어 통과

### 1.4 정적 분석 및 하네스 게이트 통과 결과 (`Quality Gates`)
- **포맷팅 및 린트 (`Biome`)**: `통과` (`Checked 256 files in 74ms. No fixes applied.`)
- **프로덕션 빌드 (`rsbuild build`)**: `통과` (`Rsbuild v1.7.6`, `ready built in 0.56 s`, `bootstrap-fallback` 별도 async 청크 분리)
- **무-Shim 타입 검사 (`tsc --noEmit`)**: `통과` (3대 원격 `dist/@mf-types.zip` 실제 HTTP 자동 다운로드·추출 후 `0 에러`)
- **작업 스코프 격리 (`verify-scope.mjs`)**: `host-rspack` 및 루트 허용 파일(`vitest.config.ts`, `package.json`, `pnpm-lock.yaml`, `.agents/active-scope.json`) 외 타 서비스 수정 `0건`
- **DB 3종 SQL 해시 동기화 (`verify-sql-sync.mjs`)**: `N/A (해당 없음)`

---

## 2. [보안 점검] 애플리케이션 및 API 보안 체크리스트 (`Security`) — `[공통 필수]`

- [x] **[SEC-01] SQL 인젝션 방어 및 입력 스키마 검증**: 외부 API 응답(`userListSchema`, `userEntitySchema`), `localStorage` 복원(`hostStoredAuthSessionSchema`, `hostPreferencesSchema`), 이벤트 페이로드(`MFE_EVENT_SCHEMAS`) 및 사용자 입력(`isThemeMode`, `isSyncMode`, `normalizeUserId`)을 모두 런타임 스키마·가드로 검증함 (`통과`)
- [x] **[SEC-02] XSS(스크립트 삽입) 및 DOM 보안**: `innerHTML`, `dangerouslySetInnerHTML`, `eval` 사용 `0건`. `bootstrap-fallback.ts`는 `<template>` 복제 + `textContent`만 사용해 `<img onerror=...>` 주입 시에도 실행 차단됨을 단위 테스트(`bootstrap-fallback.test.ts`)로 입증함 (`통과`)
- [x] **[SEC-03] 인증·인가 검증 및 민감 정보 노출 차단**: 초기 비로그인(`userId: null`) 유지, 로그인 실패 시 기존 세션 비오염, `normalizeError`로 한글 사용자 메시지만 배너 노출 (`통과`)
- [x] **[SEC-04] 안전한 CORS 및 네트워크 경계**: `Port 3001` `strictPort: true`, `cors: { origin: '*' }`, `ky` 10초 타임아웃 및 `AbortController` 언마운트 취소 적용 (`통과`)

---

## 3. [MFE 실전 이슈 점검] MFE 14대 고유 이슈 방어 체크리스트 ([`Study 04`](../../../../docs/study/04-mfe-real-world-pitfalls-and-solutions.md) 기준)

- **적용 여부**: `적용`
- [x] **초기화·경로 (#01~#04)**: `main.ts` + `bootstrap.tsx` 2단 분리, `@tanstack/react-query` 선행 로드, `shareStrategy: 'loaded-first'`, `strictPort: true`, `cors`, `@mf-types` 3대 원격 무-Shim 자동 소비, `watchOptions.ignored`에 `@mf-types`/`.mf` 제외, `dev.disableDynamicRemoteTypeHints: true` 모두 적용
- [x] **DOM·스타일 격리 (#05~#06)**: `.host-*` 프리픽스 및 `RemoteErrorBoundary.module.css` 격리, 전역 태그 선택자 및 `#hex` 하드코딩 `0건`(`TC-07` 정적 검증)
- [x] **상태·라우팅·메모리·스토리지 (#07~#10)**: 단일 원격 `ThemeProvider` 사용, `useMfeEvent` 자동 해제(좀비 리스너 0개), `createScopedStorage('host-rspack')` 격리 네임스페이스 준수
- [x] **단독 테스트·장애 복구 (#11~#14)**: 로컬 스텁 기반 단독 `Vitest v4` 통과(`27건`), `RemoteErrorBoundary`의 `remote_shared/ui` 비의존 및 `[다시 시도]` 리마운트 복구 검증 완료

---

## 4. [서비스 구현 실전 이슈 점검] 풀스택 16대 이슈 방어 체크리스트 ([`Study 05`](../../../../docs/study/05-fullstack-service-real-world-issues.md) 기준)

### 4.1 프론트엔드 & 디자인 시스템 점검
- [x] **비동기 경합 및 폭포수 방지 (#01~#02)**: 로그인 요청 중 `Select` 비활성화(`isAuthPending`), `useHostAuth` 마운트 조회에 `AbortController` 클린업 적용, `main.ts`에서 `remote_shared` 3대 서브패스 `Promise.all` 병렬 프리로드
- [x] **렌더링 및 금액·시간 정확성 (#03~#04)**: 단조 증가 시퀀스 기반 고유 `key`(`${eventName}-${sequenceRef.current}`), `formatDate` 포맷터 일관 사용
- [x] **레이아웃·테마·접근성 (#13~#16)**: `Skeleton` 로딩 폴백, `var(--mfe-*)` 시맨틱 변수 전용, `role="alert"` · `aria-label` · `aria-pressed` 접근성 속성 적용

### 4.2 백엔드 API & SQLite DB 점검
- `N/A (프론트엔드 호스트 전용 스코프)`

### 4.3 공통 모듈 및 주석 컨벤션 점검 (`공통 필수`)
- [x] **모듈 구조 및 예외 안전성 (#09~#12)**: 불필요한 배럴 파일 없음, `normalizeError`로 모든 API 예외 정규화
- [x] **6대 주석 원칙**: 모든 신규 파일 최상단 헤더(`@file`, `@app`, `@exposed`, `@description`), 모든 인터페이스 내부 속성 `/** ... */` 한글 주석, 함수 JSDoc, 주요 상수·상태 주석, 분기문 의도(`Why`) 주석 100% 반영

---

## 5. 리뷰 발견 사항 및 PR 생성 전 조치 내역 (Findings & Actions) — `[공통 필수]`

### 5.1 리뷰 중 발견 및 즉시 수정 완료한 내역 (`Self-Corrected Issues`)
1. **초기 `typecheck` 시 신규 앱 `@mf-types` 미존재 확인** -> 3대 원격 앱(`3004`, `3002`, `3003`)의 최신 `dist/@mf-types.zip`을 서빙한 상태에서 `rsbuild build`를 실행해 실제 `@mf-types` 추출을 완료하고, 임시 Shim `0줄` 상태에서 `tsc --noEmit` 0 에러를 실증함 (해결 완료)
2. **PR #20 신규 공통 유틸리티 미활용 가능성 점검** -> `HostHeader`의 `as ThemeMode` 단언을 제거하고 `isThemeMode` 가드로 교체했으며, `App.tsx`의 `isSyncMode` 및 `useHostAuth`의 `normalizeUserId`를 도입하고 단위 테스트(`HostHeader.test.tsx`)까지 보강함 (해결 완료)

### 5.2 승인자(사용자) 중점 확인 요청 포인트 (`Questions / Highlights for Approver`)
1. **이종 번들러 호스트 대칭 설정 (`rsbuild.config.ts`)**: `host-vite`에서는 `remote_cart(:3003)`에만 `type: 'var'`를 별도 지정해야 했지만, `host-rspack`에서는 `@module-federation/rsbuild-plugin`이 `mf-manifest.json` 메타데이터를 자동 해석하므로 3대 리모트 모두 `'remote_name@http://localhost:<port>/mf-manifest.json'` 단일 형식으로 깔끔하게 결합됩니다.
2. **루트 연동 변경 2건**: `[루트] vitest.config.ts`에 `apps/host-rspack/vitest.config.ts`를 등록하고 `[루트] package.json`에 `"dev:host-rspack"` 단축 스크립트를 추가했습니다 (`scripts/dev-menu.mjs`에는 이미 6번 프리셋이 사전 등록되어 있어 변경 없음).

---

## 6. 최종 리뷰 판정 (Review Verdict)
- **판정 결과**: `✅ 승인 가능 (Ready for PR)`
- **다음 단계**: `pull-request.template.md` 기반 PR 초안 및 순수 텍스트 커밋 메시지를 보고하고, 사용자의 **PR 생성 승인**을 요청합니다.
