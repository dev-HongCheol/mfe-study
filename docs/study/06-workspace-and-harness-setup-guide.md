# 🛠️ 06. 루트 워크스페이스 및 AI 하네스 초기 세팅 A-to-Z 가이드 (`06-workspace-and-harness-setup-guide.md`)

> **문서 목적**: 빈 폴더에서 시작하여 이 MFE 스터디 프로젝트의 **루트 워크스페이스(`Phase 0`)와 AI 하네스·Git 훅·GitHub PR 환경**을 어떻게 구축했는지, 실제로 사용한 명령어와 각 설정 파일의 핵심 옵션을 빠짐없이 기록한 **실습·재현 교본**입니다.  
> 나중에 새로운 프로젝트를 세팅하거나 각 설정의 이유를 복기할 때 이 문서를 위에서 아래로 그대로 따라가면 동일하게 구축할 수 있습니다.

---

## 🧭 전체 초기 세팅 흐름도

```mermaid
flowchart TD
  S1["Step 1. 런타임 & 패키지 매니저 준비 (Node 22 + Corepack pnpm)"] --> S2["Step 2. Git 초기화 & 줄바꿈(LF)/인코딩 통일 (.gitattributes, .editorconfig)"]
  S2 --> S3["Step 3. 워크스페이스 & 싱글톤 카탈로그 세팅 (package.json, pnpm-workspace.yaml, turbo.json)"]
  S3 --> S4["Step 4. 타입·린트·테스트 도구 세팅 (tsconfig.base.json, biome.json, vitest.config.ts)"]
  S4 --> S5["Step 5. Git 훅 자동화 세팅 (lefthook.yml + lefthook install)"]
  S5 --> S6["Step 6. Antigravity AI 하네스 세팅 (.agents/hooks.json + scripts/*.mjs)"]
  S6 --> S7["Step 7. GitHub 원격 저장소 생성 & PR 워크플로우 (gh CLI)"]
```

---

## 1. 사전 런타임 및 패키지 매니저 세팅 (`Node.js 22` & `Corepack pnpm`)

### 1.1 왜 Node.js `v22.x`와 `pnpm`을 사용하는가?
- **Node.js `v22.12.0+` (권장 `v22.17.0+`)**: 백엔드(`apps/api-server`)에서 무거운 C++ 네이티브 빌드 도구(`node-gyp`, Visual Studio Build Tools)가 필요한 `better-sqlite3` 대신, **Node.js 공식 내장 모듈인 `node:sqlite`(`DatabaseSync`)**를 설치 없이 즉시 사용하기 위함입니다.
- **`pnpm@9.15.5`**: 심볼릭 링크 기반의 빠른 설치 속도와 **`catalog:`(중앙 버전 카탈로그)** 기능을 통해 모든 마이크로 앱의 `react`, `react-dom`, `@tanstack/react-query` 버전을 한 곳에서 고정하기 위함입니다.

### 1.2 실행한 세팅 명령어 (PowerShell)
```powershell
# 1. Node.js 버전 확인 (v22.12.0 이상 필수)
node -v

# 2. Corepack 활성화 (Node.js에 내장된 패키지 매니저 버전 관리자)
corepack enable

# 3. pnpm 9.15.5 버전 다운로드 및 즉시 활성화
corepack prepare pnpm@9.15.5 --activate

# 4. 활성화된 pnpm 버전 확인
pnpm -v
```

> **💡 트러블슈팅 메모 (`Cannot find module '.../corepack/v1/pnpm/.../pnpm.cjs'`)**:  
> Windows 환경에서 로컬 Corepack 캐시에 존재하지 않는 버전이 호출되어 에러가 날 때는 위와 같이 `corepack prepare pnpm@9.15.5 --activate`를 실행하고, 루트 [`package.json`](../../package.json)에 `"packageManager": "pnpm@9.15.5"`를 명시하면 해결됩니다.

---

## 2. Git 저장소 초기화 및 OS 간 줄바꿈(`LF`)·인코딩 통일 세팅

Windows(`CRLF`, `\r\n`)와 macOS/Linux(`LF`, `\n`) 환경 차이로 인해 포맷터(`Biome`)나 해시 검증 스크립트가 오작동하는 것을 원천 차단하기 위해 **Git 초기화 직후 3대 환경 파일**을 가장 먼저 생성합니다.

### 2.1 실행한 명령어
```powershell
# 기본 브랜치 이름을 main으로 지정하여 Git 저장소 초기화
git init -b main
```

### 2.2 생성한 3대 환경 설정 파일과 핵심 옵션 의미

| 파일명 | 핵심 설정 내용 | 왜 이 설정이 필요한가? |
| :--- | :--- | :--- |
| [`.gitattributes`](../../.gitattributes) | `* text=auto eol=lf` | Windows에서 작업하더라도 워킹 트리와 Git 저장소 모두 줄바꿈을 무조건 **`LF(\n)`**로 고정합니다. 특히 SQL 파일 해시(`SHA-256`) 비교 시 OS별 줄바꿈 차이로 해시가 깨지는 현상을 막아줍니다. |
| [`.editorconfig`](../../.editorconfig) | `charset = utf-8`<br>`end_of_line = lf`<br>`indent_size = 2` | 에디터(VS Code, Cursor, Antigravity 등)에서 새 파일을 생성하고 저장할 때 처음부터 `UTF-8` 인코딩과 `LF` 줄바꿈으로 저장되도록 강제합니다. |
| [`.gitignore`](../../.gitignore) | `node_modules/`<br>`dist/`<br>`*.db`<br>`temp/` | 빌드 산출물, SQLite 로컬 DB 파일(`*.db`), 그리고 전체 구축 완료 후 삭제할 초기 참조 문서 폴더(`temp/`)가 Git에 커밋되지 않도록 차단합니다. |

