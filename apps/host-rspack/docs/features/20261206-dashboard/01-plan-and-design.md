# 📐 [기획 및 설계] `host-rspack` 공통 껍데기 호스트 대시보드 · 장애 격리 · `MfeInspector` 구축 (`01-plan-and-design.md`)

> **✍️ 문서 작성 및 한국어 가독성 원칙 (필수 준수)**
> 1. **승인자 중심의 읽기 쉬운 한국어 서술**: 기획 배경, 설계 의도, 아키텍처 흐름은 승인자가 읽기 편하도록 명확하고 자연스러운 한국어 문장으로 작성합니다.
> 2. **문맥에 맞는 한글 표기 우선**: 한글 문장 안에서 한국어로 쓰는 것이 자연스러운 용어(예: 호스트, 리모트, 컴포넌트, 서비스, 라우팅, 이벤트 버스, 상태 공유, 시드 데이터 등)는 억지로 영어를 섞지 않고 한글로 표기합니다.
> 3. **범용 영문 약어 및 코드 키워드 유지**: `PR`, `TDD`, `MFE`, `API`, `DB`, `SQL` 같은 약어나 `exposes`, `remotes`, `singleton`, `ErrorBoundary`, `Suspense`, `Ark UI`, `TanStack Query` 등 고유 명칭·코드 식별자는 그대로 영어로 표기합니다.

---

## 1. 작업 메타데이터 — `[공통 필수]`
| 항목 | 내용 |
| :--- | :--- |
| **작업 폴더명** | `20261206-dashboard` |
| **서비스 스코프 (`Scope ID`)** | `host-rspack` (`apps/host-rspack`) |
| **작업 브랜치** | `host-rspack/feat/dashboard` (패턴 A) |
| **기술 스택 / 번들러** | `Rsbuild (Rspack 1.7) + React 19 + TypeScript 5.7 + @module-federation/rsbuild-plugin + react-error-boundary + TanStack Query v5 + Zod + ky + Vitest 4 + MSW` |
| **작성일** | `2026-12-06` |
| **작업 규모 평가** | `적정 (단일 PR)` — `host-rspack` 초기 부트스트랩, 3대 원격 통합 대시보드, 장애 격리 및 `MfeInspector` 구축 (Phase 1 6대 서버 마지막 서비스 완성) |

---

## 2. 기획 의도 및 핵심 학습 포인트 — `[공통 필수]`
### 2.1 기획 배경 및 목적
- Phase 1의 6개 서비스 중 이미 구축된 5개 서비스(`api-server:4000`, `remote-shared:3004`, `remote-products:3002`, `remote-cart:3003`, `host-vite:3000`)에 이어, **이종 번들러 호스트 대칭 검증의 마지막 퍼즐인 `Rsbuild(Rspack)` 공통 껍데기 호스트(`Port 3001`)**를 구축합니다.
- `host-vite(3000)`와 동일한 App Shell 화면 구조·장애 격리·실시간 학습 모니터(`MfeInspector`)를 제공하되, **`hostType="rspack"`** 식별자와 `mfe:host-rspack:*` 네임스페이스로 완전히 격리 운영하여 동일 리모트들이 Vite 호스트와 Rspack 호스트 양쪽에서 코드 변경 없이 재사용되는 MFE 핵심 가치를 실증합니다.
- PR #20에서 `remote_shared/utils`에 정본 노출된 **`isThemeMode`**, **`isSyncMode`**, **`normalizeUserId`** 유틸리티를 바로 소비해 타입 단언(`as ThemeMode` 등) 없는 안전한 런타임 경계를 구현합니다.

