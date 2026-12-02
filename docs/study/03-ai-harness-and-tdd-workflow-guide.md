# 📙 Study 03. 프로젝트 전반적인 TDD 워크플로우 및 AI 하네스(Hook & Rule) 학습 가이드

> **문서 목적**: 우리 프로젝트가 어떤 순서와 규칙으로 개발되는지(**5단계 TDD 워크플로우**), 그리고 AI 에이전트가 실수하거나 규칙을 건너뛰지 않도록 어떻게 **하네스(`GEMINI.md`, `.agents/hooks.json`, `lefthook.yml`)**로 제어하는지 그 전체 동작 원리를 정리한 학습 노트입니다.

---

## 1. 한눈에 보는 전체 5단계 TDD 개발 워크플로우

모든 기능 개발과 데이터베이스 작업은 예외 없이 아래 **1단계 ~ 5단계** 사이클로 진행됩니다.

```mermaid
flowchart TD
    S1["1단계: 브랜치 선생성·전환 & 스코프 잠금 후 기획·설계서 작성<br/>- main에서 먼저 작업 브랜치 생성·전환 및 .agents/active-scope.json 설정<br/>- 루트 todo.md, service-registry.md, 앱 docs/todo.md 확인 및 Context7 조회<br/>- features/YYYYMMDD-작업명/01-plan-and-design.md 작성"]
    S2["2단계: TDD 명세서 작성 및 사용자 구현 승인 게이트<br/>- features/YYYYMMDD-작업명/02-tdd-spec.md 작성<br/>- 사용자 구현 승인 전까지 본 코드 작성 금지"]
    S3["3단계: 실패하는 테스트 코드 먼저 작성 (Red)<br/>- 승인된 02-tdd-spec.md 기반으로 Vitest 테스트 작성<br/>- 테스트 실행 후 의도된 실패(Red) 확인"]
    S4["4단계: 본 코드 및 3종 SQL 구현 (Green & Refactor)<br/>- 테스트를 통과(Green)하는 코드 및 SQL 구현<br/>- 6대 주석 원칙 준수 & PostToolUse 훅으로 Biome 자동 포맷팅"]
    S5A["5단계-A: 심층 코드 리뷰 및 PR 초안 보고<br/>- 03-code-review.md 작성 및 PR 초안·커밋 메시지 보고<br/>- ⚠️ 머지 동시 요청 금지 (오직 'PR 생성 승인'만 요청)"]
    S5B["5단계-B: 커밋·푸시 및 PR 생성 후 즉시 정지 (STOP)<br/>- gh pr create 실행까지만 수행 후 반드시 턴 종료<br/>- 사용자가 GitHub에서 PR을 직접 확인하고 머지 여부를 결정할 때까지 대기"]
    S5C["5단계-C: 별도 머지 승인 후 TODO·레지스트리 커밋 및 머지<br/>- 별도 머지 승인 직후 todo.md, 앱 docs/todo.md, service-registry.md 커밋·푸시<br/>- gh pr merge 실행 후 로컬 main 브랜치 동기화"]

    S1 --> S2 --> S3 --> S4 --> S5A --> S5B --> S5C
```

### 단계별 핵심 체크포인트
1. **왜 1단계 문서 작성 전에 반드시 작업 브랜치를 먼저 만들고 스코프를 잠그나요 (`Branch & Scope Lock`)?**
   - 설계서(`01`)나 TDD 명세서(`02`)를 `main` 브랜치 위에서 작성하면 `main` 워킹 트리가 오염되거나 브랜치 분기 시점이 꼬이게 됩니다.
   - 따라서 **새 작업을 시작할 때는 어떤 파일도 수정하기 전에 반드시 `main`에서 작업 브랜치를 먼저 생성·전환하고 `.agents/active-scope.json`을 설정**합니다. 만약 실수로 `main` 브랜치 위에서 파일 생성·수정을 시도하면 `verify-scope.mjs` 훅이 즉시 차단합니다.
2. **왜 5단계를 `PR 생성 후 정지(5-B)`와 `별도 승인 후 머지(5-C)`로 엄격히 분리하나요?**
   - 에이전트가 PR 생성과 머지를 한 번에 묶어서 실행해 버리면, 승인자(사용자)가 GitHub PR 화면에서 전체 변경분(Diff)과 리뷰 문서를 직접 검토하고 반려·보완을 지시할 기회가 사라집니다.
   - 따라서 **5단계-B에서는 반드시 `gh pr create`(PR 생성)까지만 수행하고 즉시 턴을 종료**하며, `verify-todo-before-merge.mjs` 훅이 `gh pr create`와 `gh pr merge`를 한 명령줄에 묶어 실행하는 시도를 기계적으로 차단합니다.
   - 이후 사용자가 PR을 검토하고 **별도로 머지를 승인했을 때(`5단계-C`)에만** 루트 `todo.md`, 앱 `docs/todo.md`, `docs/service-registry.md`를 업데이트해 먼저 커밋·푸시한 뒤 실제 머지를 수행합니다.

---

## 2. 규칙을 기계적으로 강제하는 AI 하네스(Harness) 3계층 구조

