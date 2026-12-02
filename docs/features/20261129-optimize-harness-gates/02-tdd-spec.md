# 🧪 [TDD 명세서] AI 하네스 품질 게이트 시점 개편 및 토큰 절약형 테스트 래퍼 구축 (`02-tdd-spec.md`)

---

## 1. 테스트 환경 및 실행 정보 — `[공통 필수]`
| 항목 | 내용 |
| :--- | :--- |
| **서비스 스코프 (`Scope ID`)** | `root` |
| **테스트 러너 및 모킹 도구** | `Vitest` (`environment: 'node'`, `root-harness` 프로젝트) + 의존성 주입(`runQualityChecks`, `currentBranch` 등 순수 함수 파라미터 주입) |
| **단위/통합 테스트 경로** | `scripts/__tests__/harness.test.ts` |
| **테스트 실행 명령어** | `node scripts/run-tests-compact.mjs --project root-harness` (또는 `./node_modules/.bin/vitest run --project root-harness`) |

---

## 2. 핵심 기능 테스트 시나리오 — `[공통 필수]`

### TC-01: 토큰 절약형 Vitest JSON 리포트 포매터 — 전체 통과 시 1줄 요약 출력 (`formatVitestJsonReport`)
- **사전 조건 (`Given`)**: 52개 파일, 190개 테스트가 모두 통과(`success: true`, `numFailedTestSuites: 0`, `numFailedTests: 0`)한 Vitest JSON 리포트 객체가 주어진다.
- **실행 동작 (`When`)**: `formatVitestJsonReport(report, { workspaceRoot })`를 호출한다.
- **기대 결과 (`Then`)**:
  - `passed === true`, `failedFiles === 0`, `failedTests === 0`, `failures`는 빈 배열(`[]`)을 반환한다.
  - `output`은 줄바꿈 없는 **단일 1줄**이며 `[Test Compact] PASS`, 전체 파일 수(`52 files`), 전체 테스트 수(`190 tests`), `0 failed`를 포함한다.
  - 통과한 개별 테스트 파일 경로 및 케이스명은 `output`에 포함되지 않는다.

### TC-02: 토큰 절약형 Vitest JSON 리포트 포매터 — 실패 발생 시 실패 항목만 압축 출력 (`formatVitestJsonReport`)
- **사전 조건 (`Given`)**: 3개 파일 중 2개는 전체 통과하고, 1개 파일(`apps/host-vite/src/features/auth/api/auth-api.test.ts`)에서 1개 케이스가 `TypeError: RequestInit: Expected signal ...`로 실패하고 나머지 1개 케이스는 통과한 Vitest JSON 리포트가 주어진다.
- **실행 동작 (`When`)**: `formatVitestJsonReport(report, { workspaceRoot })`를 호출한다.
- **기대 결과 (`Then`)**:
  - `passed === false`, `failedFiles === 1`, `failedTests === 1`, `failures` 길이는 `1`이다.
  - `output`은 `[Test Compact] FAIL` 헤더와 실패한 파일 상대 경로(`apps/host-vite/src/features/auth/api/auth-api.test.ts`), 실패 테스트명, 핵심 에러 메시지를 포함한다.
  - 통과한 2개 파일명과 통과한 테스트 케이스명은 `output`에 전혀 포함되지 않는다.

### TC-03: `gh pr create` 실행 전 품질 게이트 검증 (`evaluateTodoBeforeMerge`)
- **사전 조건 (`Given`)**: 일반 코드 브랜치(`isDocsOnly: false`)에서 에이전트가 `gh pr create --title "feat: test" --body "body"` 명령을 실행하려 한다.
- **실행 동작 (`When`)**:
  1. 주입된 `runQualityGate`가 실패(`ok: false`, 압축 실패 사유 포함)를 반환하는 경우
  2. 주입된 `runQualityGate`가 성공(`ok: true`)을 반환하는 경우
