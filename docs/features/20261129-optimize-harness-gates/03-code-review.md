# 🔍 [코드 리뷰 및 품질·보안 검증서] AI 하네스 품질 게이트 시점 개편 및 토큰 절약형 테스트 래퍼 구축 (`03-code-review.md`)

---

## 1. 리뷰 핵심 입력 데이터 요약 (Review Context & Data Exchange) — `[공통 필수]`

### 1.1 설계 대비 실제 구현 일치도 (`Plan vs Actual Diff`)
| 파일 경로 | 설계서(`01-plan`) 계획 | 실제 구현 상태 (`git status`) | 변경 라인 수 (`+ / -`) | 일치 여부 및 변경 사유 |
| :--- | :--- | :---: | :---: | :--- |
| `scripts/run-tests-compact.mjs` | Vitest JSON 리포트 파싱 기반 토큰 절약형 테스트 래퍼 | `NEW` | `+279 / -0` | `일치` (실제 실행 점검 중 파일 수 계산을 `testResults.length` 기준으로 보완) |
| `scripts/verify-quality-gate.mjs` | `Biome` · 3종 `SQL` · 압축 `Vitest` 공통 품질 게이트 모듈 | `NEW` | `+126 / -0` | `일치` |
| `scripts/verify-stop-gate.mjs` | 매 응답마다 전체 테스트를 실행하던 `Stop` 훅 제거 | `DEL` | `+0 / -104` | `일치` |
| `.agents/hooks.json` | `Stop` 훅 제거 및 `PreToolUse(run_command)` 타임아웃 `90`초 상향 | `MOD` | `+1 / -8` | `일치` |
| `scripts/verify-todo-before-merge.mjs` | `git push` `main` 차단·중복 방지(`--no-verify` 우회 시 강제) 및 `gh pr create` 품질 게이트 연동 | `MOD` | `+77 / -12` | `일치` |
| `scripts/inject-context.mjs` | 3~4단계 가이드에 `pnpm test:compact` 우선 사용 안내 추가 | `MOD` | `+2 / -2` | `일치` |
| `lefthook.yml` | `pre-push`의 `unit-test`를 `node scripts/run-tests-compact.mjs`로 전환 | `MOD` | `+1 / -1` | `일치` |
| `package.json` | `"test:compact": "node scripts/run-tests-compact.mjs"` 추가 (`pnpm test` 상세 출력 유지) | `MOD` | `+1 / -0` | `일치` |
| `scripts/__tests__/harness.test.ts` | `TC-01`~`TC-06`, `EC-01`~`EC-03` 하네스 TDD 스위트 갱신 | `MOD` | `+330 / -23` | `일치` (`noUncheckedIndexedAccess` 옵셔널 체이닝 보완) |
| `docs/study/03-ai-harness-and-tdd-workflow-guide.md` | 4대 훅 + 3단 품질 게이트 및 `test:compact` 구조 현행화 | `MOD` | `+20 / -20` | `일치` |
| `docs/study/06-workspace-and-harness-setup-guide.md` | 하네스 스크립트 목록 및 `test:compact` 설명 현행화 | `MOD` | `+4 / -4` | `일치` |
| `GEMINI.md` | 하네스 4대 훅 · 3단 품질 게이트 참조 설명 동기화 | `MOD` | `+1 / -1` | `일치` |

### 1.2 핵심 데이터 흐름 및 입출력 요약 (`Data Flow & Contracts`)
- **입력 데이터 (`CLI Args` / `Hook Stdin JSON` / `Vitest JSON Report`)**:
  - `run-tests-compact.mjs`: `Vitest --reporter=json --outputFile=<tmp>`로 생성된 임시 JSON 리포트 파일 (`stdout` 로그 노이즈와 완전 격리)
  - `verify-todo-before-merge.mjs`: Antigravity `PreToolUse(run_command)`의 `commandLine` 문자열, `.agents/active-scope.json`, Git 브랜치 및 커밋 상태
- **내부 핵심 처리 로직**:
  - **용도 분리**: 사용자 직접 확인용 `pnpm test`(`vitest run`)는 상세 출력을 유지하고, 워크플로우·AI 훅용 `pnpm test:compact`는 통과 시 1줄(`PASS | ...`) · 실패 시 실패 파일/테스트명/에러 최대 3줄만 압축 생성
  - **3단 게이트 정렬**:
    1. 커밋 전(`lefthook pre-commit`): 빠른 `Biome` staged + `SQL sync`
    2. 푸시 전(`PreToolUse: git push` + `lefthook pre-push`): `PreToolUse`는 `main`/`master` 차단 및 `--no-verify` 우회 시 품질 게이트 강제만 수행하고, 일반 푸시는 `lefthook pre-push` 1회 실행에 위임해 테스트 2중 실행 제거
    3. PR 생성 전(`PreToolUse: gh pr create`): `verify-quality-gate.mjs` 실행 (`isDocsOnly: true`면 `Biome`만), 통과 시 `{"decision": "allow"}`만 반환해 추가 토큰 `0`
    4. 머지 전(`PreToolUse: git merge | gh pr merge`): 미커밋 `0건` + 루트·앱 `todo.md` 커밋 완료 검증 및 PR·머지 동시 실행 차단 유지