사람이나 AI가 기억력에만 의존해 컨벤션을 지키려 하면 대화가 길어질수록 규칙을 잊어버리기 쉽습니다. 이를 방지하기 위해 **3계층 방어선**을 구축합니다.

| 계층 | 구성 파일 | 동작 주체 | 핵심 역할 |
| :---: | :--- | :---: | :--- |
| **계층 1**<br>*(헌법 및 지침)* | `GEMINI.md`<br>`docs/templates/*.template.md` | AI 에이전트 | 세션 시작 시 항상 로드되는 최상위 규칙 (5단계 TDD 절차, `root` 공통 설계 항목 참조 원칙, 한국어 가독성 원칙, 6대 주석 원칙, 5종 템플릿 참조 지시) |
| **계층 2**<br>*(에이전트 라이프사이클 훅)* | `.agents/hooks.json`<br>`.agents/active-scope.json`<br>`scripts/*.mjs` | Antigravity CLI 훅 엔진 | 에이전트가 도구를 쓰거나 턴을 시작·종료할 때 Node.js 스크립트가 개입해 **TODO 주입, 타 서비스 수정 차단, 자동 포맷팅, 머지 전 TODO 갱신 검증** 수행 |
| **계층 3**<br>*(Git 로컬 저장소 훅)* | `lefthook.yml` | Git (`pre-commit`, `pre-push`) | 커밋 직전 `Biome`·`SQL` 빠른 검사, 푸시 직전 `Biome`·`SQL`·압축 `Vitest`(`run-tests-compact.mjs`) 통과 여부 최종 검증 및 `main` 직접 푸시 차단 |

---

## 3. 에이전트 라이프사이클 4대 훅(`.agents/hooks.json`) 및 3단 품질 게이트 동작 원리

### 3.1 `SessionStart` & `PreInvocation` — 컨텍스트 자동 주입 (`inject-context.mjs`)
* **언제 실행되나요?**: AI CLI를 처음 켰을 때(`SessionStart`) 또는 매 대화 턴마다 모델이 응답을 생성하기 직전(`PreInvocation`)에 실행됩니다.
* **무엇을 하나요?**:
  - 루트 `todo.md`와 현재 활성화된 앱의 `apps/<서비스>/docs/todo.md`, 그리고 `.agents/active-scope.json` 상태를 읽어들여 에이전트에게 자동으로 주입(`injectSteps`)합니다.
  - 3~4단계에서는 에이전트가 테스트 통과 여부를 확인할 때 `pnpm test:compact`를 우선 실행하도록 안내해 컨텍스트 토큰 소비를 줄입니다.

### 3.2 `PreToolUse` — 작업 스코프 격리 & 푸시/PR/머지 3단 게이트 (`verify-scope.mjs` / `verify-todo-before-merge.mjs` / `verify-quality-gate.mjs`)
* **언제 실행되나요?**: 에이전트가 파일 생성·수정 도구(`write_file`, `edit_file`)나 터미널 명령 도구(`run_command`)를 실행하기 **바로 직전**에 실행됩니다.
* **핵심 동작 1 — `main` 직접 수정 차단 및 물리적 멀티레포 스코프 격리 (`verify-scope.mjs`)**:
  - 현재 체크아웃된 Git 브랜치가 `main` 또는 `master`일 경우, 문서를 포함한 모든 파일 생성·수정을 즉시 **`"decision": "deny"`(차단)**하여 작업 브랜치 선생성을 강제합니다.
  - 또한 `.agents/active-scope.json`에 설정된 서비스가 `products`(`apps/remote-products`)인데, 에이전트가 실수로 `apps/remote-cart`나 `apps/host-vite`의 파일을 수정하려 하면 즉시 차단합니다.
  - **전역 예외 허용 (`Global Whitelist`)**: 단, 작업 브랜치 위에서는 전체 워크플로우나 프로젝트 공통 설정에 해당하는 파일들(`todo.md`, `GEMINI.md`, `docs/**`, `.agents/**`, `scripts/**`, 루트 `package.json`, `biome.json`, `turbo.json`, `lefthook.yml`, `tsconfig.base.json` 등)을 언제든 수정할 수 있도록 허용합니다.
* **핵심 동작 2 — 푸시·PR 생성·머지 통합 명령 게이트 (`verify-todo-before-merge.mjs` + `verify-quality-gate.mjs`)**:
  - **PR 생성·머지 동시 실행 차단**: 에이전트가 한 명령줄에서 `gh pr create`와 `gh pr merge`(`git merge`)를 동시에 실행하려 하면 **즉시 차단**합니다.
  - **`git push` 게이트 (중복 테스트 제거)**: `main`/`master` 직접 푸시는 즉시 차단하고, 일반 작업 브랜치 푸시는 `lefthook pre-push`(`run-tests-compact.mjs`) 1회 실행에 위임해 테스트가 2번 돌아가는 중복을 막습니다. 단, 4~5단계 코드 브랜치에서 `--no-verify`로 `lefthook`을 우회하려 하면 `verify-quality-gate.mjs`를 직접 강제합니다.
  - **`gh pr create` 품질 게이트**: PR 생성 직전에 `Biome` · 3종 `SQL` · 압축 `Vitest`(`run-tests-compact.mjs`) 통과를 강제합니다(`isDocsOnly: true` 브랜치는 `Biome`만 확인). 통과 시 `{"decision": "allow"}`만 반환해 추가 토큰을 쓰지 않으며, 실패 시 실패 항목·에러 핵심만 압축 전달합니다.
  - **머지 직전 TODO 검증**: 별도 머지 승인 후 머지 명령을 실행할 때 워킹 트리에 미커밋 파일이 없는지 확인하고, 현재 브랜치 커밋 내역에 루트 `todo.md` 및 해당 서비스의 `docs/todo.md` 업데이트가 반영되어 있는지 검증합니다.