---

## 3. 워크스페이스 및 `pnpm catalog:` 싱글톤 버전 중앙 통제 세팅

### 3.1 [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) 작성 (`catalog:` 기능 활용)
MFE 환경에서 호스트와 리모트 앱의 `react`나 `@tanstack/react-query` 버전이 서로 다르면 런타임에 **싱글톤 협상 실패 또는 다중 인스턴스 로드(`Invalid Hook Call`)**가 발생합니다. 이를 방지하기 위해 루트 `pnpm-workspace.yaml`의 `catalog:`에는 **2개 이상의 앱이 실제로 공유하는 패키지**만 중앙 정의합니다.
- **단일 앱 전용 패키지 제외 원칙**: 백엔드(`apps/api-server`) 전용인 `express`, `cors`, `supertest`와 원격 공통 UI(`apps/remote-shared`) 내부에만 캡슐화되어 타 앱이 직접 import하지 않는 `@ark-ui/react`, `clsx`는 루트 공용 카탈로그에 넣지 않고 해당 앱의 `package.json`에서 개별 관리합니다.

```yaml
packages:
  - "apps/*"

catalog:
  # 1. MFE 런타임 싱글톤 필수 고정 패키지 (Host & Remote 전체 공유)
  react: ^19.1.0
  react-dom: ^19.1.0
  "@types/react": ^19.1.2
  "@types/react-dom": ^19.1.2
  "@tanstack/react-query": ^5.74.4

  # 2. 다중 앱 공통 표준 라이브러리 (스키마 검증 · 폼 · HTTP · 날짜 · 범용 유틸리티)
  zod: ^3.24.3
  react-hook-form: ^7.56.1
  "@hookform/resolvers": ^5.0.1
  ky: ^1.8.1
  date-fns: ^4.1.0
  es-toolkit: ^1.34.0

  # 3. 워크스페이스 공통 테스트 및 타입스크립트 도구
  vitest: ^4.0.0
  typescript: ^5.7.3
  msw: ^2.7.0
  "@testing-library/react": ^16.2.0
  "@testing-library/jest-dom": ^6.6.3
  "@testing-library/user-event": ^14.6.1
  jsdom: ^26.0.0
```
- **하위 앱 및 루트에서 사용하는 법**: 루트 `package.json` 및 각 앱(`apps/*/package.json`)에서는 버전 숫자 대신 `"typescript": "catalog:"`, `"react": "catalog:"`라고만 적으면 루트 카탈로그의 버전이 자동으로 주입됩니다.

### 3.2 루트 [`package.json`](../../package.json) 및 [`turbo.json`](../../turbo.json) 구성
- **루트 `package.json` 주요 스크립트** (크로스 플랫폼 호환을 위해 `&&` 체이닝 미사용):
  - `pnpm dev` / `pnpm dev:menu`: `node scripts/dev-menu.mjs` (대화형 프리셋 메뉴로 서비스 세트를 선택해 `turbo run dev --filter` TUI 모드로 기동)
  - `pnpm dev:products` / `pnpm dev:cart` / `pnpm dev:shared` / `pnpm dev:api`: 해당 서비스와 필수 런타임 의존성 앱 세트를 즉시 TUI 모드로 기동
  - `pnpm dev:all`: `turbo run dev` (전체 마이크로 서비스 일괄 동시 기동)
  - `pnpm build`: `turbo run build` (전체 앱 캐시 기반 병렬 빌드)
  - `pnpm test`: `vitest run` (루트 `vitest.config.ts`에 등록된 하네스 테스트 + 전체 구현 앱 단위·통합 테스트 일괄 실행)
  - `pnpm test:apps`: `turbo run test` (Turborepo 오케스트레이션 기반 하위 마이크로 앱별 테스트 실행)
  - `pnpm typecheck`: `tsc --noEmit -p tsconfig.base.json` (루트 타입 검사)
  - `pnpm typecheck:apps`: `turbo run typecheck` (하위 마이크로 앱 전체 타입 검사)
  - `pnpm check`: `biome check .` (전체 코드 린트·포맷 검사)
  - `pnpm check:write`: `biome check --write .` (린트·포맷 자동 수정)
  - `pnpm sql:verify` / `pnpm sql:update`: `node scripts/verify-sql-sync.mjs` (백엔드 3종 SQL 해시 및 순차 실행 검증/갱신)
  - `pnpm smoke:phase1`: `node scripts/verify-mfe-smoke.mjs` (실제 6개 서버 기동 후 Module Federation 런타임 연결 검증)
- **[`turbo.json`](../../turbo.json) 주의사항 및 대화형 TUI 로그 확인법**:
  - `Turborepo v2`부터는 구버전의 `"pipeline"` 키 대신 반드시 **`"tasks"`** 키(`build`, `dev`, `test`, `check`, `typecheck`)를 사용해야 합니다.
  - `dev` 태스크는 개발 서버가 종료되지 않고 계속 떠 있어야 하므로 `"cache": false, "persistent": true` 옵션을 필수로 줍니다.
  - `"ui": "tui"` 옵션이 활성화되어 있으므로, 루트에서 `pnpm dev`(프리셋 선택) 또는 `pnpm dev:all`을 실행하면 일반 터미널처럼 여러 서비스의 로그가 뒤섞이지 않고 **대화형 대시보드(TUI)**가 열립니다. 키보드 방향키(`↑`/`↓`)로 원하는 서비스(`api-server`, `remote-shared`, `remote-products` 등)를 선택해 **해당 앱의 로그만 독립적으로 확인**할 수 있으며, `r` 키로 선택한 서비스만 즉시 재시작할 수 있습니다.