- **기대 결과 (`Then`)**:
  1. 실패 시 `decision: 'deny'`를 반환하며 `reason`에 압축된 실패 상세(`details`)를 포함한다.
  2. 성공 시 `decision: 'allow'`를 반환한다.

### TC-04: `git push` 중복 실행 방지, `main` 직접 푸시 차단 및 `--no-verify` 우회 방어 (`evaluateTodoBeforeMerge`)
- **사전 조건 (`Given`)**: 에이전트가 `git push` 명령을 실행하려 한다.
- **실행 동작 (`When`)**:
  1. `currentBranch`가 `'main'`인 상태에서 `git push` 시도
  2. 작업 브랜치(`currentStep: 4`)에서 일반 `git push -u origin root/chore/...` 시도 (품질 게이트 스파이 콜백 주입)
  3. 작업 브랜치(`currentStep: 4`)에서 `git push --no-verify origin root/chore/...` 시도 (품질 게이트가 실패/성공을 각각 반환하도록 주입)
  4. 작업 브랜치(`currentStep: 3`, Red 단계)에서 `git push --no-verify` 시도
- **기대 결과 (`Then`)**:
  1. `main` 직접 푸시는 즉시 `decision: 'deny'`로 차단된다.
  2. 일반 `git push`는 `lefthook pre-push`와의 중복 실행을 피하기 위해 `runQualityGate`를 호출하지 않고(호출 횟수 `0회`) `decision: 'allow'`로 통과한다.
  3. `currentStep: 4`의 `git push --no-verify`는 `lefthook` 우회 방어를 위해 `runQualityGate`를 직접 실행하며, 실패 시 `deny`, 성공 시 `allow`를 반환한다.
  4. `currentStep: 3`의 `git push --no-verify`는 Red 단계 WIP 백업 푸시를 허용하여 `decision: 'allow'`를 반환한다.

### TC-05: `.agents/hooks.json` 정적 회귀 검증 — `Stop` 훅 제거 및 `PreToolUse` 타임아웃 확보
- **사전 조건 (`Given`)**: 워크스페이스 루트의 `.agents/hooks.json` 파일을 읽는다.
- **실행 동작 (`When`)**: JSON 파싱 후 `mfe-workflow-harness` 훅 목록을 점검한다.
- **기대 결과 (`Then`)**:
  - `Stop` 훅 항목이 존재하지 않거나 비어 있어 매 응답마다 테스트가 실행되지 않아야 한다.
  - `PreToolUse`의 `run_command` 훅(`verify-todo-before-merge.mjs`)이 등록되어 있고, 타임아웃이 `60`초 이상(`90`초)으로 설정되어 있어야 한다.

### TC-06: `inject-context.mjs` 3~4단계 가이드 — `pnpm test:compact` 우선 사용 안내
- **사전 조건 (`Given`)**: `currentStep`이 `3` 또는 `4`인 활성 스코프 설정이 주어진다.
- **실행 동작 (`When`)**: `buildContextInjection({ activeScope })`를 호출한다.
- **기대 결과 (`Then`)**: 주입 메시지에 `pnpm test:compact` 우선 사용 안내 문구가 포함된다.

---

## 3. 예외 및 경계값 테스트 시나리오 — `[공통 필수]`

### EC-01: 테스트 파일 로드·구문 에러로 `assertionResults`가 비어 있는 스위트 실패 처리 (`formatVitestJsonReport`)
- **사전 조건 (`Given`)**: 테스트 파일이 임포트 에러로 크래시하여 `status: 'failed'`, `assertionResults: []`, `message: 'SyntaxError: Unexpected token'`만 존재하는 Vitest JSON 리포트가 주어진다.
- **실행 동작 (`When`)**: `formatVitestJsonReport(report, { workspaceRoot })`를 호출한다.
- **기대 결과 및 폴백 동작 (`Then`)**: `passed === false`, `failedFiles === 1`로 판정하고, `failures[0].message`에 `SyntaxError: Unexpected token`이 누락 없이 포함된다.

