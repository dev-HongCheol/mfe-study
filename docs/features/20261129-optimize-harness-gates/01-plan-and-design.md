# 📐 [기획 및 설계] AI 하네스 품질 게이트 시점 개편 및 토큰 절약형 테스트 래퍼 구축 (`01-plan-and-design.md`)

---

## 1. 작업 메타데이터 — `[공통 필수]`
| 항목 | 내용 |
| :--- | :--- |
| **작업 폴더명** | `20261129-optimize-harness-gates` |
| **서비스 스코프 (`Scope ID`)** | `root` |
| **작업 브랜치** | `root/chore/optimize-harness-gates` |
| **기술 스택 / 번들러** | `Node.js ESM (.mjs)` + `Vitest 3` + `Biome` + `Lefthook` + `Antigravity Hooks` |
| **작성일** | `2026-11-29` |
| **작업 규모 평가** | `적정 (단일 PR)` |

---

## 2. 기획 의도 및 핵심 학습 포인트 — `[공통 필수]`
### 2.1 기획 배경 및 목적
- 기존 하네스의 `Stop` 훅(`scripts/verify-stop-gate.mjs`)은 `currentStep`이 4~5단계일 때 **에이전트의 매 응답 종료 시점마다** 워크스페이스 전체 `pnpm test`를 실행합니다.
- 이로 인해 아래 3가지 실무적 문제가 발생했습니다.
  1. **단순 질문·설명·코드 리뷰 대화에도 매 턴 전체 테스트(52개 파일, ~20초)가 반복 실행**되어 응답 속도가 크게 저하됩니다.
  2. **단일 서비스 스코프 격리(`verify-scope.mjs`)와 충돌하는 무한 루프(데드락)**: 활성 스코프 밖의 다른 앱에서 환경 차이(예: Node 24 `undici` vs `jsdom`)로 테스트가 실패하면, 에이전트는 타 앱을 수정할 수 없는 상태에서 `Stop` 훅이 매번 `"decision": "continue"`를 반환해 무한 재호출됩니다.
  3. **토큰 과다 소비**: 전체 테스트 통과 시에도 장황한 로그가 쌓이거나, 실패 시 통과한 50개 파일의 로그까지 함께 노출되어 불필요한 컨텍스트 토큰을 소모합니다.
- 본 작업의 목적은 **품질 검증 시점을 매 응답(`Stop`)에서 푸시·PR 생성 직전(`PreToolUse: git push | gh pr create` 및 `lefthook pre-push`)으로 재배치**하고, **성공 시 1줄 요약 · 실패 시 실패 항목만 압축 출력하는 토큰 절약형 테스트 실행 래퍼(`scripts/run-tests-compact.mjs`)**를 구축하는 것입니다.

### 2.2 MFE / 아키텍처 핵심 학습 포인트
- **3단 게이트(Commit → Push/PR → Merge) 역할 분리 및 중복 실행 제거**:
  - **커밋 전 (`lefthook pre-commit`)**: 빠른 정적 검사(`Biome` staged 포맷팅 + `SQL` 변경 시 해시 검증)만 유지하여 작은 단위 커밋 및 TDD `Red` 커밋 리듬을 방해하지 않습니다.
  - **푸시 전 (`PreToolUse: git push` + `lefthook pre-push`)**: `PreToolUse`에서는 `main`/`master` 직접 푸시 차단만 즉시(0.1초) 수행하고, 실제 전체 품질 검증(`Biome check .` + `3종 SQL sync` + `test:compact`)은 **`lefthook pre-push` 1회로 일원화**하여 `git push` 한 번에 테스트가 2번 돌아가는 중복을 제거합니다. (단, `--no-verify` 플래그로 `lefthook`을 우회하려는 `git push`는 `PreToolUse`에서 품질 게이트를 직접 강제합니다.)
  - **PR 생성 전 (`PreToolUse: gh pr create`)**: 리뷰 요청 경계에서 전체 품질 게이트(`Biome check .` + `3종 SQL sync` + `test:compact`) 통과를 강제하여 리뷰 대상 PR이 100% `Green`임을 보장합니다.
  - **머지 전 (`PreToolUse: git merge | gh pr merge`)**: 기존과 동일하게 미커밋 파일 없음, 루트·앱 `todo.md` 커밋 완료, PR 생성·머지 동시 실행 금지를 검증합니다.
- **사용자 확인용 vs 워크플로우용 출력 분리 (토큰 최적화 관찰성)**:
  - **사용자 직접 확인용 (`pnpm test`)**: 기존 `vitest run` 그대로 유지해 모든 파일·케이스의 상세 리포트를 확인합니다.
  - **워크플로우 / AI 실행용 (`pnpm test:compact` / 훅)**: 전체 통과(`0 failed`) 시 단일 요약 1줄(`PASS | ...`)만 출력하고(`PreToolUse` 통과 시에는 `{"decision": "allow"}`만 반환해 추가 토큰 `0`), 실패 시에만 통과 로그를 모두 제거한 실패 항목·에러 핵심만 압축 출력해 컨텍스트 토큰을 절약합니다.
  - `inject-context.mjs`의 3~4단계 안내에도 에이전트가 테스트 통과 여부를 확인할 때 `pnpm test:compact`를 우선 사용하도록 안내합니다.