### 3.3 패키지 설치 실행 명령어
```powershell
pnpm install
```

### 3.4 `pnpm` ↔ `Turborepo` ↔ `Vite / Rspack (+ Module Federation)` 3계층 관계도 및 역할 분담

세 도구는 서로 대체하는 관계가 아니라 **① 패키지 설치(`pnpm`) → ② 다중 서비스 명령 지휘·캐싱(`Turborepo`) → ③ 개별 앱 번들링·페더레이션(`Vite` / `Rspack`)**의 **수직적 3계층 파이프라인**으로 협력합니다.

```mermaid
flowchart TD
  subgraph L1["1계층: 패키지 매니저 (pnpm + pnpm-workspace.yaml)"]
    PNPM["📦 pnpm\n- catalog: 중앙 버전 해석 및 패키지 설치\n- node_modules 심볼릭 링크 구성"]
  end

  subgraph L2["2계층: 태스크 오케스트레이터 (Turborepo + turbo.json)"]
    TURBO["⚡ Turborepo (turbo run dev / build / test)\n- 6개 마이크로 서비스 병렬 실행 지휘\n- 파일 해시 기반 빌드 및 테스트 결과 캐싱"]
  end

  subgraph L3["3계층: 개별 앱 번들러 & 런타임 (Vite / Rspack / Node)"]
    VITE["⚡ Vite + @module-federation/vite\n(host-vite:3000, products:3002, shared:3004)\n- 코드 번들링 및 remoteEntry.js 생성"]
    RSPACK["🦀 Rspack + @module-federation/rsbuild-plugin\n(host-rspack:3001, cart:3003)\n- Rust 고속 번들링 및 MF 컨테이너 생성"]
    API["🗄️ Node.js + Express + node:sqlite\n(api-server:4000)"]
  end

  PNPM -->|"1. 의존성 설치 완료\n(node_modules 연결)"| TURBO
  TURBO -->|"2. 각 앱의 package.json\nscripts 병렬 호출"| VITE
  TURBO -->|"2. 각 앱의 package.json\nscripts 병렬 호출"| RSPACK
  TURBO -->|"2. 각 앱의 package.json\nscripts 병렬 호출"| API
```

| 계층 | 도구 | 핵심 참조 파일 | 비유 및 아키텍처 역할 |
| :---: | :--- | :--- | :--- |
| **1계층**<br>(설치·버전 관리) | **`pnpm`** | `pnpm-workspace.yaml`<br>`apps/*/package.json` | **"자재 창고 관리자"** — `catalog:`에 정의된 버전을 해석해 각 앱의 `node_modules`에 패키지를 설치합니다. (코드 컴파일이나 번들링은 전혀 수행하지 않음) |
| **2계층**<br>(다중 앱 지휘·캐싱) | **`Turborepo`** | `turbo.json` | **"오케스트라 지휘자"** — 루트에서 `pnpm build`나 `pnpm dev`를 실행하면 6개 앱의 `package.json` 스크립트를 병렬로 호출하고, 변경이 없는 앱은 캐시로 0.1초 만에 건너뜁니다. |
| **3계층**<br>(번들링·페더레이션) | **`Vite` / `Rspack`** | `vite.config.ts`<br>`rsbuild.config.ts` | **"실제 연주자(컴파일러)"** — 각 앱 내부의 `.ts/.tsx` 코드를 브라우저가 실행할 수 있는 JS/CSS 청크와 Module Federation 컨테이너(`remoteEntry.js`, `mf-manifest.json`)로 변환합니다. |

### 3.5 [핵심 Q&A] 왜 `package.json`에는 `"catalog:"`를 썼는데, `vite.config.ts`의 Module Federation 설정에는 `requiredVersion: '^19.1.0'`을 별도로 다시 적어주나요?

[`apps/remote-shared/package.json`](../../apps/remote-shared/package.json)과 [`apps/remote-shared/vite.config.ts`](../../apps/remote-shared/vite.config.ts)를 비교해 보면 아래와 같이 버전 표기 방식이 다릅니다.

* **`apps/remote-shared/package.json`**: `"react": "catalog:"`, `"@tanstack/react-query": "catalog:"`
* **`apps/remote-shared/vite.config.ts` (`federation.shared`)**: `react: { singleton: true, requiredVersion: '^19.1.0' }`

이렇게 두 곳에서 역할이 나뉘는 이유는 **패키지 매니저(`pnpm`)의 설치 시점**과 **번들러 플러그인(`@module-federation/vite`)의 빌드·런타임 시점**이 서로 다른 메커니즘으로 동작하기 때문입니다.

1. **`"catalog:"`는 오직 `pnpm`만 이해하는 설치 전용 프로토콜입니다**:
   - `pnpm install`을 실행할 때 `pnpm`은 `pnpm-workspace.yaml`의 `catalog:` 섹션을 조회해 실제 버전(`^19.1.0`)을 찾아 설치합니다.
   - 하지만 디스크에 저장된 `apps/remote-shared/package.json` 텍스트 파일 자체에는 여전히 `"react": "catalog:"`라는 문자열이 그대로 남아 있습니다.
