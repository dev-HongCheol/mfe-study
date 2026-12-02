# 📐 [기획 및 설계] 워크스페이스 Vitest v4 업그레이드 및 Node 24 jsdom 호환성 근본 해결 (`01-plan-and-design.md`)

> **✍️ 문서 작성 및 한국어 가독성 원칙 (필수 준수)**
> 1. **승인자 중심의 읽기 쉬운 한국어 서술**: 기획 배경, 설계 의도, 아키텍처 흐름은 승인자가 읽기 편하도록 명확하고 자연스러운 한국어 문장으로 작성합니다.
> 2. **문맥에 맞는 한글 표기 우선**: 한글 문장 안에서 한국어로 쓰는 것이 자연스러운 용어(예: 호스트, 리모트, 컴포넌트, 서비스, 라우팅, 이벤트 버스, 상태 공유, 시드 데이터 등)는 억지로 영어를 섞지 않고 한글로 표기합니다.
> 3. **범용 영문 약어 및 코드 키워드 유지**: `PR`, `TDD`, `MFE`, `API`, `DB`, `SQL` 같은 약어나 `exposes`, `remotes`, `singleton`, `ErrorBoundary`, `Suspense`, `Ark UI`, `TanStack Query` 등 고유 명칭·코드 식별자는 그대로 영어로 표기합니다.

---

## 1. 작업 메타데이터 — `[공통 필수]`
| 항목 | 내용 |
| :--- | :--- |
| **작업 폴더명** | `20261202-upgrade-vitest-v4` |
| **서비스 스코프 (`Scope ID`)** | `root` |
| **작업 브랜치** | `root/chore/upgrade-vitest-v4` |
| **기술 스택 / 번들러** | `pnpm catalog`, `Vitest v4`, `Vite 7`, `jsdom 26`, `Node.js >= 22.12.0 (Node 22/24 호환)` |
| **작성일** | `2026-12-02` |
| **작업 규모 평가** | `적정 (단일 PR)` — 중앙 카탈로그 `vitest` 메이저 업그레이드 및 6개 테스트 프로젝트 전체 호환성 검증 |

---

## 2. 기획 의도 및 핵심 학습 포인트 — `[공통 필수]`
### 2.1 기획 배경 및 목적
- Mac 환경(`Node v24.7.0`, `undici 7.14.0`)에서 `pnpm test` 실행 시 `host-vite`의 2개 파일 6건(`auth-api.test.ts` 3건, `HostDashboard.integration.test.tsx` 3건)이 `TypeError: RequestInit: Expected signal ("AbortSignal {}") to be an instance of AbortSignal.`으로 실패합니다.
- 원인 확인 결과, `vitest@3.2.7`의 `jsdom` 환경(`populateGlobal`)이 `globalThis.AbortController` / `AbortSignal`을 `jsdom` 클래스로 덮어쓰는 반면 `Request`/`fetch`는 Node 내장 `undici` 그대로 유지되면서, **`undici v7`(Node 24 탑재)**의 엄격한 `AbortSignal` 브랜드 검사(Breaking Change)와 충돌하는 알려진 업스트림 버그(`vitest-dev/vitest#8374` / `#8390`)였습니다.
- 기존 `remote-products` · `remote-cart`에서 임시로 사용하던 `JsdomCompatibleRequest` 몽키패치는 코어 전역 API를 덮어쓰고 진행 중 `AbortSignal` 취소가 무시되는 한계가 있습니다.
- 본 작업은 `pnpm-workspace.yaml` 중앙 카탈로그의 `vitest`를 공식 수정(`fix(jsdom): support AbortSignal API`)이 반영된 **`Vitest v4`**로 업그레이드하여, **코어 몽키패치 없이** Node 22(`undici v6`)와 Node 24(`undici v7`) 환경 모두에서 `host-vite` 및 워크스페이스 6개 프로젝트 전체 테스트가 표준 방식으로 100% 통과하도록 근본 해결합니다.
- 본 PR 머지 후 후속 스코프 작업(`products`, `cart`)에서 `remote-products`와 `remote-cart`의 기존 `JsdomCompatibleRequest` 몽키패치를 제거하고 라이브러리 표준 `AbortSignal` 취소 동작을 검증할 수 있는 기반을 마련합니다.

### 2.2 MFE / 아키텍처 핵심 학습 포인트
- **중앙 `pnpm catalog:` 기반 워크스페이스 테스트 러너 일괄 업그레이드**: 멀티레포 호환 모노레포에서 `pnpm-workspace.yaml`의 단일 카탈로그 항목만 갱신해 루트 및 5개 마이크로 앱의 `vitest` 버전을 드리프트 없이 일괄 정렬하는 패턴을 실습합니다.
- **우회 몽키패치 대신 업스트림 표준 해결**: 전역 `Request`/`fetch`를 변형하는 임시 패치 대신 테스트 러너(`Vitest v4`)의 공식 환경 정합성 수정으로 전환해 표준 웹 API(`AbortSignal`) 동작을 훼손하지 않는 유지보수 원칙을 적용합니다.

