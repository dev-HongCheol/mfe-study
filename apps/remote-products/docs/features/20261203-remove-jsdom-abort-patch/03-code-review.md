# 🔍 [코드 리뷰 및 품질·보안 검증서] remote-products Vitest v4 전환에 따른 jsdom AbortSignal 몽키패치 제거 (`03-code-review.md`)

> **✍️ 문서 목적 및 한국어 가독성 원칙 (필수 준수)**
> 1. **작성 시점**: 4단계 본 코드 및 TDD 구현(`Green`)이 끝난 직후, **5단계 PR 초안을 생성하기 전에** 구현된 코드가 설계·보안·MFE 14대 이슈·서비스 16대 이슈 기준을 모두 통과했는지 검증하고 승인자(사용자)에게 투명한 리뷰 데이터를 제공하기 위해 작성합니다.
> 2. **승인자 중심의 읽기 쉬운 한국어 서술**: 승인자가 전체 소스 코드를 일일이 다 열지 않고도 이 문서 하나만으로 **"무엇이 어떻게 구현되었고, 어떤 잠재 이슈가 방어되었는지"** 명쾌하게 판단할 수 있도록 자연스러운 한국어(호스트, 리모트, 컴포넌트, 모킹 등)와 범용 영문 키워드(`PR`, `TDD`, `API`, `SQL`, `XSS`, `CORS` 등)로 작성합니다.

---

## 1. 리뷰 핵심 입력 데이터 요약 (Review Context & Data Exchange) — `[공통 필수]`

### 1.1 설계 대비 실제 구현 일치도 (`Plan vs Actual Diff`)
| 파일 경로 | 설계서(`01-plan`) 계획 | 실제 구현 상태 (`git status`) | 변경 라인 수 (`+ / -`) | 일치 여부 및 변경 사유 |
| :--- | :--- | :---: | :---: | :--- |
| `apps/remote-products/src/testing/setup.ts` | `JsdomCompatibleRequest` 및 `globalThis.Request`/`fetch` 몽키패치 제거 및 JSDoc 동기화 | `MOD` | `+2 / -32` | `일치` (`window.localStorage` 초기화 분기 의도 주석 추가) |
| `apps/remote-products/src/features/catalog/api/catalog-api.test.ts` | `TC-01` 진행 중(in-flight) 취소, `TC-02` 몽키패치 회귀 차단, `EC-01` 사전 취소 미호출 검증 추가 | `MOD` | `+59 / -1` | `일치` (`unwrapApiResponse` 표준 에러 규약 `code: 'AbortError'` 반영) |
| `apps/remote-products/docs/features/20261203-remove-jsdom-abort-patch/*` | `01-plan-and-design.md`, `02-tdd-spec.md`, `03-code-review.md` 작성 | `NEW` | 신규 3종 | `일치` |

### 1.2 핵심 데이터 흐름 및 입출력 요약 (`Data Flow & Contracts`)
- **입력 데이터 (`FetchProductsParams.signal` / `AbortController`)**: 테스트에서 생성한 표준 `AbortController.signal`을 `fetchProducts({ signal })`로 전달합니다.
- **내부 핵심 처리 로직**: `src/testing/setup.ts`에서 `globalThis.Request`/`fetch` 덮어쓰기를 완전히 제거함으로써, `Vitest v4` `jsdom` 환경의 표준 `AbortSignal`이 `ky` → `fetch` → `MSW`까지 훼손 없이 그대로 전달됩니다. 취소 발생 시 `ky`/`fetch`가 발생시킨 `AbortError`는 `unwrapApiResponse`의 `normalizeError`를 거쳐 `{ code: 'AbortError', ... }` 표준 에러로 변환됩니다.
- **출력 데이터**:
  - 진행 중(in-flight) 요청 취소 시(`TC-01`): `500ms` 지연을 기다리지 않고 즉시 `{ code: 'AbortError' }`로 거부(reject)
  - 사전 취소(pre-aborted) 전달 시(`EC-01`): MSW 핸들러 호출 `0회`로 즉시 `{ code: 'AbortError' }` 거부(reject)
  - 정적·런타임 회귀 검증(`TC-02`): `globalThis.Request.name !== 'JsdomCompatibleRequest'` 및 `setup.ts` 내 몽키패치 심볼 `0건`

