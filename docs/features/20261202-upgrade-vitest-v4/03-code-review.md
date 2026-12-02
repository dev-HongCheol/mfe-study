# 🔍 [코드 리뷰 및 품질·보안 검증서] 워크스페이스 Vitest v4 업그레이드 및 Node 24 jsdom 호환성 근본 해결 (`03-code-review.md`)

> **✍️ 문서 목적 및 한국어 가독성 원칙 (필수 준수)**
> 1. **작성 시점**: 4단계 본 코드 및 TDD 구현(`Green`)이 끝난 직후, **5단계 PR 초안을 생성하기 전에** 구현된 코드가 설계·보안·MFE 14대 이슈·서비스 16대 이슈 기준을 모두 통과했는지 검증하고 승인자(사용자)에게 투명한 리뷰 데이터를 제공하기 위해 작성합니다.
> 2. **승인자 중심의 읽기 쉬운 한국어 서술**: 승인자가 전체 소스 코드를 일일이 다 열지 않고도 이 문서 하나만으로 **"무엇이 어떻게 구현되었고, 어떤 잠재 이슈가 방어되었는지"** 명쾌하게 판단할 수 있도록 자연스러운 한국어(호스트, 리모트, 컴포넌트, 모킹 등)와 범용 영문 키워드(`PR`, `TDD`, `API`, `SQL`, `XSS`, `CORS` 등)로 작성합니다.

---

## 1. 리뷰 핵심 입력 데이터 요약 (Review Context & Data Exchange) — `[공통 필수]`

### 1.1 설계 대비 실제 구현 일치도 (`Plan vs Actual Diff`)
| 파일 경로 | 설계서(`01-plan`) 계획 | 실제 구현 상태 (`git status`) | 변경 라인 수 (`+ / -`) | 일치 여부 및 변경 사유 |
| :--- | :--- | :---: | :---: | :--- |
| `pnpm-workspace.yaml` | `catalog.vitest` `^3.0.5` → `^4.0.0` | `MOD` | `+1 / -1` | `일치` (`vitest@4.1.12` 설치 확인) |
| `pnpm-lock.yaml` | `pnpm install` 잠금 파일 갱신 | `MOD` | `+107 / -183` | `일치` (`vitest` v3 → v4.1.12 전환) |
| `package.json` | `engines.node` `>=22.5.0` → `>=22.12.0` | `MOD` | `+1 / -1` | `일치` |
| `README.md` | 사전 요구 `Node.js` 버전 표기 업데이트 | `MOD` | `+1 / -1` | `일치` |
| `docs/study/06-workspace-and-harness-setup-guide.md` | `Node.js` 및 `vitest` 버전 표기 업데이트 | `MOD` | `+3 / -3` | `일치` |
| `scripts/__tests__/vitest-v4-config.test.ts` | 카탈로그·Node·문서 버전 정합성 회귀 테스트 | `NEW` | `+55 / -0` | `일치` |
| `docs/features/20261202-upgrade-vitest-v4/*` | 1·2·5단계 피처 문서 3종 | `NEW` | 신규 3종 | `일치` |

### 1.2 핵심 데이터 흐름 및 입출력 요약 (`Data Flow & Contracts`)
- **입력 데이터**: 중앙 카탈로그(`pnpm-workspace.yaml`)의 `vitest: ^4.0.0`, 루트 `package.json`의 `engines.node: >=22.12.0`, 루트 `vitest.config.ts`의 6개 프로젝트 정의
- **내부 핵심 처리 로직**: `pnpm install`을 통해 루트와 5개 마이크로 앱(`api-server`, `remote-shared`, `remote-products`, `remote-cart`, `host-vite`)의 테스트 러너가 `vitest@4.1.12`로 일괄 통일됨. `Vitest v4`의 공식 `jsdom` `AbortSignal` 수정(`vitest#8374`/`#8390`)이 적용되어 Node 24(`undici 7.14.0`) 환경에서도 `jsdom` + `ky` + `MSW` 조합이 몽키패치 없이 동작함.
- **출력 데이터**: 6개 워크스페이스 프로젝트 전체 `52`개 테스트 파일 / `182`건 통과 (`host-vite` 8개 파일 25건 무패치 통과 포함).

### 1.3 TDD 테스트 실행 증거 (`Test Execution Evidence`)
- **실행 명령어**: `./node_modules/.bin/vitest run` (전체 6개 프로젝트, `Vitest v4.1.12`, Mac `Node v24.7.0` / `undici 7.14.0`)
- **통과 현황**: 총 `52`개 파일 / `182`건 중 `182`건 통과 (`0`건 실패, 소요 시간: `14.66s`)
  - `host-vite` 단독 재검증: `8`개 파일 / `25`건 통과 (`0`건 실패, `5.92s`)