2. **`@module-federation/vite` 플러그인은 `pnpm-workspace.yaml`의 `catalog:`를 알지 못합니다**:
   - 번들러의 Module Federation 플러그인에서 `requiredVersion`을 생략하면, 플러그인은 단순히 해당 앱의 `package.json` 파일을 `JSON.parse`로 읽어서 `dependencies.react` 값을 그대로 가져오려 합니다.
   - 이때 `package.json`에 적힌 `"catalog:"` 문자열이 그대로 추출되면, 최종 빌드 산출물(`remoteEntry.js`, `mf-manifest.json`)에 **`requiredVersion: "catalog:"`**라는 잘못된(유효하지 않은 SemVer) 값이 들어가 런타임 싱글톤 버전 협상(Version Negotiation) 시 파싱 에러나 경고가 발생합니다.
3. **결론 (역할의 분리)**:
   - **`package.json`의 `"catalog:"`**: **`pnpm`에게** "모든 마이크로 앱에 동일한 버전의 패키지를 설치하라"고 지시하는 **설치 시점(Install-time) 계약**입니다.
   - **`vite.config.ts`의 `requiredVersion: '^19.1.0'`**: **Module Federation 런타임 컨테이너에게** "브라우저에서 호스트와 리모트가 만나 싱글톤을 공유할 때 이 SemVer 범위를 기준으로 호환성을 검증하라"고 알려주는 **런타임(Runtime) 계약**입니다.

---

## 4. TypeScript · Biome · Vitest 설정 및 실행 명령어

### 4.1 [`tsconfig.base.json`](../../tsconfig.base.json) (공통 TypeScript 설정)
Node.js 백엔드(`apps/api-server`), 루트 스크립트, 프론트엔드 마이크로 앱이 모두 `extends`로 상속받는 순수 베이스 설정입니다.
- **환경 중립성 유지 (`lib: ["ES2022"]`)**: 백엔드 서버 코드가 브라우저 전역 객체(`window`, `document`)나 React `JSX`에 오염되지 않도록 루트 베이스에서는 `"DOM"`과 `"jsx": "react-jsx"`를 제외하고, 프론트엔드 앱(`remote-*`, `host-*`)의 `tsconfig.json`에서만 이를 추가합니다.
- **`"moduleResolution": "bundler"`**: Vite와 Rspack 같은 모던 번들러 환경에 최적화된 모듈 해석 방식을 사용합니다.
- **`"noUncheckedIndexedAccess": true`**: 배열이나 객체를 인덱스로 접근할 때(`items[0]`) 무조건 `T | undefined`로 추론하게 만들어 런타임 `Cannot read properties of undefined` 에러를 컴파일 타임에 방어합니다.
- **`"allowJs": true`**: 루트의 `.mjs` 하네스 스크립트를 `.ts` 테스트 코드에서 import할 때 JSDoc 타입을 인식할 수 있도록 허용합니다.

```powershell
# 루트 TypeScript 타입 체크 실행 명령어 (파일 생성 없이 에러만 검사)
pnpm typecheck
```

### 4.2 [`biome.json`](../../biome.json) (초고속 통합 린터 & 포맷터)
기존의 복잡한 `ESLint + Prettier + eslint-config-prettier` 조합 대신, 설정 파일 1개로 린트와 포맷팅을 수행하는 **Biome**을 사용합니다.
- **`formatter.lineEnding: "lf"`**: 포맷팅 시 줄바꿈을 무조건 `LF`로 맞춥니다.
- **`javascript.formatter.quoteStyle: "single"`**: JS/TS 코드에서는 홑따옴표(`'`)를 기본으로 사용합니다.

```powershell
# 코드 린트 및 포맷 검사 (수정하지 않고 에러 여부만 확인)
pnpm check

# 코드 린트 및 포맷 자동 수정
pnpm check:write
```

### 4.3 [`vitest.config.ts`](../../vitest.config.ts) (단위·통합 테스트 러너)
```powershell
# 전체 테스트 1회 실행 (CI 및 Git 훅용)
pnpm test
```

---

## 5. Git 훅 자동화 세팅 (`Lefthook`)

개발자나 AI 에이전트가 실수로 포맷팅이 깨진 코드나 다른 서비스 폴더를 건드린 코드를 커밋·푸시하지 못하도록 **Lefthook**으로 Git 훅을 자동화했습니다.

### 5.1 [`lefthook.yml`](../../lefthook.yml) 동작 구조
1. **`pre-commit` (`git commit` 실행 직전 순차 작동)**:
   - `biome-format`: 스테이징된 파일(`{staged_files}`)을 자동으로 포맷팅하고 다시 스테이징(`stage_fixed: true`)합니다.
   - `sql-sync`: `apps/api-server/sql/*` 변경 시 `node scripts/verify-sql-sync.mjs`를 실행하여 3종 SQL 해시 및 인메모리 실행 무결성을 검증합니다.
2. **`pre-push` (`git push` 실행 직전 순차 작동)**:
   - `prevent-main-push`: 현재 브랜치가 `main`(또는 `master`)이면 직접 푸시를 즉시 차단합니다.
   - `biome-check` (전체 코드 검사) + `sql-sync-check` (3종 SQL 무결성 검증) + `unit-test` (`pnpm test`)를 순차 실행하여 하나라도 실패하면 원격 푸시를 차단합니다.

### 5.2 실행한 Lefthook 활성화 명령어 (중요!)
`lefthook.yml` 파일만 만든다고 Git 훅이 바로 동작하지 않습니다. 반드시 아래 명령어로 `.git/hooks/` 내부에 훅 실행 파일을 설치해야 합니다.
```powershell
# .git/hooks 폴더에 pre-commit, pre-push 훅 등록
pnpm exec lefthook install
```

---

## 6. Antigravity AI 워크플로우 하네스 세팅 (`.agents/` & `scripts/`)

AI 에이전트가 헌법([`GEMINI.md`](../../GEMINI.md))을 잊어버리지 않고 5단계 TDD와 스코프 격리를 강제 수행하도록 만드는 장치입니다.