### 3.3 `PostToolUse` — 파일 저장 직후 자동 포맷팅 (`auto-format.mjs`)
* **언제 실행되나요?**: 에이전트가 `write_file`이나 `edit_file`로 코드 파일을 생성·수정한 **직후**에 실행됩니다.
* **무엇을 하나요?**: 수정된 파일에 대해 즉시 `pnpm biome check --write`를 실행하여 들여쓰기, 따옴표, Import 정렬, 그리고 줄바꿈(`LF`)을 자동으로 맞춥니다.

### 3.4 토큰 절약형 테스트 실행 래퍼 (`run-tests-compact.mjs`)와 매 응답 `Stop` 훅 제거 이유
* **왜 매 응답(`Stop`) 훅을 제거했나요?**:
  - 매 응답마다 워크스페이스 전체 `pnpm test`를 실행하면 단순 질문·리뷰 대화에서도 매 턴 ~20초가 지연되고, 활성 스코프 밖의 타 앱이 실패할 경우 스코프 격리 때문에 고치지 못한 채 무한 재호출(데드락)에 빠지는 문제가 있습니다.
  - 품질 검증 시점을 **커밋 전(빠른 `Biome`/`SQL`) → 푸시·PR 생성 전(전체 `Biome`/`SQL`/`test:compact`) → 머지 전(미커밋 0건 + TODO 커밋 확인)** 3단 게이트로 일원화해 속도와 안정성을 모두 확보했습니다.
* **사용자 확인용(`pnpm test`) vs 워크플로우용(`pnpm test:compact`) 분리**:
  - 사람이 터미널에서 자세히 확인할 때는 기존 `pnpm test`(`vitest run`)를 그대로 사용하고,
  - 에이전트와 `lefthook pre-push`는 `pnpm test:compact`(`node scripts/run-tests-compact.mjs`)를 사용해 **전체 성공 시 1줄 요약(`PASS | 2 files, 23 tests, 0 failed`)**, **실패 시 실패한 파일·테스트·에러 핵심만** 출력해 토큰을 절약합니다.

---

## 4. [심화 학습] 실제 상용 서비스에서 물리적 멀티레포로 쪼갤 때 AI 문서·하네스 자동 동기화 방법

학습 단계에서는 한 폴더 안에서 논리적 멀티레포(앱 간 코드 참조 0% + 스코프 훅 격리)로 실습하지만, 실제 회사에서 각 앱을 **별도의 Git 레포지토리(물리적 멀티레포)**로 분리했을 때는 공통 하네스(`GEMINI.md`, `hooks.json`, `docs/templates/`)를 어떻게 동기화할까요?

### 가장 실무적인 해법: `SessionStart` 훅을 이용한 중앙 거버넌스 레포 버전 체크 및 자동 동기화
1. **중앙 거버넌스 레포지토리(`mfe-governance-repo`) 운영**:
   - 전사 공통 워크플로우 문서, 5종 표준 템플릿(`docs/templates/`), `biome.json`, 훅 스크립트(`scripts/*.mjs`), 그리고 현재 규약 버전이 적힌 `harness-version.json`을 중앙 레포 한 곳에서만 관리합니다.
2. **각 마이크로 앱 레포에서 AI CLI 실행 시 자동 버전 비교 (`SessionStart` 훅)**:
   - 개발자가 `remote-cart` 레포에서 AI CLI를 실행하는 순간, `.agents/hooks.json`의 `SessionStart`에 연결된 동기화 스크립트(`sync-harness.mjs` 또는 배치 파일)가 자동으로 실행됩니다.
   - 스크립트가 중앙 거버넌스 레포의 최신 버전과 내 로컬 레포의 `.agents/harness-version.json` 버전을 비교합니다.
3. **버전이 다를 경우 자동 업데이트 수행**:
   - 버전이 다르면 스크립트가 자동으로 중앙 거버넌스 레포를 `git pull`(또는 아카이브 다운로드)하여 로컬의 `GEMINI.md`, `.agents/`, `docs/templates/`를 최신 버전으로 덮어씁니다.
   - 이어서 에이전트 시작 컨텍스트에 *"공통 AI 워크플로우 및 문서 템플릿이 최신 버전으로 자동 동기화되었습니다"*라고 알려주므로, 레포지토리가 수십 개로 나뉘어 있어도 모든 팀과 에이전트가 항상 100% 동일한 최신 규칙과 템플릿으로 일할 수 있습니다.