- **주요 검증 시나리오 요약**:
  - `[TC-01]` `pnpm-workspace.yaml` `vitest: ^4.0.0`, 설치된 `vitest@4.1.12`, `package.json` `engines.node: >=22.12.0` 정합성 통과
  - `[TC-02]` `apps/host-vite/src/testing/setup.ts` 몽키패치 없이 Mac Node 24 환경에서 기존 실패 6건(`auth-api.test.ts` 3건, `HostDashboard.integration.test.tsx` 3건) 포함 전체 25건 통과
  - `[TC-03]` 6개 프로젝트(`root-harness`, `api-server`, `remote-shared`, `remote-products`, `remote-cart`, `host-vite`) 52개 파일 182건 전체 통과
  - `[EC-01]` `README.md` 및 `Study 06`의 `Node.js` / `vitest` 버전 표기 드리프트 `0건` 검증 통과

### 1.4 정적 분석 및 하네스 게이트 통과 결과 (`Quality Gates`)
- **포맷팅 및 린트 (`Biome`)**: `통과` (`Checked 210 files in 90ms. No fixes applied.`)
- **타입 검사 (`tsc --noEmit`)**: `통과` (`api-server`, `remote-shared` 에러 `0건`, `Vitest v4` 타입 호환 이상 없음)
- **작업 스코프 격리 (`verify-scope.mjs`)**: `root` 범위 외 `apps/*` 수정 `0건` 확인
- **DB 3종 SQL 해시 동기화 (`verify-sql-sync.mjs`)**: `통과` (3종 SQL 해시 및 인메모리 멱등성 검증 통과)

---

## 2. [보안 점검] 애플리케이션 및 API 보안 체크리스트 (`Security`) — `[공통 필수]`
- [x] **[SEC-01] SQL 인젝션 방어 및 입력 스키마 검증**: `N/A` (런타임 SQL·API 코드 변경 없음)
- [x] **[SEC-02] XSS(스크립트 삽입) 및 DOM 보안**: `N/A` (프로덕션 렌더링 코드 변경 없음)
- [x] **[SEC-03] 인증·인가 검증 및 민감 정보 노출 차단**: `N/A` (인증·시크릿 변경 없음)
- [x] **[SEC-04] 안전한 CORS 및 네트워크 경계**: `통과` (개발 의존성 `vitest` 업그레이드만 수행, 프로덕션 번들 및 네트워크 정책 변경 없음)

---

## 3. [MFE 실전 이슈 점검] MFE 14대 고유 이슈 방어 체크리스트 ([`Study 04`](../../study/04-mfe-real-world-pitfalls-and-solutions.md) 기준)
- **적용 여부**: `N/A (해당 없음)` — `root` 스코프 테스트 러너 업그레이드 작업 (단, 전체 5개 앱 테스트 100% 통과로 기존 MFE 방어 불변식 유지 확인)

---

## 4. [서비스 구현 실전 이슈 점검] 풀스택 16대 이슈 방어 체크리스트 ([`Study 05`](../../study/05-fullstack-service-real-world-issues.md) 기준)
### 4.1 프론트엔드 & 디자인 시스템 점검
- `N/A` (`apps/*` 소스 변경 없음)

### 4.2 백엔드 API & SQLite DB 점검
- `N/A` (`apps/api-server` 소스·SQL 변경 없음, `verify-sql-sync.mjs` 통과 확인)

### 4.3 공통 모듈 및 주석 컨벤션 점검 (`공통 필수`)
- [x] **모듈 구조 및 예외 안전성 (#09~#12)**: 신규 테스트 `scripts/__tests__/vitest-v4-config.test.ts`는 외부 의존성 없이 `node:fs`/`node:path`/`vitest`만 사용하며 순환 참조 없음
- [x] **6대 주석 원칙**: 신규 테스트 파일에 최상단 헤더(`@file`, `@app`, `@exposed`, `@description`), 주요 상수(`WORKSPACE_ROOT`), 헬퍼 함수 JSDoc(`@param`, `@returns`)를 빠짐없이 작성함

---

## 5. 리뷰 발견 사항 및 PR 생성 전 조치 내역 (Findings & Actions) — `[공통 필수]`
### 5.1 리뷰 중 발견 및 즉시 수정 완료한 내역 (`Self-Corrected Issues`)
1. **문서 내 구버전 표기 정합화** -> `README.md`와 `docs/study/06-workspace-and-harness-setup-guide.md`의 `Node.js` 최소 버전(`v22.5.0` → `v22.12.0`) 및 `vitest` 카탈로그 버전(`^3.0.5` → `^4.0.0`) 표기를 현행화하고 `EC-01` 테스트로 드리프트를 방지함 (해결 완료)

### 5.2 승인자(사용자) 중점 확인 요청 포인트 (`Questions / Highlights for Approver`)
1. **후속 앱 스코프 정리 계획**: 본 `root` PR이 `main`에 머지되면, 이어서 `products` 스코프(`apps/remote-products/src/testing/setup.ts`)와 `cart` 스코프(`apps/remote-cart/src/testing/setup.ts`)에서 각각 기존 `JsdomCompatibleRequest` / `globalThis.fetch` 몽키패치를 제거하고 표준 `AbortSignal` 취소 검증 테스트를 보강할 예정입니다.

---

## 6. 최종 리뷰 판정 (Review Verdict)
- **판정 결과**: `✅ 승인 가능 (Ready for PR)`
- **다음 단계**: 이상 없으므로 [`pull-request.template.md`](../../templates/pull-request.template.md) 기반 PR 초안 및 커밋 메시지 보고 진행 (PR 생성 승인만 요청)