### 6.1 구성 파일 요약
1. **[`.agents/active-scope.json`](../../.agents/active-scope.json)**:
   - 현재 작업 중인 스코프(`scope`), 수정이 허용된 서비스 폴더 경로(`path`), 브랜치명(`branch`), 피처 문서 폴더(`featureDir`), 현재 TDD 단계(`currentStep: 1~5`)를 기록하는 상태 잠금 파일입니다.
2. **[`.agents/hooks.json`](../../.agents/hooks.json)**:
   - Antigravity 에이전트의 4대 생명주기(`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`)마다 실행할 Node.js 스크립트를 연결합니다. *(매 응답 `Stop` 훅 대신 푸시·PR 생성 직전 게이트로 통합)*
   - **⚠️ 핵심 주의사항 (상대 경로)**: Antigravity가 `.agents/hooks.json`에 등록된 명령어를 실행할 때 **현재 작업 디렉토리(`CWD`)는 루트가 아니라 `.agents/` 폴더**입니다. 따라서 명령어는 반드시 `"node ../scripts/<스크립트명>.mjs"`처럼 상위 폴더(`../`)를 가리켜야 합니다.
3. **하네스 및 워크스페이스 스크립트 (`scripts/*.mjs`)**:
   - [`inject-context.mjs`](../../scripts/inject-context.mjs): `SessionStart`(`systemMessage`) 및 매 턴 `PreInvocation`(`ephemeralMessage`)에서 현재 스코프, TDD 워크플로우 단계별 가이드 배너(`3~4단계` `pnpm test:compact` 우선 안내 포함), `todo.md` 요약 및 `docs/service-registry.md` 안내를 에이전트에게 자동 주입합니다.
   - [`verify-scope.mjs`](../../scripts/verify-scope.mjs): 파일 수정 도구 호출 전 `main`/`master` 브랜치 직접 파일 수정 차단(`Branch Gate`) 및 허용된 스코프 밖의 타 서비스 경로 수정 차단(`Scope Lock`)을 수행합니다.
   - [`verify-todo-before-merge.mjs`](../../scripts/verify-todo-before-merge.mjs): `gh pr create`와 `gh pr merge`(`git merge`) 동시 실행 차단(`PR Gate`), `main` 직접 푸시 차단(`git push --no-verify` 우회 시 품질 게이트 강제, 일반 푸시는 `lefthook pre-push` 1회 실행에 위임), `gh pr create` 직전 품질 게이트 실행, 그리고 머지 직전 워킹 트리 미커밋 파일 및 루트·앱 `todo.md` 커밋 반영 검증을 수행합니다.
   - [`verify-quality-gate.mjs`](../../scripts/verify-quality-gate.mjs) · [`run-tests-compact.mjs`](../../scripts/run-tests-compact.mjs): `Biome check .`, 3종 `SQL` 동기화, 그리고 토큰 절약형 `Vitest` 래퍼(`pnpm test:compact` — 성공 시 1줄 요약, 실패 시 실패 항목·핵심 에러만 출력)를 실행하는 공통 품질 게이트 모듈입니다.
   - [`auto-format.mjs`](../../scripts/auto-format.mjs): 파일 저장 직후 `Biome` 포맷팅을 자동 실행합니다.
   - [`verify-sql-sync.mjs`](../../scripts/verify-sql-sync.mjs): 백엔드 3종 SQL 파일의 해시 일치 여부와 인메모리 SQLite(`node:sqlite`) 순차 실행(`01 -> 02 -> 03 -> 01 -> 02`) 멱등성 및 `_schema_comments` 등록 여부를 검증합니다.
   - [`harness-utils.mjs`](../../scripts/harness-utils.mjs) · [`dev-menu.mjs`](../../scripts/dev-menu.mjs) · [`verify-mfe-smoke.mjs`](../../scripts/verify-mfe-smoke.mjs): 훅 공통 입출력 유틸리티, `pnpm dev` 대화형 TUI 프리셋 메뉴, 그리고 Phase 1 6개 서버 런타임 연결 스모크 검증 스크립트입니다.

---

## 7. GitHub CLI (`gh`) 원격 저장소 생성 및 PR 워크플로우 명령어

터미널에서 브라우저 이동 없이 GitHub 원격 저장소를 만들고 PR을 생성할 때 사용한 명령어들입니다.

```powershell
# 1. GitHub CLI 로그인 및 권한 상태 확인
gh auth status

# 2. GitHub 공개(Public) 원격 저장소 생성
gh repo create dev-HongCheol/mfe-study --public --description "Micro Frontend (MFE) Polyrepo-ready Architecture & AI Harness TDD Study Testbed"

# 3. 생성된 GitHub 저장소를 로컬 Git의 origin 원격 저장소로 등록
git remote add origin https://github.com/dev-HongCheol/mfe-study.git
git remote -v

# 4. 기본 main 브랜치 및 작업 브랜치를 원격(origin)으로 푸시
git push -u origin main
git push -u origin root/chore/init-workspace-harness

# 5. 작업 브랜치에서 main 브랜치로 향하는 GitHub PR 생성
gh pr create --base main --head root/chore/init-workspace-harness --title "feat(root): Phase 0 루트 워크스페이스 설정 및 AI TDD 하네스 구축" --body-file <PR본문파일경로>
```

---

## 8. [부록] 처음부터 끝까지 순서대로 실행하는 세팅 명령어 치트시트

빈 폴더에서 동일한 루트 환경을 구축할 때 복사해서 순서대로 실행할 수 있는 요약본입니다.