### 2.3 루트 공통 설계 정본(SSOT) 참조 — `[타 서비스 연계 작업 시 필수]`
- **참조 정본 문서**: `N/A` (루트 하네스 단독 개편 작업)
- **참조 항목(섹션 제목)**: `N/A`

---

## 3. 최신 기술 스펙 확인 요약 (`Context7` MCP / 로컬 설치 스펙) — `[공통 필수]`
- **조회 대상 라이브러리**: `Vitest 3.2.7`, `Lefthook 1.10.10`, `Node.js ESM`
- **핵심 스펙 및 주의사항**:
  - `Vitest` CLI는 `--reporter=json --outputFile=<path>` 옵션을 지원하며, JSON 파일에 `success`, `numTotalTestSuites`, `numFailedTestSuites`, `numTotalTests`, `numPassedTests`, `numFailedTests`, `testResults[]` 구조를 기록합니다.
  - `stdout`에 테스트 중 찍히는 경고나 `console.log`가 섞이더라도 `--outputFile` 임시 파일에서 JSON을 읽고 `finally`에서 삭제하면 파싱이 절대 깨지지 않습니다.
  - 로컬 설치된 `node_modules/vitest/vitest.mjs`를 `process.execPath`(`node`)로 직접 실행하면 Windows/macOS 양쪽에서 `shell: true` 없이도 안전하게 동작하며 Corepack 다운로드 프롬프트 간섭도 회피할 수 있습니다.

---

## 4. 생성 및 수정 대상 파일 목록 — `[공통 필수]`

| 구분 (`NEW` / `MOD` / `DEL`) | 파일 경로 (서비스 루트 기준) | 역할 및 변경 요약 |
| :---: | :--- | :--- |
| `NEW` | `scripts/run-tests-compact.mjs` | Vitest JSON 리포트를 파싱해 성공 시 1줄 요약(`PASS \| ...`), 실패 시 실패 항목·에러 핵심만 압축 출력하는 토큰 절약형 테스트 래퍼 |
| `NEW` | `scripts/verify-quality-gate.mjs` | `Biome check .`, `3종 SQL sync`, `run-tests-compact`를 통합 실행해 구조화된 품질 게이트 결과를 반환하는 공통 모듈 |
| `DEL` | `scripts/verify-stop-gate.mjs` | 매 응답마다 전체 테스트를 실행해 무한 루프·지연을 유발하던 `Stop` 훅 스크립트 제거 |
| `MOD` | `.agents/hooks.json` | `Stop` 훅 제거 및 `PreToolUse(run_command)` 타임아웃을 `90`초로 상향 (푸시·PR 전 품질 게이트 실행 시간 확보) |
| `MOD` | `scripts/verify-todo-before-merge.mjs` | 기존 머지 전 TODO 검증·PR/머지 동시 실행 차단에 더해, `git push` 시 `main` 직접 푸시 차단(`--no-verify` 우회 시 품질 게이트 강제, 일반 푸시는 `lefthook pre-push` 1회 실행에 위임) 및 `gh pr create` 직전 전체 품질 게이트(`verify-quality-gate.mjs`) 연동 |
| `MOD` | `scripts/inject-context.mjs` | 3~4단계 컨텍스트 안내에 에이전트 테스트 확인 시 `pnpm test:compact` 우선 사용(상세 확인 시 실패 파일 단건 또는 `pnpm test`) 가이드 반영 |
| `MOD` | `lefthook.yml` | `pre-push`의 `unit-test` 명령을 `node scripts/run-tests-compact.mjs`로 전환 (성공 시 1줄, 실패 시 실패 항목만 출력) |
| `MOD` | `package.json` | 루트 스크립트에 `"test:compact": "node scripts/run-tests-compact.mjs"` 추가 |
| `MOD` | `scripts/__tests__/harness.test.ts` | 삭제된 `Stop` 훅 테스트를 신규 토큰 절약형 리포트 포매터(`formatVitestJsonReport`), 품질 게이트, `git push`/`gh pr create` 전 게이트 TDD 테스트로 교체·확장 |
| `MOD` | `docs/study/03-ai-harness-and-tdd-workflow-guide.md` | 4대 라이프사이클 훅 + 3단 품질 게이트 및 `test:compact` 토큰 절약 구조 문서 현행화 |
| `MOD` | `docs/study/06-workspace-and-harness-setup-guide.md` | 하네스 훅 설정 및 `test:compact` 명령어 가이드 현행화 |
| `MOD` | `GEMINI.md` | 하네스 훅 설명 및 5단계 워크플로우 품질 게이트 시점 정합화 (필요 최소 범위) |

---

## 5. 상세 인터페이스 및 데이터 설계 (`TypeScript` & `JSDoc` 계약) — `[공통 필수]`