### 1.3 TDD 테스트 실행 증거 (`Test Execution Evidence`)
- **3단계 의도된 실패(`Red`) 확인**: 몽키패치 제거 전 `node scripts/run-tests-compact.mjs apps/remote-products` 실행 시 `TC-01`(진행 중 취소 무시 후 `"[]"` resolve), `TC-02`(`JsdomCompatibleRequest` 잔존), `EC-01`(사전 취소 무시 후 `"[]"` resolve) **3건 모두 의도대로 실패**함을 확인했습니다.
- **4단계 통과(`Green`) 실행 명령어 1 (앱 집중 검증)**: `node scripts/run-tests-compact.mjs apps/remote-products`
  - 출력 원문: `[Test Compact] PASS | 7 files, 41 tests, 0 failed (2.3s)`
- **4단계 통과(`Green`) 실행 명령어 2 (전체 통합 품질 게이트)**: `node scripts/verify-quality-gate.mjs`
  - 출력 원문: `[Quality Gate] PASS | Biome OK | SQL OK | [Test Compact] PASS | 52 files, 192 tests, 0 failed (14.6s)`
- **주요 검증 시나리오 요약**:
  - `[TC-01]` `MSW delay(500)` 진행 중 `20ms` 시점 `controller.abort()` 호출 시 `{ code: 'AbortError' }` 즉시 중단 통과
  - `[TC-02]` `globalThis.Request.name` 및 `src/testing/setup.ts` 소스 내 구 `Vitest v3` 몽키패치 심볼 `0건` 통과
  - `[EC-01]` 사전 취소(`pre-aborted`)된 `signal` 전달 시 MSW 핸들러 호출 `0회` 및 `{ code: 'AbortError' }` 즉시 중단 통과
  - `[EC-02]` `remote-products` 기존 7개 테스트 파일 전체 `41`건 및 워크스페이스 `52`개 파일 `192`건 회귀 `0건` 통과

### 1.4 정적 분석 및 하네스 게이트 통과 결과 (`Quality Gates`)
- **포맷팅 및 린트 (`Biome`)**: `통과` (`Checked 212 files in 63ms. No fixes applied.`)
- **타입 검사 (`tsc --noEmit -p apps/remote-products/tsconfig.json`)**: `통과` (최신 `remote_shared` `@mf-types` 기준 에러 `0건`)
- **프로덕션 빌드 (`vite build`)**: `통과` (`[ Module Federation DTS ] Federated types created correctly`, `✓ built in 2.95s`)
- **작업 스코프 격리 (`verify-scope.mjs`)**: `products` (`apps/remote-products`) 범위 외 타 서비스 수정 `0건` 확인
- **DB 3종 SQL 해시 동기화 (`verify-sql-sync.mjs`)**: `통과` (`verify-quality-gate.mjs` 통합 검증 포함)

---

## 2. [보안 점검] 애플리케이션 및 API 보안 체크리스트 (`Security`) — `[공통 필수]`
- [x] **[SEC-01] SQL 인젝션 방어 및 입력 스키마 검증**: `N/A` (런타임 SQL·입력 스키마 변경 없음)
- [x] **[SEC-02] XSS(스크립트 삽입) 및 DOM 보안**: `N/A` (프로덕션 렌더링 코드 변경 없음)
- [x] **[SEC-03] 인증·인가 검증 및 민감 정보 노출 차단**: `N/A` (인증 로직 변경 없음)
- [x] **[SEC-04] 안전한 CORS 및 네트워크 경계**: `통과` (전역 `Request`/`fetch` 몽키패치 제거로 표준 `AbortSignal` 취소 경계 복원)

---