```powershell
# Step 1. Node 22 확인 및 Corepack pnpm 9.15.5 활성화
node -v
corepack enable
corepack prepare pnpm@9.15.5 --activate

# Step 2. Git 초기화 (.gitattributes, .editorconfig, .gitignore 작성 후)
git init -b main

# Step 3. 루트 package.json, pnpm-workspace.yaml, turbo.json 작성 후 의존성 설치
pnpm install

# Step 4. Lefthook Git 훅(.git/hooks) 실제 설치
pnpm exec lefthook install

# Step 5. 코드 포맷·린트·타입·단위 테스트 전체 검증 실행
pnpm check
pnpm typecheck
pnpm test

# Step 6. GitHub 원격 저장소 생성 및 푸시
gh repo create dev-HongCheol/mfe-study --public
git remote add origin https://github.com/dev-HongCheol/mfe-study.git
git push -u origin main
```

---

## 9. 루트 세팅 핵심 개념 및 설계 의도 Q&A

### Q1. `pnpm-workspace.yaml`의 공용 `catalog:`와 "단일 앱 전용 패키지는 각 앱의 `package.json`에서 개별 관리"한다는 것이 무슨 뜻인가요?

우리 워크스페이스에는 루트의 [`package.json`](../../package.json) 외에도 앞으로 생성할 6개의 하위 앱 폴더(`apps/*`)마다 **각자의 `package.json`**이 존재합니다. 이때 패키지의 버전을 선언하는 방식은 **다중 앱 공유 여부**에 따라 2가지로 엄격히 구분합니다.

1. **여러 앱이 다 같이 쓰는 패키지 (`catalog:` 방식)**:
   - `react`, `react-dom`, `@tanstack/react-query`처럼 여러 프론트엔드 앱(`shared`, `products`, `cart`, `host-*`)이 함께 쓰는 패키지는 앱마다 버전이 다르면 MFE 런타임에 충돌이 발생합니다.
   - 따라서 루트 [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml)의 `catalog:`에 버전을 딱 한 번(`react: ^19.1.0`) 적어두고, 각 앱의 `package.json`에서는 버전 숫자 대신 `"catalog:"`라고 적습니다.
   ```json
   // apps/remote-products/package.json (다중 앱 공유 패키지 예시)
   {
     "dependencies": {
       "react": "catalog:",
       "react-dom": "catalog:",
       "@tanstack/react-query": "catalog:"
     }
   }
   ```
2. **오직 한 앱에서만 쓰는 패키지 (개별 `package.json` 직접 관리 방식)**:
   - 백엔드 서버 프레임워크인 `express`, `cors`, `supertest`는 오직 **`apps/api-server` 단 한 곳**에서만 쓰이며, 다른 프론트엔드 앱에서는 절대 쓰이지 않습니다.
   - 마찬가지로 헤드리스 UI인 `@ark-ui/react`와 `clsx`도 아키텍처 원칙상 **`apps/remote-shared` 단 한 곳**에서만 설치해 공통 컴포넌트·레이아웃으로 감싼 뒤 `exposes`(`remote_shared/ui`)로 내보냅니다.
   - 이처럼 특정 단일 앱에만 종속된 패키지는 루트 공용 `catalog:`에 올리지 않고, **그 패키지를 실제로 사용하는 앱의 `package.json` 안에만 직접 버전 숫자를 적어서 격리 관리**합니다.
   ```json
   // apps/api-server/package.json (단일 앱 전용 패키지 예시 — 여기에만 직접 버전을 적음)
   {
     "dependencies": {
       "express": "^5.1.0",
       "cors": "^2.8.5"
     }
   }
   ```

---

### Q2. 왜 루트 `tsconfig.base.json`에서 브라우저용 `"DOM"`과 `"jsx": "react-jsx"`를 제외했나요?

- 루트 [`tsconfig.base.json`](../../tsconfig.base.json)은 프론트엔드 앱(`remote-*`, `host-*`)뿐만 아니라 **Node.js 백엔드 서버(`apps/api-server`)와 루트 CLI 스크립트도 함께 상속(`extends`)받는 최상위 공통 설정**입니다.
- 만약 루트 베이스 설정에 `"lib": ["ES2022", "DOM"]`과 `"jsx": "react-jsx"`를 넣어두면, Node.js 백엔드 서버 코드(`apps/api-server`)에서 실수로 브라우저 전역 객체(`window`, `document`, `localStorage`)를 호출해도 TypeScript 컴파일러가 에러를 잡지 못하는 **환경 오염**이 발생합니다.
- 따라서 루트 `tsconfig.base.json`에는 순수 언어/모듈 엄격성 옵션(`"lib": ["ES2022"]`, `"strict": true`, `"noUncheckedIndexedAccess": true`)만 두고, 브라우저 `"DOM"`과 `"jsx": "react-jsx"`는 프론트엔드 앱들의 `tsconfig.json`에서만 추가합니다.

---

### Q3. `turbo.json`은 무슨 역할이며, `build`의 `"dependsOn": ["^build"]`는 어떤 의존성인가요?