- **출력 데이터**:
  - `run-tests-compact.mjs` 성공 시: `[Test Compact] PASS | 52 files, 189 tests, 0 failed (14.7s)` (단일 1줄, `exitCode 0`)
  - `verify-quality-gate.mjs` 성공 시: `[Quality Gate] PASS | Biome OK | SQL OK | [Test Compact] PASS | 52 files, 189 tests, 0 failed (14.5s)`
  - `run-tests-compact.mjs` 실패 시: `[Test Compact] FAIL | ...` + 실패 파일/케이스/핵심 에러 요약 (`exitCode 1`)

### 1.3 TDD 테스트 실행 증거 (`Test Execution Evidence`)
- **실행 명령어 1 (루트 하네스 집중 검증)**: `node scripts/run-tests-compact.mjs --project root-harness`
  - 출력 원문: `[Test Compact] PASS | 3 files, 26 tests, 0 failed (0.5s)` (`harness.test.ts` · `dev-menu.test.ts` · `vitest-v4-config.test.ts` 전수 통과)
- **실행 명령어 2 (전체 워크스페이스 Vitest v4 압축 검증)**: `node scripts/run-tests-compact.mjs`
  - 출력 원문: `[Test Compact] PASS | 52 files, 189 tests, 0 failed (14.7s)` (`0`건 실패)
- **실행 명령어 3 (통합 품질 게이트 실증)**: `node scripts/verify-quality-gate.mjs`
  - 출력 원문: `[Quality Gate] PASS | Biome OK | SQL OK | [Test Compact] PASS | 52 files, 189 tests, 0 failed (14.5s)`
- **주요 검증 시나리오 요약**:
  - `[TC-01]` 전체 통과 JSON 리포트 입력 시 단일 1줄 요약 출력 및 통과 파일명 생략 확인
  - `[TC-02]` 부분 실패 JSON 리포트 입력 시 통과 파일·케이스 제외 및 실패 파일·케이스·핵심 에러 3줄 압축 확인
  - `[EC-01]` `assertionResults`가 비어 있는 스위트 로드 크래시 시에도 스위트 에러 메시지 보존 확인
  - `[TC-03 / EC-02]` `gh pr create` 전 품질 게이트 실패 차단(`deny`)·성공 허용(`allow`) 및 `isDocsOnly: true` 시 `docsOnly` 옵션 전달 확인
  - `[TC-04]` `git push` 시 `main` 차단, 일반 푸시 중복 테스트 호출 `0회`, `currentStep >= 4` `--no-verify` 우회 시 품질 게이트 강제, `currentStep <= 3` WIP 푸시 허용 확인
  - `[TC-05 / TC-06]` `.agents/hooks.json` `Stop` 훅 제거 및 타임아웃 `90`초, `inject-context.mjs` 3~4단계 `pnpm test:compact` 안내 확인
  - `[EC-03]` 기존 스코프 격리, PR·머지 동시 차단, 머지 전 TODO 커밋 검증, 3종 SQL 해시·인메모리 멱등성 테스트 회귀 `0건` 확인

### 1.4 정적 분석 및 하네스 게이트 통과 결과 (`Quality Gates`)
- **포맷팅 및 린트 (`Biome`)**: `통과` (`Checked 212 files in 60ms. No fixes applied.`)
- **타입 검사 (`tsc --noEmit -p tsconfig.json`)**: `통과` (루트 `scripts/__tests__` 포함 에러 `0건`)
- **작업 스코프 격리 (`verify-scope.mjs`)**: `root` 범위 외 `apps/*` 수정 `0건` 확인
- **DB 3종 SQL 해시 동기화 (`verify-sql-sync.mjs`)**: `통과` (`✅ 3종 SQL 해시 및 인메모리 멱등성 검증 통과!`)

---