### 2.2 MFE / 아키텍처 핵심 학습 포인트
- **이종(`Rspack` ↔ `Vite ESM` 2종) + 동종(`Rspack` ↔ `Rspack` 1종) 3대 리모트 동시 소비**: `host-vite`의 정반대 조합(`Vite` 2종을 이종 소비 + `Rspack` 1종을 동종 소비)을 `@module-federation/rsbuild-plugin` 매니페스트(`mf-manifest.json`) 기반으로 무-Shim 결합하고, React 서브패스 3종(`react/jsx-runtime`, `react/jsx-dev-runtime`, `react-dom/client`)을 포함한 6종 싱글톤을 공유합니다.
- **`shareStrategy: 'loaded-first'` + 2단 진입점 장애 격리**: `src/main.ts`에서는 `@tanstack/react-query`와 `remote_shared/{utils,theme,ui}`만 선행 프리로드하여 `QueryClient` 초기화 레이스를 차단하고, 도메인 리모트(`ProductList`, `CartWidget`)는 컴포넌트 레벨 `React.lazy` + 개별 `<RemoteWidgetSlot>`(`<RemoteErrorBoundary>` + `<Suspense>`) 안에 격리하여 한쪽 리모트 중단 시에도 나머지 대시보드와 호스트가 100% 정상 동작하도록 보장합니다.
- **표준 `Vitest v4` 무-패치 테스트 인프라**: `setup.ts`에 `Vitest v3`용 `AbortSignal` 몽키패치 없이 표준 `jsdom` + `MSW v2` + PR #20 최신 계약 정합 로컬 스텁으로 단위·통합 회귀 테스트를 구축합니다.

### 2.3 루트 공통 설계 정본(SSOT) 및 공통 호스트 아키텍처 가이드 참조 — `[타 서비스 연계 작업 시 필수]`
- **참조 정본 문서**:
  - [Phase 1 서비스 간 공통 연동 계약 정본 (`01-plan-and-design.md`)](../../../../docs/features/20261027-phase1-service-contracts/01-plan-and-design.md)
  - [MFE Study 서비스 레지스트리 정본 (`docs/service-registry.md`)](../../../../docs/service-registry.md)
  - [Study 14. MFE 공통 껍데기 호스트(App Shell) · 장애 격리 · `MfeInspector` 아키텍처 가이드 (`docs/study/14-mfe-host-shell-and-inspector-architecture.md`)](../../../../docs/study/14-mfe-host-shell-and-inspector-architecture.md)
