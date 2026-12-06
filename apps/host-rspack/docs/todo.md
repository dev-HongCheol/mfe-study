# 📋 [host-rspack] 작업 현황 및 TODO (`docs/todo.md`)

> **✍️ 문서 작성 및 한국어 가독성 원칙 (필수 준수)**
> 1. **승인자 중심의 읽기 쉬운 한국어 서술**: 모든 항목은 승인자가 한눈에 이해할 수 있도록 자연스러운 한국어로 작성합니다.
> 2. **문맥에 맞는 한글 표기 우선**: 한글 문장 안에서 한국어로 쓰는 것이 자연스러운 용어(예: 호스트, 리모트, 컴포넌트, 서비스, 라우팅, 이벤트 버스, 시드 데이터 등)는 억지로 영어를 섞지 않고 한글로 표기합니다.
> 3. **범용 영문 약어 및 코드 키워드 유지**: `PR`, `TDD`, `MFE`, `API`, `DB`, `SQL` 같은 약어나 `exposes`, `remotes`, `singleton`, `ErrorBoundary`, `Ark UI`, `TanStack Query` 등 고유 명칭·코드 키워드는 그대로 영어로 표기합니다.

---

## 📌 1. 서비스 메타데이터 및 역할
- **스코프 ID (`Scope ID`)**: `host-rspack`
- **대상 경로**: `apps/host-rspack` (루트 작업은 루트 [`todo.md`](../../../todo.md)에서 통합 관리)
- **기술 스택**: `Rsbuild (Rspack 1.7) + React 19 + TypeScript 5.7 + @module-federation/rsbuild-plugin + react-error-boundary + TanStack Query v5 + Zod + ky + Vitest 4 + MSW`
- **최종 업데이트**: `2026-12-06`
- **핵심 역할**: 3대 원격 앱(`remote-shared:3004` Vite ESM, `remote-products:3002` Vite ESM, `remote-cart:3003` Rsbuild/Rspack)을 이종·동종 번들러로 동시에 결합하는 **`Rsbuild(Rspack)` 공통 껍데기 호스트(`Port 3001`)**입니다. 글로벌 인증·테마·로딩 지연 제어, 리모트별 독립 장애 격리(`RemoteErrorBoundary` + `Suspense`), 그리고 실시간 `MfeInspector`(`Mode A` ↔ `Mode B` 비교 전환 · 4대 이벤트 스트림 · `sharedQueryClient` 캐시 스냅샷)를 제공합니다.
- **노출 모듈 (`exposes`) / API 엔드포인트**: `N/A` (최상위 호스트 소비자 전용)
- **소비 모듈 (`remotes`) / 외부 의존성**:
  - `remote_shared` (`http://localhost:3004/mf-manifest.json`, 이종 `Vite 7 ESM` — `./ui`, `./theme`, `./utils`)
  - `remote_products` (`http://localhost:3002/mf-manifest.json`, 이종 `Vite 7 ESM` — `./ProductList`)
  - `remote_cart` (`http://localhost:3003/mf-manifest.json`, 동종 `Rsbuild/Rspack Global` — `./CartWidget`)
  - `api-server` (`http://localhost:4000/api` — `GET /api/users`, `POST /api/auth/login`)

---

## 🚀 2. 현재 진행 중인 작업
> 현재 활성화된 브랜치에서 진행 중인 작업입니다. (동시에 1개의 작업만 진행 권장)

- [-] **[`20261206-dashboard`](./features/20261206-dashboard/01-plan-and-design.md)**: [Phase 1 - Step 1.5 (`host-rspack`)] `Rsbuild(Rspack)` 공통 껍데기 호스트(`Port 3001`) 통합 대시보드, 장애 격리(`RemoteErrorBoundary` + `Suspense`) 및 실시간 `MfeInspector` 구축
  - **작업 브랜치**: `host-rspack/feat/dashboard` (`Scope: host-rspack`)
  - **설계 문서**: [01-plan-and-design.md](./features/20261206-dashboard/01-plan-and-design.md)
  - **TDD 명세**: [02-tdd-spec.md](./features/20261206-dashboard/02-tdd-spec.md)
  - **진행 상태**: `5단계-A 완료 (코드 리뷰 완료 · PR 생성 승인 대기 중)`

---

## 📝 3. 예정된 작업 목록 (백로그)
> 앞으로 이 서비스 스코프에서 진행할 작업 목록입니다. 작업 시작 시 `features/YYYYMMDD-<작업명>/` 폴더를 생성하고 위 섹션으로 이동합니다.

- [ ] **[Phase 2 연동] 상단 URL 라우팅(`/`, `/products`, `/cart`) 및 런타임 동적 Remote 등록(`registerRemotes`) 확장**: Phase 2에서 정적 `remotes` 선언 외 런타임 동적 URL 등록 실험
- [ ] **[Phase 3 연동] `Rsdoctor` (`@rsdoctor/rspack-plugin`) 번들·공유 의존성 진단 대시보드 연동**: `Rsbuild(Rspack)` 호스트 빌드 산출물 및 싱글톤 공유 구조 시각화 분석

---

## ✅ 4. 완료된 작업 이력
> 사용자가 PR 머지를 승인한 직후, 실제 머지 실행 전에 완료 체크(`[x]`) 및 완료일을 기록합니다.

- *아직 완료된 작업 이력이 없습니다.*