### 2.3 루트 공통 설계 정본(SSOT) 참조 — `[타 서비스 연계 작업 시 필수]`
- **참조 정본 문서**: `N/A` (서비스 간 API·이벤트·노출 계약 변경 없는 루트 테스트 인프라 업그레이드)
- **참조 항목(섹션 제목)**: `N/A`

---

## 3. 최신 기술 스펙 확인 요약 (`Vitest v4` 공식 릴리스 및 마이그레이션 스펙) — `[공통 필수]`
- **조회 대상 라이브러리**: `vitest` (`v4.x`), `vite` (`^7.x`), `jsdom` (`^26.0.0`), `Node.js` (`v22.12.0+` / `v24.7.0`)
- **핵심 스펙 및 주의사항**:
  - **Node.js 최소 요구 버전**: `Vitest v4`는 `Node.js >= 22.12.0`을 요구하므로 루트 `package.json`의 `engines.node`를 `>=22.12.0`으로 정렬합니다.
  - **`Vite 7` 네이티브 호환**: `Vitest v4`는 `vite: ^7.0.0`과 네이티브로 호환되며, 루트 `vitest.config.ts`는 이미 v4 표준인 `test.projects` 구문을 사용 중입니다.
  - **`jsdom` `AbortSignal` 호환성 수정 (`vitest#8374` / `#8390`)**: `Vitest v4`에서 `fix(jsdom): support AbortSignal API`가 반영되어 Node 24(`undici v7`) + `jsdom` 환경에서 `AbortController` / `AbortSignal`과 `fetch` / `Request` 간 클래스 불일치 오류가 해결되었습니다.
  - **`jsdom` 버전 유지**: 기존 `jsdom: ^26.0.0`을 유지하여 `jsdom v30+` 계열의 불필요한 호환성 변수 없이 안정적으로 전환합니다.

---

## 4. 생성 및 수정 대상 파일 목록 — `[공통 필수]`
> 승인된 작업 스코프(`root`) 내에서 생성·수정될 파일과 역할입니다. 문서 내 버전 표기만 현행 버전으로 갱신합니다.

| 구분 (`NEW` / `MOD` / `DEL`) | 파일 경로 (루트 기준) | 역할 및 변경 요약 |
| :---: | :--- | :--- |
| `NEW` | `docs/features/20261202-upgrade-vitest-v4/01-plan-and-design.md` | 1단계 기획 및 설계서 |
| `NEW` | `docs/features/20261202-upgrade-vitest-v4/02-tdd-spec.md` | 2단계 TDD 명세서 |
| `NEW` | `docs/features/20261202-upgrade-vitest-v4/03-code-review.md` | 5단계-A PR 생성 전 심층 코드 리뷰서 |
| `NEW` | `scripts/__tests__/vitest-v4-config.test.ts` | 카탈로그 `vitest` v4 버전 범위, `engines.node >=22.12.0` 및 루트 `vitest.config.ts` `test.projects` 정합성 회귀 검증 테스트 |
| `MOD` | `pnpm-workspace.yaml` | `catalog.vitest` 버전을 `^3.0.5` → `^4.x` 최신 안정 버전으로 상향 |
| `MOD` | `pnpm-lock.yaml` | `pnpm install` 실행으로 `vitest v4` 의존성 잠금 파일 갱신 |
| `MOD` | `package.json` | `engines.node`를 `>=22.5.0` → `>=22.12.0`으로 업데이트 |
| `MOD` | `README.md` | 사전 요구 사항의 `Node.js` 버전 표기(`v22.5.0` → `v22.12.0`) 업데이트 |
| `MOD` | `docs/study/06-workspace-and-harness-setup-guide.md` | `Node.js` 버전 표기(`v22.5.0+` → `v22.12.0+`) 및 `pnpm-workspace.yaml` 예시의 `vitest` 버전 표기 업데이트 |

---

## 5. 상세 인터페이스 및 데이터 설계 (`TypeScript` & `Zod` 스키마) — `[공통 필수]`
본 작업은 도메인 인터페이스나 `Zod` 스키마를 변경하지 않으며, 루트 워크스페이스 설정 불변식을 다음과 같이 유지합니다.

- `pnpm-workspace.yaml`:
  - `catalog.vitest`: `^4.x` (실제 설치된 최신 4.x 안정 버전 범위)
  - `catalog.jsdom`: `^26.0.0` (유지)
- `package.json`:
  - `engines.node`: `>=22.12.0`
- `vitest.config.ts`:
  - 기존 `test.projects` 배열(`root-harness`, `api-server`, `remote-shared`, `remote-products`, `remote-cart`, `host-vite`) 유지 및 `Vitest v4` 실행 호환 확인

---

## 6. [조건부 A] 프론트엔드 및 MFE 연동 설계 (`shared`, `products`, `cart`, `host-*` 전용)
- **적용 여부**: `N/A (해당 없음)` — 루트 테스트 인프라 업그레이드 작업이며, 앱 소스(`apps/**`)는 본 PR에서 수정하지 않습니다.

---

## 7. [조건부 B] 백엔드 API 및 DB 3종 SQL 설계 (`api` 전용)
- **적용 여부**: `N/A (해당 없음)`