### EC-02: 설계 전용 브랜치(`isDocsOnly: true`)의 `gh pr create` 시 테스트 생략 및 `Biome`만 검증
- **사전 조건 (`Given`)**: `activeScope.isDocsOnly === true`인 루트 설계 전용 브랜치에서 `gh pr create`를 실행한다.
- **실행 동작 (`When`)**: `evaluateTodoBeforeMerge` 호출 시 `runQualityGate`에 전달되는 옵션(`docsOnly: true`)을 확인하고, `Biome` 통과·테스트 스킵 결과를 반환한다.
- **기대 결과 및 폴백 동작 (`Then`)**: `runQualityGate`가 `{ docsOnly: true }` 옵션으로 호출되며, `ok: true` 반환 시 `decision: 'allow'`로 통과한다.

### EC-03: 기존 머지 게이트·PR/머지 동시 실행 차단·스코프 격리·3종 SQL 동기화 회귀 0건
- **사전 조건 (`Given`)**: 기존 `harness.test.ts`의 `TC-01`, `EC-01`, `EC-04`, `TC-02`, `EC-02`, `EC-05`, `EC-06`, `TC-03`, `EC-03` 시나리오가 존재한다.
- **실행 동작 (`When`)**: 전체 `root-harness` 테스트 스위트를 실행한다.
- **기대 결과 및 폴백 동작 (`Then`)**: 기존 하네스 검증 케이스가 단 한 건도 깨지지 않고 모두 통과(`Green`)한다.

---

## 4. 모킹 및 테스트 픽스처 전략 — `[공통 필수]`
- **원격 모듈 스텁**: `N/A` (루트 Node.js 스크립트 단위 테스트)
- **네트워크 / 외부 프로세스 모킹**:
  - `evaluateTodoBeforeMerge`에 `runQualityGate` 콜백 및 `currentBranch` 문자열을 선택적 인자로 주입해 실제 `vitest`/`biome` 서브프로세스를 띄우지 않고 결정론적으로 고속 검증합니다.
  - `formatVitestJsonReport`는 순수 함수이므로 Vitest JSON 스키마 픽스처 객체만으로 모든 성공/실패/스위트 크래시 케이스를 100% 검증합니다.
- **테스트 픽스처**:
  - 성공 픽스처(52 files / 190 tests), 부분 실패 픽스처(통과 2파일 + 실패 1파일), 로드 크래시 픽스처(`assertionResults: []`) 3종을 테스트 파일 내부에 명시적으로 정의합니다.

---

## 5. [조건부 A] 프론트엔드 및 MFE 통합 검증
- **적용 여부**: `N/A (해당 없음)`

---

## 6. [조건부 B] 백엔드 API 및 3종 SQL 무결성 검증
- **적용 여부**: `N/A (해당 없음)` (`verify-sql-sync.mjs` 기존 검증 로직은 `harness.test.ts`에서 계속 유지 검증)

---

## 7. 최종 완료 및 머지 전 체크리스트 — `[공통 필수]`
- [ ] `root-harness` 단위·통합 테스트(`scripts/__tests__/*.test.ts`)가 모두 통과(`Green`)했는가?
- [ ] `node scripts/run-tests-compact.mjs --project root-harness` 실행 시 성공 1줄 요약 출력이 정상 동작하는가?
- [ ] 6대 주석 원칙(JSDoc, 상수 주석, 분기문 의도 주석, 파일 최상단 역할 헤더 등)을 준수했는가?
- [ ] `Biome` 포맷팅 및 린트 검사(`LF` 줄바꿈 포함)를 통과했는가?
- [ ] **(머지 승인 시)** 실제 머지 직전에 루트 `todo.md`를 최신 상태로 업데이트했는가?
