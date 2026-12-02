# 🧪 [TDD 명세서] 워크스페이스 Vitest v4 업그레이드 및 Node 24 jsdom 호환성 근본 해결 (`02-tdd-spec.md`)

> **✍️ 문서 작성 및 한국어 가독성 원칙 (필수 준수)**
> 1. **승인자 중심의 읽기 쉬운 한국어 서술**: 모든 테스트 시나리오(사전 조건, 실행 동작, 기대 결과)는 승인자가 직관적으로 검증 의도를 파악할 수 있도록 자연스러운 한국어 문장으로 작성합니다.
> 2. **문맥에 맞는 한글 표기 우선**: 한글 문장 안에서 한국어로 쓰는 것이 자연스러운 용어(예: 호스트, 리모트, 컴포넌트, 서비스, 모킹, 픽스처, 시드 데이터, 폴백 등)는 억지로 영어를 섞지 않고 한글로 표기합니다.
> 3. **범용 영문 약어 및 코드 키워드 유지**: `PR`, `TDD`, `MFE`, `API`, `DB`, `SQL` 같은 약어나 `Vitest`, `ErrorBoundary`, `Suspense`, `CustomEvent`, `Ark UI`, `TanStack Query` 등 고유 명칭·코드 식별자는 그대로 영어로 표기합니다.

---

## 1. 테스트 환경 및 실행 정보 — `[공통 필수]`
| 항목 | 내용 |
| :--- | :--- |
| **서비스 스코프 (`Scope ID`)** | `root` |
| **테스트 러너 및 모킹 도구** | `Vitest v4` (`node` + `jsdom` 멀티 프로젝트) |
| **단위 테스트 경로 (`Co-location`)** | `scripts/__tests__/vitest-v4-config.test.ts` |
| **통합 테스트 경로 (`Integration`)** | 전체 6개 워크스페이스 프로젝트 (`root-harness`, `api-server`, `remote-shared`, `remote-products`, `remote-cart`, `host-vite`) |
| **테스트 실행 명령어** | `pnpm test` (및 `pnpm --filter @mfe-study/host-vite test`) |

---

## 2. 핵심 기능 테스트 시나리오 — `[공통 필수]`
> `Red -> Green -> Refactor` 사이클을 위해 카탈로그 업그레이드 전 먼저 실패하는 검증 테스트(`Red`)와 기존 `host-vite` 실패(6건)를 확인한 뒤 업그레이드 및 전체 통과(`Green`)를 검증합니다.

### TC-01: 중앙 카탈로그 `vitest` v4 및 `engines.node` 최소 요구 버전 정합성 검증
- **사전 조건 (`Given`)**: 루트 `pnpm-workspace.yaml`, `package.json`, 설치된 `node_modules/vitest/package.json`을 읽는다.
- **실행 동작 (`When`)**: `scripts/__tests__/vitest-v4-config.test.ts`에서 카탈로그 `vitest` 버전 범위, 실제 설치된 `vitest` 메이저 버전, `package.json`의 `engines.node` 값을 파싱해 검증한다.
- **기대 결과 (`Then`)**:
  - `pnpm-workspace.yaml`의 `vitest` 카탈로그가 `^4.` 이상으로 지정되어 있다.
  - 실제 설치된 `vitest` 메이저 버전이 `4`이다.
  - `package.json`의 `engines.node`가 `>=22.12.0` 이상으로 정렬되어 있다.

### TC-02: Mac `Node v24.7.0` (`undici 7.14.0`) + `jsdom` 환경에서 `host-vite` 무패치 100% 통과 검증
- **사전 조건 (`Given`)**: `apps/host-vite/src/testing/setup.ts`에 `JsdomCompatibleRequest` 몽키패치가 전혀 없는 상태를 유지한 채 `Vitest v4`로 업그레이드한다.
- **실행 동작 (`When`)**: `pnpm --filter @mfe-study/host-vite test`를 실행한다.
- **기대 결과 (`Then`)**: 기존에 `AbortSignal` 클래스 불일치로 실패하던 `auth-api.test.ts`(3건)와 `HostDashboard.integration.test.tsx`(3건)를 포함한 `host-vite` 전체 8개 파일 25건이 100% 통과한다.