### 5.1 `scripts/run-tests-compact.mjs` 인터페이스 계약
```ts
/**
 * @description Vitest JSON 리포트 내 개별 실패 테스트 요약 인터페이스
 */
export interface CompactTestFailure {
  /** 워크스페이스 루트 기준 정규화된 테스트 파일 상대 경로 */
  file: string;

  /** 실패한 테스트 케이스 전체 이름 (describe + it) */
  testName: string;

  /** 스택 노이즈를 제거한 핵심 에러 메시지 요약 (최대 3줄) */
  message: string;
}

/**
 * @description 토큰 절약형 Vitest 실행 및 포맷팅 결과 인터페이스
 */
export interface CompactTestSummary {
  /** 전체 테스트 통과 여부 (실패 파일 0건 && 실패 테스트 0건 && 종료 코드 0) */
  passed: boolean;

  /** 전체 테스트 파일 수 */
  totalFiles: number;

  /** 실패한 테스트 파일 수 */
  failedFiles: number;

  /** 전체 테스트 케이스 수 */
  totalTests: number;

  /** 통과한 테스트 케이스 수 */
  passedTests: number;

  /** 실패한 테스트 케이스 수 */
  failedTests: number;

  /** 총 실행 시간(초, 소수점 첫째 자리 반올림 문자열) */
  durationSeconds: string;

  /** 실패 케이스 목록 (성공 시 항상 빈 배열) */
  failures: CompactTestFailure[];

  /** 에이전트/터미널에 출력할 최종 압축 텍스트 (성공 시 단일 1줄, 실패 시 실패 항목만 포함) */
  output: string;
}
```

### 5.2 `scripts/verify-quality-gate.mjs` 인터페이스 계약
```ts
/**
 * @description 푸시·PR 생성 전 실행되는 통합 품질 게이트 결과 인터페이스
 */
export interface QualityGateResult {
  /** 모든 검증 항목 통과 여부 */
  ok: boolean;

  /** Biome 포맷팅·린트 통과 여부 */
  biomeOk: boolean;

  /** 백엔드 3종 SQL 해시 및 인메모리 검증 통과 여부 */
  sqlOk: boolean;

  /** 압축 Vitest 테스트 통과 여부 */
  testOk: boolean;

  /** 실패한 항목별 압축 사유 목록 (통과 시 빈 배열) */
  details: string[];

  /** 통과 시 1줄 요약 메시지 */
  summary: string;
}
```

### 5.3 `scripts/verify-todo-before-merge.mjs` 확장 규칙 (`evaluateTodoBeforeMerge`)
| 감지 명령어 | 적용 조건 | 실행 검증 항목 |
| :--- | :--- | :--- |
| `gh pr create` + `gh pr merge` / `git merge` 동시 실행 | 항상 | 즉시 `deny` (PR 생성·머지 분리 원칙) |
| `git push` | 현재 브랜치가 `main` 또는 `master`일 때 | 즉시 `deny` (`main` 직접 푸시 차단) |
| `git push` (일반 푸시, `--no-verify` 미포함) | 작업 브랜치 | `PreToolUse`에서는 중복 테스트 없이 `allow` → 실제 테스트(`test:compact`)는 **`lefthook pre-push` 1회 실행**으로 일원화 |
| `git push --no-verify` (또는 `-n`) | 작업 브랜치, `currentStep >= 4`이고 `isDocsOnly !== true`일 때 | `lefthook` 우회 방어를 위해 `verify-quality-gate` 직접 실행 (`Biome` + `SQL` + `test:compact`), 실패 시 압축 에러만 담아 `deny` |
| `git push --no-verify` (또는 `-n`) | 작업 브랜치, `currentStep <= 3` 또는 `isDocsOnly === true`일 때 | `main` 브랜치만 아니면 허용 (설계/TDD Red 단계 중간 백업 푸시 허용) |
| `gh pr create` | `isDocsOnly === true`일 때 | `Biome` 검사만 수행 (코드·테스트 변경 없는 설계 전용 PR) |
| `gh pr create` | `isDocsOnly !== true`일 때 | 단계와 무관하게 `verify-quality-gate` 전체(`Biome` + `SQL` + `test:compact`) 통과 필수 (통과 시 `{"decision": "allow"}`만 반환해 추가 토큰 `0`) |
| `git merge` / `gh pr merge` | 항상 | 워킹 트리 미커밋 `0건` + 루트 `todo.md` 및(앱 스코프 시) `apps/<앱>/docs/todo.md` 커밋 완료 검증 |

---

## 6. [조건부 A] 프론트엔드 및 MFE 연동 설계
- **적용 여부**: `N/A (해당 없음)` — 루트 AI 하네스 및 Git 훅 스크립트 개편 작업입니다.

---

## 7. [조건부 B] 백엔드 API 및 DB 3종 SQL 설계
- **적용 여부**: `N/A (해당 없음)` — 백엔드 API 및 SQL 파일 변경 없음 (`verify-sql-sync.mjs` 검증 연동만 유지).