- **참조 항목(섹션 제목)**:
  - 루트 계약 정본 `§ 5.1.1 표준 API 응답 엔벨로프 계약 (ApiResponse<T> & ApiErrorPayload)`
  - 루트 계약 정본 `§ 5.1.2 데이터베이스 4대 테이블 및 도메인 엔티티 계약` (`UserEntity`, `HostOriginType`)
  - 루트 계약 정본 `§ 5.1.3 REST API 7대 엔드포인트 요청·응답 상세 명세` (`GET /api/users`, `POST /api/auth/login`)
  - 루트 계약 정본 `§ 5.2 마이크로 앱 간 이벤트 버스(mfeEventBus) 및 Zod 페이로드 계약` *(표준 4대 이벤트 및 `sourceId` 정본은 `docs/service-registry.md § 4.2` 기준)*
  - 루트 계약 정본 `§ 5.3 원격 공통 모듈(remote-shared, Port 3004) 노출(exposes) 시그니처 계약`
  - 루트 계약 정본 `§ 5.4 도메인 리모트(ProductList, CartWidget) 노출 Props 및 상태 동기화(Mode A vs Mode B) 비교 계약`
  - 루트 계약 정본 `§ 5.5 Module Federation 2.0 공통 공유 의존성(shared singleton) 및 포트·CORS 계약`
  - 서비스 레지스트리 `§ 4.2 ~ § 4.3` (`remote_shared` 3대 서브패스, PR #20 `ThemeProvider` `sourceId` 및 유효성/에러 리포트 유틸리티 5종, 6대 소비 규칙)
  - 서비스 레지스트리 `§ 5.2 ~ § 5.3` (`remote_products/ProductList` 소비 규칙)
  - 서비스 레지스트리 `§ 6.2 ~ § 6.3` (`remote_cart/CartWidget` 소비 규칙 및 React 서브패스 3종 공유)
  - **Study 14 공통 호스트 정본**: `§ 1 역할 경계`, `§ 2 두 호스트 공통 화면 아키텍처`, `§ 3 호스트 공통 5대 데이터 모델과 사용처·데이터 흐름 매핑 (§ 3.1 ~ § 3.2)`, `§ 4 리모트 장애 격리와 2단 진입점 원칙`, `§ 5 Vite 호스트 vs Rspack 호스트 번들러별 설정 비교`

---

## 3. 최신 기술 스펙 확인 요약 — `[공통 필수]`
- **조회 대상 라이브러리**: `@module-federation/rsbuild-plugin` (`^2.9.3`), `@rsbuild/core` (`^1.5.14`), `@tanstack/react-query` (`v5`), `react-error-boundary` (`^6.1.6`)
- **핵심 스펙 및 주의사항**:
  - **`@module-federation/rsbuild-plugin` `shareStrategy: 'loaded-first'` 및 매니페스트 소비**: 기본값 `'version-first'`는 초기화 시 모든 리모트 엔트리를 선행 조회하므로 한 리모트라도 오프라인이면 호스트 부팅에 영향을 줄 수 있습니다. 호스트 설정에 `shareStrategy: 'loaded-first'`를 명시하고 `remotes`를 `'remote_name@http://localhost:<port>/mf-manifest.json'` 형태로 등록하면, `Vite ESM`(`3004`, `3002`)과 `Rspack Global`(`3003`) 포맷을 MF 2.0 런타임이 매니페스트 메타데이터로 자동 해석하고 지연 로딩 시점에만 해당 리모트에 접속합니다.
  - **`Rsbuild` 커스텀 HTML 템플릿 (`html.template`)**: `Rsbuild`는 `html.template: './index.html'` 지정 시 번들 엔트리(`<script>`)를 자동 주입하므로, `index.html`에 수동 `<script type="module" src="/src/main.ts">`를 작성하지 않고 `<div id="root"></div>`와 오프라인 폴백용 `<template id="host-bootstrap-fallback-template">`만 선언합니다.
  - **워처 무한 루프 및 동적 타입 힌트 차단**: `tools.rspack.watchOptions.ignored`에 `['**/node_modules/**', '**/@mf-types/**', '**/.mf/**']`를 명시하고, `dev.disableDynamicRemoteTypeHints: true` 및 `dts: { consumeTypes: { typesOnBuild: true, abortOnError: false } }`를 설정합니다(호스트 전용 앱이므로 `generateTypes` 미사용).

---

## 4. 생성 및 수정 대상 파일 목록 — `[공통 필수]`
> 모든 React 컴포넌트는 `1 컴포넌트 = 1 파일`(`PascalCase.tsx`) 원칙을 준수하고, 비컴포넌트 진입점·API·훅·모델은 `kebab-case.ts`로 분리합니다.

| 구분 (`NEW` / `MOD` / `DEL`) | 파일 경로 (서비스 루트 기준 — 루트 파일은 `[루트]` 표기) | 역할 및 변경 요약 |
| :---: | :--- | :--- |
| `NEW` | `package.json` | `@mfe-study/host-rspack` 패키지 정의 (`@ark-ui/react`·`clsx` 미설치, `catalog:` 공유 버전 및 Rsbuild/MF 플러그인 준수) |
| `NEW` | `tsconfig.json` | `@mf-types/*` 자동 소비 경로 매핑 및 `strict` TypeScript 설정 |
| `NEW` | `rsbuild.config.ts` | `Port 3001` 고정, `remotes` 3종(`mf-manifest.json`), `shareStrategy: 'loaded-first'`, 6종 싱글톤, `watchOptions.ignored`, `dts.consumeTypes` 설정 |
| `NEW` | `vitest.config.ts` | `Vitest v4` `jsdom` + 로컬 3대 리모트(`remote_shared/*`, `remote_products/*`, `remote_cart/*`) 스텁 alias 매핑 |
| `NEW` | `index.html` | Rsbuild 커스텀 HTML 템플릿 (`Port 3001 | Rspack Host`, `<div id="root">` + 부트스트랩 오프라인 폴백 `<template>`, 수동 `<script>` 없음) |
| `NEW` | `src/rsbuild-env.d.ts` | `@rsbuild/core/types` 참조 전용 (임시 `@ark-ui/react` Shim `0줄`) |
| `NEW` | `src/main.ts` | `@tanstack/react-query` + `remote_shared` 3대 서브패스 선행 프리로드 및 실패 시 `bootstrap-fallback` 지연 로드 진입점 |
| `NEW` | `src/bootstrap-fallback.ts` | `remote_shared` 오프라인 시 `<template>` 복제·`textContent` 안전 바인딩으로 폴백 UI를 렌더링하는 분리 모듈 |
| `NEW` | `src/bootstrap-fallback.css` | 부트스트랩 폴백 전용 `.host-bootstrap-fallback*` 클래스 스타일 시트 (실패 시에만 지연 로드) |
| `NEW` | `src/bootstrap-fallback.test.ts` | `<template>` 복제·XSS 차단·새로고침 콜백·템플릿 누락 방어 단위 테스트 |
| `NEW` | `src/bootstrap.tsx` | `React.StrictMode` + `ThemeProvider` + `App` 마운트 진입점 |
| `NEW` | `src/App.tsx` | 호스트 상태(인증·동기화 모드·지연 시뮬레이션·테마 연동) 오케스트레이션 및 `HostHeader`·`DashboardWorkspace`·`MfeInspector` 조합 |
| `NEW` | `src/features/auth/api/auth-api.ts` | `GET /api/users`, `POST /api/auth/login` `ky` + `Zod` 검증 API 클라이언트 |
| `NEW` | `src/features/auth/api/auth-api.test.ts` | 인증 API 조회·로그인·에러 처리·`AbortSignal` 취소 단위 테스트 |
| `NEW` | `src/features/auth/model/auth-schema.ts` | `UserEntity` 및 저장 세션(`HostStoredAuthSession`) `Zod` 스키마·인터페이스 |
| `NEW` | `src/features/auth/model/use-host-auth.ts` | 시드 사용자 조회, `createScopedStorage('host-rspack')` 세션 복원·보존, `normalizeUserId` 활용 비로그인 전환 및 `AUTH_CHANGED` 이벤트 발행 훅 |
| `NEW` | `src/features/dashboard/model/host-preferences.ts` | 호스트 스코프 스토리지(`mfe:host-rspack:preferences`) 저장·복원 및 `host-rspack` 발신자 `sourceId` 생성 유틸 |
| `NEW` | `src/features/dashboard/model/host-preferences.test.ts` | 호스트 환경설정 스토리지 `Zod` 파싱·오염 폴백 단위 테스트 |
| `NEW` | `src/features/dashboard/model/host-remotes.ts` | `RemoteModuleDescriptor[]` 3대 리모트(`3004`, `3002`, `3003`) 메타 상수 (Rspack 호스트 관점 이종/동종 번들러 표기) |
| `NEW` | `src/features/dashboard/ui/RemoteErrorBoundary.tsx` | `react-error-boundary` 기반 원격 리모트 장애 포착 전용 함수형 `ErrorBoundary` (`remote_shared/ui` 비의존 + `[다시 시도]` 복구) |
| `NEW` | `src/features/dashboard/ui/RemoteErrorBoundary.module.css` | `RemoteErrorBoundary` 폴백 UI 전용 CSS Modules 스타일 시트 (시맨틱 CSS 변수 + 안전 폴백값) |
| `NEW` | `src/features/dashboard/ui/RemoteErrorBoundary.test.tsx` | 장애 포착·폴백 UI·`[다시 시도]` 정상 복구·`remote_shared/ui` 미의존 단위 테스트 |
| `NEW` | `src/features/dashboard/ui/RemoteWidgetSlot.tsx` | 개별 리모트용 `RemoteErrorBoundary` + `Suspense` + `Skeleton` + 리마운트 키 관리 슬롯 컴포넌트 |
| `NEW` | `src/features/dashboard/ui/HostHeader.tsx` | 호스트 식별 배지(`Rspack Host · Port 3001`), 사용자 로그인/전환, `isThemeMode` 기반 실시간 4종 테마 전환, 1.5초 지연 토글 글로벌 헤더 |
| `NEW` | `src/features/dashboard/ui/HostHeader.test.tsx` | 헤더 사용자 전환·테마 전환(`isThemeMode` 무효 값 방어 포함)·지연 토글 단위 테스트 |
| `NEW` | `src/features/dashboard/ui/DashboardWorkspace.tsx` | `Splitter` 기반 좌측 `ProductList(:3002)` ↔ 우측 `CartWidget(:3003)` 통합 배치 (`hostType="rspack"` 전달) 및 개별 슬롯 격리 |
| `NEW` | `src/features/dashboard/ui/host-dashboard.css` | `.host-*` 프리픽스 전용 스타일 (전역 태그 선택자·`#hex` 하드코딩 0건) |
| `NEW` | `src/features/inspector/model/use-mfe-event-log.ts` | 4대 표준 이벤트 실시간 구독·로그 누적·비우기 훅 |
| `NEW` | `src/features/inspector/model/use-mfe-event-log.test.ts` | 4대 이벤트 수신·`sourceId` 메타 기록·최대 개수 유지·언마운트 클린업 단위 테스트 |
| `NEW` | `src/features/inspector/model/use-shared-query-cache.ts` | `sharedQueryClient.getQueryCache().subscribe` 기반 실시간 캐시 엔트리 스냅샷 훅 |
| `NEW` | `src/features/inspector/ui/EventLogTab.tsx` | `MfeInspector` 이벤트 스트림 탭 컴포넌트 |
| `NEW` | `src/features/inspector/ui/RuntimeStatusTab.tsx` | `MfeInspector` 연결 리모트(`host-remotes.ts`)·싱글톤·`sharedQueryClient` 캐시 관찰 탭 컴포넌트 |
| `NEW` | `src/features/inspector/ui/MfeInspector.tsx` | `Collapsible` + `Tabs` 기반 실시간 학습 모니터 (`Mode A` ↔ `Mode B` 전환 스위치 + 이벤트 로그 + 캐시/리모트 상태) |
| `NEW` | `src/features/inspector/ui/MfeInspector.test.tsx` | 모드 전환·이벤트 스트림·캐시 스냅샷 표시 단위 테스트 |
| `NEW` | `src/testing/setup.ts` | `Vitest v4` 무-패치 글로벌 셋업 (`@testing-library/jest-dom`, MSW, 스토리지·캐시 초기화) |
| `NEW` | `src/testing/msw/handlers.ts` | `GET /api/users`, `POST /api/auth/login` MSW 핸들러 및 시드 픽스처 |
| `NEW` | `src/testing/msw/server.ts` | MSW Node 서버 인스턴스 |
| `NEW` | `src/testing/stubs/remote-shared-ui.tsx` | `remote_shared/ui` 로컬 테스트 스텁 |
| `NEW` | `src/testing/stubs/remote-shared-theme.tsx` | `remote_shared/theme` 로컬 테스트 스텁 (`ThemeProvider` `sourceId` 발행·자기 에코 차단 정합) |
| `NEW` | `src/testing/stubs/remote-shared-utils.ts` | `remote_shared/utils` 최신 계약(PR #20 유효성/에러 리포트 5종 포함) 로컬 테스트 스텁 |
| `NEW` | `src/testing/stubs/remote-products.tsx` | `remote_products/ProductList` 로컬 테스트 스텁 (전달된 `Props` 검증 및 장애 시뮬레이션 지원) |
| `NEW` | `src/testing/stubs/remote-cart.tsx` | `remote_cart/CartWidget` 로컬 테스트 스텁 (전달된 `Props` 검증 및 장애 시뮬레이션 지원) |
| `NEW` | `src/__tests__/HostDashboard.integration.test.tsx` | 호스트 전체 통합 테스트 (지연 로딩·장애 격리·복구·인증 전환·`Mode A↔B`·`MfeInspector`·`rsbuild.config.ts`/무-Shim 정적 회귀 검증) |
| `MOD` | `[루트] vitest.config.ts` | `'apps/host-rspack/vitest.config.ts'` 워크스페이스 프로젝트 등록 |
| `MOD` | `[루트] package.json` | `"dev:host-rspack"` 단축 실행 스크립트 추가 |

---

## 5. 상세 인터페이스 및 데이터 설계 (`TypeScript` & `Zod` 스키마) — `[공통 필수]`
> - `UserEntity`, `SyncMode`, `ThemeMode`, 4대 이벤트 페이로드 계약 및 `normalizeUserId`/`isThemeMode`/`isSyncMode` 유틸리티는 루트 정본(`§ 5.1 ~ § 5.4`)과 `remote_shared/utils`(PR #20 반영 정본)를 그대로 사용합니다.
> - 공통 5대 내부 모델(`HostStoredAuthSession`, `HostPreferences`, `MfeEventLogEntry`, `SharedQueryCacheEntrySnapshot`, `RemoteModuleDescriptor`)의 화면 매핑 및 데이터 흐름 정본은 **[Study 14 § 2 ~ § 3](../../../../docs/study/14-mfe-host-shell-and-inspector-architecture.md)**을 따르며, 호스트 식별 스코프만 `host-rspack`으로 격리합니다.

```ts
/**
 * @description 호스트 localStorage(createScopedStorage('host-rspack'))에 저장되는 사용자 인증 세션 인터페이스
 */
export interface HostStoredAuthSession {
  /** 로그인된 사용자 고유 식별자 (예: 'user-1') */
  userId: string;

  /** 화면 표시용 사용자 이름 (예: '홍길동 (VIP)') */
  username: string;

  /** 사용자 권한 등급 ('admin' | 'member') */
  role: 'admin' | 'member';

  /** 백엔드 POST /api/auth/login에서 발급된 테스트 토큰 */
  token: string;
}

/**
 * @description 호스트 localStorage(mfe:host-rspack:preferences)에 저장되는 학습 환경설정 인터페이스
 */
export interface HostPreferences {
  /** 현재 선택된 상태 동기화 학습 모드 ('mode-a-event' | 'mode-b-query') */
  syncMode: 'mode-a-event' | 'mode-b-query';

  /** 1.5초 네트워크 로딩 지연 시뮬레이션 활성화 여부 */
  simulateDelay: boolean;
}

/**
 * @description MfeInspector 실시간 이벤트 스트림에 기록되는 단일 이벤트 로그 엔트리 인터페이스
 */
export interface MfeEventLogEntry {
  /** 리스트 렌더링용 고유 식별자 */
  id: string;

  /** 수신된 표준 MFE 이벤트 이름 (예: 'mfe:cart-updated') */
  eventName: string;

  /** 이벤트 발신자 식별자 (sourceId 미포함 레거시 이벤트는 'anonymous') */
  sourceId: string;

  /** 이벤트가 발생한 ISO-8601 시각 문자열 */
  timestamp: string;

  /** 승인자·학습자가 즉시 읽을 수 있는 한글 요약 문자열 */
  summary: string;

  /** 상세 디버깅용 직렬화 페이로드 문자열 */
  rawPayloadJson: string;
}

/**
 * @description MfeInspector 런타임 탭에서 관찰하는 sharedQueryClient 캐시 항목 스냅샷 인터페이스
 */
export interface SharedQueryCacheEntrySnapshot {
  /** 직렬화된 쿼리 키 문자열 (예: '["cart","user-1",...]') */
  queryKeyLabel: string;

  /** 현재 쿼리 상태 ('pending' | 'error' | 'success') */
  status: 'pending' | 'error' | 'success';

  /** 현재 네트워크 페치 상태 ('fetching' | 'paused' | 'idle') */
  fetchStatus: 'fetching' | 'paused' | 'idle';

  /** 해당 쿼리를 구독 중인 활성 옵저버 수 */
  observerCount: number;

  /** 마지막 성공 데이터 갱신 타임스탬프 (ms, 미갱신 시 0) */
  dataUpdatedAt: number;

  /** 캐시가 무효화(invalidated) 상태인지 여부 */
  isInvalidated: boolean;
}

/**
 * @description 호스트가 소비하는 원격 모듈의 메타 정보 인터페이스
 */
export interface RemoteModuleDescriptor {
  /** 원격 모듈 식별 이름 (예: 'remote_products') */
  remoteName: string;

  /** 화면 표시용 한글 서비스명 */
  label: string;

  /** 원격 개발 서버 포트 번호 */
  port: number;

  /** 공급자 번들러 종류 ('Vite 7 (ESM · 이종)' | 'Rsbuild / Rspack (Global · 동종)') */
  bundlerLabel: string;

  /** 원격 매니페스트 정본 URL */
  manifestUrl: string;

  /** 소비 중인 노출 경로 목록 */
  consumedPaths: readonly string[];
}
```

---

## 6. [조건부 A] 프론트엔드 및 MFE 연동 설계 (`host-rspack` 전용)

- **적용 여부**: `적용`
- **Module Federation 설정 (`exposes` / `remotes` / `shared`)**:
  - **노출 모듈 (`exposes`)**: 없음 (호스트 전용 앱)
  - **소비 모듈 (`remotes`)**:
    - `remote_shared`: `'remote_shared@http://localhost:3004/mf-manifest.json'` *(이종 `Vite 7 ESM`)*
    - `remote_products`: `'remote_products@http://localhost:3002/mf-manifest.json'` *(이종 `Vite 7 ESM`)*
    - `remote_cart`: `'remote_cart@http://localhost:3003/mf-manifest.json'` *(동종 `Rsbuild/Rspack Global`)*
  - **공유 전략 및 의존성 (`shareStrategy` & `shared` 6종 싱글톤)**:
    - `shareStrategy: 'loaded-first'` 명시로 오프라인 도메인 리모트 부팅 전파 차단
    - `react`, `react/jsx-runtime`, `react/jsx-dev-runtime`, `react-dom`, `react-dom/client` (`^19.1.0`), `@tanstack/react-query` (`^5.74.4`) 6종 모두 `singleton: true` 통일
  - **원격 타입 동기화 (`dts`) 및 워처 방어**:
    - `dts: { consumeTypes: { typesOnBuild: true, abortOnError: false } }` + `dev: { disableDynamicRemoteTypeHints: true }` 적용 (수동 `remotes.d.ts` 및 `@ark-ui/react` 임시 Shim `0줄`)
    - `tools.rspack.watchOptions.ignored: ['**/node_modules/**', '**/@mf-types/**', '**/.mf/**']`로 `@mf-types` 자동 갱신 시 무한 재컴파일 차단
- **2단 진입점 및 장애 격리 마운트 처리**:
  - `src/main.ts`에서 `@tanstack/react-query` 선행 로드 → `remote_shared/{utils,theme,ui}` `Promise.all` 선행 프리로드 → `import('./bootstrap')` 순으로 기동합니다. `remote_shared(3004)` 오프라인 시에만 `bootstrap-fallback.ts` + `bootstrap-fallback.css`를 지연 로드해 `index.html`의 `<template>`을 복제·`textContent` 바인딩으로 안전하게 렌더링합니다.
  - 도메인 리모트(`ProductList`, `CartWidget`)는 `DashboardWorkspace.tsx`에서 `React.lazy`로 지연 로딩하며, 각각 `<RemoteWidgetSlot>`(`<RemoteErrorBoundary>` + `<Suspense fallback={<Skeleton />}>`)으로 격리하고 `hostType="rspack"`을 전달합니다.
- **마이크로 앱 간 통신 및 상태 공유 (`CustomEvent` / `sharedQueryClient`)**:
  - 호스트 발신자 식별자 `createMfeEventSourceId('host-rspack')`를 생성해 `AUTH_CHANGED`, `SYNC_MODE_CHANGED` 이벤트 발행 시 `{ sourceId }`로 첨부합니다(`THEME_CHANGED`는 `ThemeProvider`가 PR #20에서 자체 `remote-shared-theme:<uuid>` `sourceId`를 첨부하여 발행).
  - `useHostAuth`는 `createScopedStorage('host-rspack')`와 `normalizeUserId`를 조합해 비로그인(`null`)과 사용자 전환(`user-1` / `user-2`)을 제어하고, `HostHeader`는 `isThemeMode` 가드로 무효 테마 값을 방어합니다.
  - `MfeInspector`는 `useMfeEvent`로 4대 이벤트를 구독하고, `sharedQueryClient.getQueryCache().subscribe`로 `Mode B` 캐시 변화를 실시간 표시합니다.
- **공통 UI 컴포넌트 (`Ark UI`) 및 스타일 격리 (CSS 변수 / 프리픽스)**:
  - `package.json`에 `@ark-ui/react`, `clsx`를 직접 설치하지 않고 `remote_shared/ui`에서만 소비합니다.
  - `RemoteErrorBoundary.tsx`는 `remote_shared/ui`에 의존하지 않고 `react-error-boundary` + `RemoteErrorBoundary.module.css`만으로 독립 구현합니다.
  - `host-dashboard.css`의 모든 클래스는 `.host-*` 프리픽스만 사용하며 전역 태그 선택자 및 `#hex` 하드코딩을 `0건`으로 유지합니다.

---

## 7. [조건부 B] 백엔드 API 및 DB 3종 SQL 설계 (`api` 전용)

- **적용 여부**: `N/A (해당 없음)`