- **Turborepo([`turbo.json`](../../turbo.json))의 역할**: 여러 개의 앱(`apps/*`)이 들어있는 워크스페이스에서 `dev`, `build`, `test` 명령어를 한 번에 병렬로 실행해 주고, 파일 변경이 없으면 이전 빌드 결과를 캐시(기억)해서 즉시 통과시켜 주는 **워크스페이스 태스크 오케스트레이터(실행 관리 도구)**입니다.
- **`"dependsOn": ["^build"]`의 의미**:
  - 앞에 붙은 **`^`(캐럿 기호)**는 **"내 앱이 의존하고 있는 다른 내부 워크스페이스 패키지의 `build`를 먼저 끝낸 다음에 나를 `build`해라"**라는 위상 정렬(Topological Sort) 규칙입니다.
  - 예를 들어 일반 모노레포에서 `A앱`의 `package.json`에 `"B패키지": "workspace:*"`가 선언되어 있다면, 무조건 `B패키지` 빌드가 끝난 뒤에 `A앱` 빌드가 시작됩니다.
  - **우리 MFE 프로젝트에서의 동작 특징**: 우리 프로젝트는 물리적 멀티레포 격리 환경을 구현하기 위해 앱끼리 `package.json`에 로컬 `"workspace:*"` 의존성을 맺지 않고 **런타임(Module Federation)**에 연결합니다. 따라서 `pnpm build` 실행 시 서로 대기하는 앱 없이 **6개 마이크로 서비스가 동시에 병렬로 빌드**됩니다.

---

### Q4. `lefthook.yml`은 기존의 `husky`와 같은 역할의 다른 라이브러리인가요?

- **네, 맞습니다!** 기존에 널리 쓰이던 **`husky` + `lint-staged` 조합을 설정 파일 하나로 대체하는 최신 Git 훅(Git Hook) 관리 도구**입니다.
- **왜 `husky` 대신 `lefthook`을 사용하나요?**
  1. **`lint-staged` 별도 설치 불필요**: 기존에는 Git 훅을 걸기 위해 `husky`를 설치하고, 커밋할 파일(`staged files`)만 추려내기 위해 `lint-staged`까지 따로 설치해 설정 파일을 2개씩 관리해야 했습니다.
  2. **[`lefthook.yml`](../../lefthook.yml) 단일 파일로 통합**: `lefthook`은 자체적으로 `{staged_files}`(스테이징된 파일만 전달)와 `stage_fixed: true`(Biome 포맷팅 수정 후 자동으로 다시 `git add` 반영) 기능을 내장하고 있으며, `pre-push` 단계에서 `main` 브랜치 직접 푸시 차단(`prevent-main-push`), SQL 해시 검증, 단위 테스트 실행까지 파일 하나로 빠르고 깔끔하게 제어합니다.

---

> **📌 향후 서비스별 세팅 명령어 누적 안내**:  
> `Phase 1`부터 진행되는 각 마이크로 서비스(`apps/api-server`, `apps/remote-shared`, `apps/remote-products`, `apps/remote-cart`, `apps/host-vite`, `apps/host-rspack`) 구축 시에도, 각 브랜치에서 사용한 패키지 설치·번들러(Vite / Rspack) 세팅·실행 명령어를 스터디 문서에 동일하게 기록하여 언제든 혼자서도 재현할 수 있도록 관리합니다.

---

## 10. [Step 1.1] 백엔드 API 서버(`apps/api-server`) 및 내장 SQLite 3종 SQL 세팅 가이드

### 10.1 폴더 생성 및 패키지 설치 명령어 (Windows PowerShell & macOS 공통)
```powershell
# 1. api-server 폴더 구조 생성 (PowerShell)
New-Item -ItemType Directory -Force -Path apps/api-server/sql, apps/api-server/src/db, apps/api-server/src/middlewares, apps/api-server/src/modules, apps/api-server/src/__tests__, apps/api-server/docs/features

# 2. apps/api-server/package.json 작성 후 루트에서 의존성 일괄 설치
# (express, cors, supertest, tsx 및 catalog: 연동 zod, vitest, typescript 설치)
pnpm install
```

### 10.2 3종 SQL 해시 동기화 및 DB 관리 명령어
```powershell
# 1. 3종 SQL(01-schema.sql, 02-reset-seed.sql, 03-drop-all.sql) 작성/수정 후 SHA-256 해시(.sql-hashes.json) 갱신
pnpm sql:update

# 2. 3종 SQL 해시 일치 여부 및 node:sqlite(:memory:) 순차 실행(01->02->03->01->02) 무결성 검증
pnpm sql:verify

# 3. 로컬 파일 DB(apps/api-server/mfe_study.db) 수동 제어 명령어
pnpm --filter @mfe-study/api-server db:setup   # 전체 삭제 후 스키마 + 시드 클린 재설치 (03 -> 01 -> 02)
pnpm --filter @mfe-study/api-server db:reset   # 초기 시드 데이터로 리셋 (01 -> 02)
pnpm --filter @mfe-study/api-server db:schema  # 스키마 및 _schema_comments 한글 코멘트 적용 (01)
pnpm --filter @mfe-study/api-server db:drop    # 모든 테이블 및 인덱스 삭제 (03)
```

### 10.3 백엔드 서버 실행 및 TDD 테스트 명령어
```powershell
# 1. 개발 서버 실행 (http://localhost:4000, 파일 변경 감시 모드)
pnpm --filter @mfe-study/api-server dev

# 2. 무서버 메모리 TDD 테스트 (Vitest + Supertest) 및 타입 검사
pnpm --filter @mfe-study/api-server test
pnpm --filter @mfe-study/api-server typecheck
```

---

## 11. [Step 1.2 & 1.3] 원격 앱(`remote-shared`, `remote-products`) 세팅 및 `Module Federation DevTools` 디버깅 가이드