### TC-03: 전체 6개 워크스페이스 프로젝트 회귀 및 정적 품질 검사 통과 검증
- **사전 조건 (`Given`)**: `Vitest v4`가 루트 및 모든 앱에 적용된 상태이다.
- **실행 동작 (`When`)**: 루트에서 `pnpm test`, `pnpm typecheck:apps`, `pnpm check`, `pnpm sql:verify`를 순차 실행한다.
- **기대 결과 (`Then`)**: 전체 6개 프로젝트(`root-harness`, `api-server`, `remote-shared`, `remote-products`, `remote-cart`, `host-vite`)의 모든 테스트, 타입 검사, `Biome` 린트·포맷, 3종 SQL 무결성 검증이 실패 `0건`으로 통과한다.

---

## 3. 예외 및 경계값 테스트 시나리오 — `[공통 필수]`
### EC-01: 문서 내 `vitest` / `Node.js` 버전 표기 드리프트 방지 검증
- **사전 조건 (`Given`)**: `README.md`와 `docs/study/06-workspace-and-harness-setup-guide.md` 파일을 읽는다.
- **실행 동작 (`When`)**: 사전 요구 Node 버전 및 카탈로그 `vitest` 버전 표기를 검사한다.
- **기대 결과 및 폴백 동작 (`Then`)**: 구버전 표기(`vitest: ^3.0.5`, 사전 요구 사항의 `v22.5.0`)가 남아 있지 않고 현행 버전과 일치한다.

---

## 4. 모킹 및 테스트 픽스처 전략 — `[공통 필수]`
- **원격 모듈 스텁 (`src/testing/stubs/`)**: 루트 스코프 작업으로 각 앱의 기존 스텁을 수정하지 않고 그대로 회귀 검증에 사용합니다.
- **네트워크 / API / DB 모킹**: 각 앱(`api-server` 인메모리 SQLite, 프론트엔드 앱 `MSW`)의 기존 모킹 구성을 변경 없이 검증합니다.
- **테스트 픽스처**: `scripts/__tests__/vitest-v4-config.test.ts`는 워크스페이스 설정 파일(`pnpm-workspace.yaml`, `package.json`, `vitest.config.ts`, `README.md`, `docs/study/06-workspace-and-harness-setup-guide.md`)을 읽기 전용으로 파싱해 불변식을 검증합니다.

---

## 5. [조건부 A] 프론트엔드 및 MFE 통합 검증 (`shared`, `products`, `cart`, `host-*` 전용)
- **적용 여부**: `N/A (해당 없음)` — `root` 스코프 테스트 러너 업그레이드 작업 (단, 전체 앱 테스트 실행으로 5개 앱 회귀 여부를 확인)

---

## 6. [조건부 B] 백엔드 API 및 3종 SQL 무결성 검증 (`api` 전용)
- **적용 여부**: `N/A (해당 없음)`

---

## 7. 최종 완료 및 머지 전 체크리스트 — `[공통 필수]`
- [ ] 신규 `scripts/__tests__/vitest-v4-config.test.ts` 및 전체 6개 프로젝트(`pnpm test`)가 통과(`Green`)했는가?
- [ ] 6대 주석 원칙(파일 헤더, 테스트 설명 등)을 준수했는가?
- [ ] `Biome` 포맷팅 및 린트 검사(`LF` 줄바꿈 포함), `typecheck:apps`, `sql:verify`를 모두 통과했는가?
- [ ] **(머지 승인 시)** 실제 머지 직전에 루트 `todo.md` 및 `docs/service-registry.md`(필요 시)를 최신 상태로 업데이트했는가?