## 3. [MFE 실전 이슈 점검] MFE 14대 고유 이슈 방어 체크리스트 ([`Study 04`](../../../../../docs/study/04-mfe-real-world-pitfalls-and-solutions.md) 기준)
- **적용 여부**: `적용` (기존 방어 불변식 유지 확인)
- [x] **초기화·경로 (#01~#04)**: `vite build` 및 `@mf-types` 생성 정상 통과, 기존 `main.tsx`/`bootstrap.tsx` 분리 유지
- [x] **단독 테스트 (#11)**: 타 서버 기동 없이 `Vitest v4` + `MSW` + 로컬 스텁으로 `7개 파일 / 41건` 단독 실행 통과

---

## 4. [서비스 구현 실전 이슈 점검] 풀스택 16대 이슈 방어 체크리스트 ([`Study 05`](../../../../../docs/study/05-fullstack-service-real-world-issues.md) 기준)
### 4.1 프론트엔드 & 디자인 시스템 점검
- [x] **비동기 경합 방지 (#01)**: 테스트 환경에서도 실제 `AbortSignal` 기반 진행 중(in-flight) 취소 동작이 무력화되지 않음을 `TC-01` · `EC-01`로 실증함

### 4.2 백엔드 API & SQLite DB 점검
- `N/A`

### 4.3 공통 모듈 및 주석 컨벤션 점검 (`공통 필수`)
- [x] **모듈 구조 및 예외 안전성 (#09~#12)**: `unwrapApiResponse` → `normalizeError` 표준 `{ code: 'AbortError' }` 규약과 정합
- [x] **6대 주석 원칙**: `setup.ts` 및 `catalog-api.test.ts` 최상단 헤더(`@file`, `@app`, `@exposed`, `@description`), 주요 상수(`SETUP_FILE_PATH`), 분기문 의도(`[분기 설명]`) 주석 동기화 완료

---

## 5. 리뷰 발견 사항 및 PR 생성 전 조치 내역 (Findings & Actions) — `[공통 필수]`
### 5.1 리뷰 중 발견 및 즉시 수정 완료한 내역 (`Self-Corrected Issues`)
1. **`Red` 검증 중 구 몽키패치의 추가 결함 확인**: 기존 `JsdomCompatibleRequest` 생성자가 `init.signal`을 먼저 제거하는 바람에, 진행 중 취소뿐 아니라 이미 취소된(`pre-aborted`) 신호마저 `fetch` 단계에서 걸러지지 않고 MSW 핸들러까지 호출되던 결함이 `EC-01` `Red` 단계에서 실증되었으며 패치 제거로 함께 해소됨 (해결 완료)
2. **`unwrapApiResponse` 표준 에러 정규화 계약 정합화**: `ky`의 `AbortError`가 `unwrapApiResponse`의 `normalizeError`를 통해 `{ code: 'AbortError' }` 객체로 던져지는 정본 계약을 확인하고, `TC-01`/`EC-01` 어서션 및 `02-tdd-spec.md`를 `{ code: 'AbortError' }`로 일치시킴 (해결 완료)

### 5.2 승인자(사용자) 중점 확인 요청 포인트 (`Questions / Highlights for Approver`)
1. **후속 2차 정리 계획 (`Scope: cart`)**: 본 `products` PR이 머지되면 동일한 패턴으로 `apps/remote-cart/src/testing/setup.ts`의 `JsdomCompatibleRequest` 몽키패치 제거 및 진행 중(in-flight) `AbortSignal` 취소 검증 테스트 보강(`cart/chore/remove-jsdom-abort-patch`)을 이어서 진행할 예정입니다.

---

## 6. 최종 리뷰 판정 (Review Verdict)
- **판정 결과**: `✅ 승인 가능 (Ready for PR)`
- **다음 단계**: [`pull-request.template.md`](../../../../../docs/templates/pull-request.template.md) 기반 PR 초안 및 순수 텍스트 커밋 메시지를 보고하고 **PR 생성 승인만 요청**합니다.