### 11.1 원격 공통 모듈(`apps/remote-shared`, Port `3004`) 및 상품 리모트(`apps/remote-products`, Port `3002`) 실행·검증 명령어
```powershell
# 1. remote-shared (Port 3004 | Ark UI 캡슐화 컴포넌트·테마·유틸리티 공급자)
pnpm --filter @mfe-study/remote-shared dev
pnpm --filter @mfe-study/remote-shared test
pnpm --filter @mfe-study/remote-shared typecheck
pnpm --filter @mfe-study/remote-shared build

# 2. remote-products (Port 3002 | 상품 카탈로그 리모트 앱)
# - Vitest 단위·통합 테스트는 msw/node(setupServer)와 로컬 스텁(src/testing/stubs/)으로 3004/4000 서버 없이 100% 독립 실행됩니다.
pnpm --filter @mfe-study/remote-products test
pnpm --filter @mfe-study/remote-products typecheck
pnpm --filter @mfe-study/remote-products build

# 3. 브라우저 단독 쇼케이스(http://localhost:3002) 확인 시
# - Module Federation 런타임이 http://localhost:3004/mf-manifest.json을 실시간 fetch하므로
#   루트 대화형 메뉴(pnpm dev) 또는 상품 리모트 전용 세트(pnpm dev:products)로 TUI 통합 실행합니다.
pnpm dev:products
# 또는 대화형 프리셋 메뉴에서 선택 실행: pnpm dev
```

### 11.2 공식 `Module Federation DevTools` Chrome 확장 프로그램 설치 및 실무 활용법
우리 프로젝트의 Vite 및 Rspack 리모트/호스트 앱은 **Module Federation 2.0 (`@module-federation/vite` & `@module-federation/rsbuild-plugin`)**을 통해 `mf-manifest.json`을 자동 생성하므로 공식 브라우저 개발자 도구와 100% 연동됩니다.

1. **공식 Chrome 확장 프로그램 설치**:
   - **[Module Federation DevTools (Chrome 웹 스토어)](https://chromewebstore.google.com/detail/module-federation/aeoilchhomapofiopejjlecddfldpeom)** 에 접속하여 브라우저에 확장 프로그램을 설치합니다.
2. **주요 실무 디버깅 및 프록시 기능 (`F12` → `Module Federation` 탭)**:
   - **Live Module Proxying (URL 오버라이드)**:
     - 실무에서 다수의 마이크로 앱이 개발 CDN 서버에 배포되어 있을 때, 내 로컬 PC에서는 작업 중인 특정 리모트(예: `remote-products`, `3002`)만 띄운 뒤 DevTools 패널에서 해당 모듈의 매니페스트 URL만 `http://localhost:3002/mf-manifest.json`으로 즉시 오버라이드하여 테스트합니다.
   - **Shared Dependencies (싱글톤 협상 검증)**:
     - `react`, `react-dom`, `@tanstack/react-query`가 호스트와 리모트 간에 단 하나의 싱글톤 인스턴스로 공유되고 있는지, 버전 불일치 경고가 없는지 실시간으로 확인합니다.
   - **Dependency Graph & Loading Trace**:
     - 현재 페이지에 마운트된 호스트-리모트 간 노출 모듈(`exposes`) 소비 구조와 네트워크 로딩 상태를 시각적으로 점검합니다.

---

## 12. [Step 1.4] 장바구니 원격 앱(`apps/remote-cart`, `Rsbuild / Rspack`, `Port 3003`) 세팅 가이드

프로젝트 최초의 **`Rsbuild (Rspack)` + `@module-federation/rsbuild-plugin`** 기반 마이크로 앱 세팅 및 실행 명령어입니다.

### 12.1 초기 세팅 참고 (CLI 스캐폴딩 vs 워크스페이스 직접 구성)
```powershell
# [참고] 독립 프로젝트에서 Rsbuild 앱 기본 뼈대를 CLI로 생성할 때
pnpm create rsbuild@latest remote-cart --template react-ts

# 본 워크스페이스에서는 pnpm catalog:, tsconfig.base.json 상속, 전역 CSS 오염 방지를 위해
# apps/remote-cart/package.json 및 rsbuild.config.ts 작성 후 루트에서 의존성 일괄 설치:
pnpm install
```
- **핵심 패키지 및 버전 정합성**: `@rsbuild/core`, `@rsbuild/plugin-react`, `@module-federation/rsbuild-plugin@^2.9.3` (`Rsbuild v1.7+` 호환 안정판)
- **이종 번들러(`Rspack` ↔ `Vite`) 핵심 설정 (`apps/remote-cart/rsbuild.config.ts`)**:
  - `server: { port: 3003, strictPort: true, cors: { origin: '*' } }`, `output: { assetPrefix: 'auto' }`
  - `tools.rspack.watchOptions.ignored`: `['**/node_modules/**', '**/@mf-types/**', '**/.mf/**']` (실시간 타입 갱신 시 무한 재컴파일 루프 방어)
  - `shared`: `react`, `'react/jsx-runtime'`, `'react/jsx-dev-runtime'`, `react-dom`, `'react-dom/client'`, `@tanstack/react-query` 모두 `singleton: true` 명시 (Vite Dev ↔ Rspack 간 `jsxDEV` 경합 방어)
  - `dev: { disableDynamicRemoteTypeHints: true }` 및 양방향 `dts` (`generateTypes` + `consumeTypes`)

### 12.2 실행 · 테스트 · 빌드 명령어
```powershell
# 1. 장바구니 리모트 개발 세트 일괄 기동 (api:4000 + remote-shared:3004 + remote-cart:3003 TUI)
pnpm dev:cart

# 2. 단독 TDD 테스트 (MSW + 로컬 스텁, 타 서버 없이 독립 실행), 무-Shim 타입 검사 및 프로덕션 빌드
pnpm --filter @mfe-study/remote-cart test
pnpm --filter @mfe-study/remote-cart typecheck
pnpm --filter @mfe-study/remote-cart build
pnpm --filter @mfe-study/remote-cart preview
```