## 2. [보안 점검] 애플리케이션 및 API 보안 체크리스트 (`Security`) — `[공통 필수]`
- [x] **[SEC-01] 명령어 실행 인젝션 방어**: `run-tests-compact.mjs` 및 `verify-quality-gate.mjs`는 문자열 쉘 보간 대신 `spawnSync(process.execPath, [...args])` 배열 인자 방식을 사용해 쉘 인젝션 경로를 원천 차단함 (`통과`)
- [x] **[SEC-02] XSS 및 DOM 보안**: `N/A` (Node.js CLI 스크립트)
- [x] **[SEC-03] 민감 정보 노출 차단 및 임시 파일 정리**: `os.tmpdir()`에 생성된 임시 Vitest JSON 파일은 `try / finally` 블록에서 성공·실패 여부와 무관하게 항상 `unlinkSync`로 삭제함 (`통과`)
- [x] **[SEC-04] 우회 방지 가드**: `git push --no-verify` / `-n`으로 `lefthook pre-push`를 건너뛰려는 시도를 `PreToolUse`에서 탐지해 4~5단계 코드 브랜치의 품질 게이트를 강제함 (`통과`)

---

## 3. [MFE 실전 이슈 점검] MFE 14대 고유 이슈 방어 체크리스트
- **적용 여부**: `N/A (해당 없음)` — 루트 AI 하네스·Git 훅 개편 작업입니다.

---

## 4. [서비스 구현 실전 이슈 점검] 풀스택 16대 이슈 방어 체크리스트
### 4.1 프론트엔드 & 디자인 시스템 점검
- `N/A`

### 4.2 백엔드 API & SQLite DB 점검
- `N/A` (기존 `verify-sql-sync.mjs` 연동 유지 및 통과 확인)

### 4.3 공통 모듈 및 주석 컨벤션 점검 (`공통 필수`)
- [x] **모듈 구조 및 예외 안전성 (#09~#12)**: `run-tests-compact.mjs` → `verify-quality-gate.mjs` → `verify-todo-before-merge.mjs` 단방향 의존성으로 순환 참조 `0건`, JSON 미생성/비정상 종료 시에도 안전 폴백 반환
- [x] **6대 주석 원칙 준수**: 신규·수정 스크립트 전체에 파일 최상단 헤더(`@file`, `@app`, `@exposed`, `@description`), 함수 JSDoc(`@param`, `@returns`), 모듈 상수 주석, 모든 분기문 의도(`[분기 설명]`) 주석 작성 및 동기화 완료

---

## 5. 리뷰 발견 사항 및 PR 생성 전 조치 내역 (Findings & Actions) — `[공통 필수]`

### 5.1 리뷰 중 발견 및 즉시 수정 완료한 내역 (`Self-Corrected Issues`)
1. **Vitest JSON `numTotalTestSuites`와 실제 테스트 파일 수 불일치** -> 실제 `node scripts/run-tests-compact.mjs --project root-harness` 실행 시 `2개 파일`이 `describe` 블록 합계인 `13 files`로 표시되는 문제를 즉시 발견하여, `testResults.length` 및 `testResults.filter(s => s?.status === 'failed').length` 기반으로 파일 수를 계산하도록 수정하고 `TC-01` 픽스처도 실제 구조에 맞춰 보강 완료 (해결 완료)
2. **`harness.test.ts` strict 인덱싱 진단 (`TS2532`)** -> `summary.failures[0].message`를 `summary.failures[0]?.message`로 보완해 타입 진단 `0건` 달성 (해결 완료)

### 5.2 승인자(사용자) 중점 확인 요청 포인트 (`Questions / Highlights for Approver`)
1. **최신 `main`(PR #21 `Vitest v4` 업그레이드) 리베이스 및 Mac `Node v24` 전수 통과 확인**:
   - 기존에 우려되던 Mac `Node v24` + `jsdom` `host-vite` 6건 실패 이슈는 선행 머지된 PR #21(`Vitest v4.1.12`)을 리베이스 반영함으로써 완전히 해소되었습니다.
   - 리베이스 후 Mac 환경에서 `node scripts/verify-quality-gate.mjs` 및 `node scripts/run-tests-compact.mjs`를 실제 실행한 결과, 전체 `52 files, 189 tests, 0 failed (14.5s)`로 `Vitest v4` JSON 리포트 호환성까지 검증 완료했습니다.
   - 따라서 별도 제약 없이 현재 환경에서 바로 `git push` → `gh pr create`를 진행할 수 있습니다.

---

## 6. 최종 리뷰 판정 (Review Verdict)
- **판정 결과**: `✅ 승인 가능 (Ready for PR)`
- **다음 단계**: [`pull-request.template.md`](../../templates/pull-request.template.md) 기반 PR 초안 및 순수 텍스트 커밋 메시지를 보고하고 **PR 생성 승인만 요청**합니다.
