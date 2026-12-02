/**
 * @file harness.test.ts
 * @app mfe-study-root (Scope: root)
 * @exposed false
 * @description AI 워크플로우 하네스 훅 스크립트(스코프 검증, TODO 주입 및 단계별 가이드, 머지 전 TODO 검증, 3종 SQL 해시/인메모리 검증, 종료 게이트)를 검증하는 TDD 테스트 스위트입니다.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildContextInjection } from '../inject-context.mjs';
import { formatVitestJsonReport } from '../run-tests-compact.mjs';
import { evaluateScopeAccess } from '../verify-scope.mjs';
import { updateSqlHashes, verifySqlSync } from '../verify-sql-sync.mjs';
import { evaluateTodoBeforeMerge } from '../verify-todo-before-merge.mjs';

describe('AI 워크플로우 하네스 훅 TDD 검증 스위트', () => {
  /** 임시 테스트 디렉토리 경로 */
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = mkdtempSync(join(tmpdir(), 'mfe-harness-test-'));
  });

  afterEach(() => {
    rmSync(tempRoot, { recursive: true, force: true });
  });

  describe('TC-01 & EC-01: 물리적 멀티레포 작업 스코프 격리 (verify-scope.mjs)', () => {
    /** 테스트용 상품 앱 활성 스코프 설정 */
    const productsScope = {
      scope: 'products' as const,
      path: 'apps/remote-products',
      branch: 'products/feat/catalog-list',
      featureDir: 'apps/remote-products/docs/features/20261022-catalog-list',
      currentStep: 4 as const,
    };

    it('TC-01: 활성 스코프(apps/remote-products) 내부 파일 및 전역 허용 파일 수정은 allow를 반환해야 한다', () => {
      // 1) 활성 앱 폴더 내부 파일 수정
      const appFileResult = evaluateScopeAccess({
        targetPath: 'F:/work/mfe-study/apps/remote-products/src/exposed/ProductList.tsx',
        workspaceRoot: 'F:/work/mfe-study',
        activeScope: productsScope,
        currentBranch: 'products/feat/catalog-list',
      });
      expect(appFileResult.decision).toBe('allow');

      // 2) 전역 허용 파일(루트 todo.md, docs/**, biome.json 등) 수정
      const rootTodoResult = evaluateScopeAccess({
        targetPath: 'F:/work/mfe-study/todo.md',
        workspaceRoot: 'F:/work/mfe-study',
        activeScope: productsScope,
        currentBranch: 'products/feat/catalog-list',
      });
      expect(rootTodoResult.decision).toBe('allow');
    });

    it('EC-01: 활성 스코프가 products일 때 다른 서비스(apps/remote-cart, apps/api-server) 파일 수정은 deny로 차단해야 한다', () => {
      const crossAppResult = evaluateScopeAccess({
        targetPath: 'F:/work/mfe-study/apps/remote-cart/src/exposed/CartWidget.tsx',
        workspaceRoot: 'F:/work/mfe-study',
        activeScope: productsScope,
        currentBranch: 'products/feat/catalog-list',
      });

      expect(crossAppResult.decision).toBe('deny');
      expect(crossAppResult.reason).toContain('products');
      expect(crossAppResult.reason).toContain('apps/remote-cart');
    });

    it('EC-04: 현재 Git 브랜치가 main 또는 master일 때는 전역 허용 파일을 포함해 모든 파일 수정을 deny로 차단해야 한다', () => {
      const mainBranchWriteResult = evaluateScopeAccess({
        targetPath: 'F:/work/mfe-study/docs/features/20261107-test/01-plan-and-design.md',
        workspaceRoot: 'F:/work/mfe-study',
        activeScope: productsScope,
        currentBranch: 'main',
      });

      expect(mainBranchWriteResult.decision).toBe('deny');
      expect(mainBranchWriteResult.reason).toContain('main');
    });
  });

  describe('TC-02: TDD 단계별 가이드 및 TODO 컨텍스트 주입 (inject-context.mjs)', () => {
    it('TC-02: currentStep이 2일 때는 TDD 명세·승인 게이트 안내를, 5일 때는 코드 리뷰 및 PR 생성 정지 안내를 포함해야 한다', () => {
      writeFileSync(
        join(tempRoot, 'todo.md'),
        '# 마스터 TODO\n- **다음 진행 예정 작업 (Next Up)**:\n  - Step 0.3 구축',
        'utf-8',
      );

      // Step 2 (TDD 명세 및 사용자 구현 승인 게이트)
      const step2Output = buildContextInjection({
        workspaceRoot: tempRoot,
        eventType: 'PreInvocation',
        activeScope: {
          scope: 'root',
          path: '.',
          branch: 'root/chore/init',
          featureDir: 'docs/features/20261022-init',
          currentStep: 2,
        },
      });
      const step2Msg = step2Output.injectSteps?.[0]?.ephemeralMessage ?? '';
      expect(step2Msg).toContain('현재 2단계');
      expect(step2Msg).toContain('02-tdd-spec.md');
      expect(step2Msg).toContain('Step 0.3 구축');

      // Step 5 (PR 전 심층 코드 리뷰 및 PR 생성 정지)
      const step5Output = buildContextInjection({
        workspaceRoot: tempRoot,
        eventType: 'PreInvocation',
        activeScope: {
          scope: 'root',
          path: '.',
          branch: 'root/chore/init',
          featureDir: 'docs/features/20261022-init',
          currentStep: 5,
        },
      });
      const step5Msg = step5Output.injectSteps?.[0]?.ephemeralMessage ?? '';
      expect(step5Msg).toContain('현재 5단계');
      expect(step5Msg).toContain('PR 생성까지만');
    });
  });

  describe('EC-02, EC-05, EC-06: PR 생성·머지 동시 실행 차단 및 머지 직전 커밋된 TODO 검증 (verify-todo-before-merge.mjs)', () => {
    it('EC-02 & TC-06: git merge / gh pr merge 실행 시 커밋된 변경 목록에 todo.md가 없으면 deny, 커밋 완료되고 워킹 트리가 깨끗하면 allow를 반환해야 한다', () => {
      // 1) 마이크로 앱(products) 머지 시 루트 todo.md만 수정하고 앱 docs/todo.md를 누락한 경우 -> 차단
      const missingAppTodo = evaluateTodoBeforeMerge({
        commandLine: 'git merge products/feat/catalog-list',
        activeScope: {
          scope: 'products',
          path: 'apps/remote-products',
          branch: 'products/feat/catalog-list',
          featureDir: 'apps/remote-products/docs/features/20261022-catalog-list',
          currentStep: 5,
        },
        committedFiles: ['todo.md', 'apps/remote-products/src/exposed/ProductList.tsx'],
        uncommittedFiles: [],
      });
      expect(missingAppTodo.decision).toBe('deny');
      expect(missingAppTodo.reason).toContain('apps/remote-products/docs/todo.md');

      // 2) 루트(root) 스코프 머지 시 루트 todo.md가 커밋 완료되고 미커밋 파일이 없으면 정상 허용
      const validRootMerge = evaluateTodoBeforeMerge({
        commandLine: 'git merge root/chore/init-workspace-harness',
        activeScope: {
          scope: 'root',
          path: '.',
          branch: 'root/chore/init-workspace-harness',
          featureDir: 'docs/features/20261022-init-workspace-harness',
          currentStep: 5,
        },
        committedFiles: ['todo.md', 'GEMINI.md'],
        uncommittedFiles: [],
      });
      expect(validRootMerge.decision).toBe('allow');
    });

    it('EC-05: 한 명령줄에서 gh pr create와 gh pr merge(또는 git merge)를 동시에 실행하려 하면 즉시 deny로 차단해야 한다', () => {
      const combinedPrAndMerge = evaluateTodoBeforeMerge({
        commandLine: 'gh pr create --title "feat: test" --body "ok" ; gh pr merge --merge',
        activeScope: {
          scope: 'root',
          path: '.',
          branch: 'root/chore/refine-workflow-gates',
          featureDir: 'docs/features/20261107-refine-workflow-gates',
          currentStep: 5,
        },
        committedFiles: ['todo.md', 'GEMINI.md'],
        uncommittedFiles: [],
      });
      expect(combinedPrAndMerge.decision).toBe('deny');
      expect(combinedPrAndMerge.reason).toContain('PR 생성');
    });

    it('EC-06: 워킹 트리에 아직 커밋되지 않은 변경사항(uncommittedFiles)이 남아 있는 상태에서 머지를 시도하면 deny로 차단해야 한다', () => {
      const dirtyTreeMerge = evaluateTodoBeforeMerge({
        commandLine: 'gh pr merge 7 --merge',
        activeScope: {
          scope: 'products',
          path: 'apps/remote-products',
          branch: 'products/feat/catalog-list',
          featureDir: 'apps/remote-products/docs/features/20261107-catalog-list',
          currentStep: 5,
        },
        committedFiles: ['apps/remote-products/src/exposed/ProductList.tsx'],
        uncommittedFiles: ['todo.md', 'apps/remote-products/docs/todo.md'],
      });
      expect(dirtyTreeMerge.decision).toBe('deny');
      expect(dirtyTreeMerge.reason).toContain('커밋');
    });
  });

  describe('TC-03 & EC-03: DB 3종 SQL 해시 및 node:sqlite 인메모리 순차 실행 검증 (verify-sql-sync.mjs)', () => {
    it('TC-03 & EC-03: 3종 SQL 해시 동기화 및 인메모리(01->02->03->01) 순차 실행 무결성을 검증해야 한다', () => {
      const sqlDir = join(tempRoot, 'apps', 'api-server', 'sql');
      mkdirSync(sqlDir, { recursive: true });

      writeFileSync(
        join(sqlDir, '01-schema.sql'),
        `
        CREATE TABLE IF NOT EXISTS _schema_comments (
          table_name TEXT NOT NULL,
          column_name TEXT,
          comment TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS products (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          price INTEGER NOT NULL
        );
        INSERT INTO _schema_comments (table_name, column_name, comment) VALUES
        ('products', NULL, '상품 카탈로그 테이블'),
        ('products', 'id', '상품 고유 ID');
        `,
        'utf-8',
      );

      writeFileSync(
        join(sqlDir, '02-reset-seed.sql'),
        `
        DELETE FROM products;
        INSERT INTO products (id, name, price) VALUES (1, '테스트 키보드', 129000);
        `,
        'utf-8',
      );

      writeFileSync(
        join(sqlDir, '03-drop-all.sql'),
        `
        DROP TABLE IF EXISTS products;
        DROP TABLE IF EXISTS _schema_comments;
        `,
        'utf-8',
      );

      // 1) 해시 파일(.sql-hashes.json) 생성 전 검증 -> 실패(EC-03)
      const beforeHashResult = verifySqlSync(sqlDir);
      expect(beforeHashResult.valid).toBe(false);

      // 2) 해시 업데이트 후 검증 -> 해시 일치 + node:sqlite 인메모리 멱등성 통과(TC-03)
      updateSqlHashes(sqlDir);
      const afterHashResult = verifySqlSync(sqlDir);
      expect(afterHashResult.valid).toBe(true);

      // 3) 01-schema.sql 임의 수정 후 해시 미갱신 시 -> 불일치 감지(EC-03)
      writeFileSync(join(sqlDir, '01-schema.sql'), '-- modified without hash update\n', {
        flag: 'a',
      });
      const tamperedResult = verifySqlSync(sqlDir);
      expect(tamperedResult.valid).toBe(false);
      expect(tamperedResult.error).toContain('01-schema.sql');
    });
  });

  describe('TC-01, TC-02, EC-01: 토큰 절약형 Vitest JSON 리포트 포매터 (run-tests-compact.mjs)', () => {
    it('TC-01: 전체 테스트가 통과하면 줄바꿈 없는 단일 1줄 요약만 출력하고 통과 파일명은 생략해야 한다', () => {
      const passingReport = {
        success: true,
        numTotalTestSuites: 13,
        numFailedTestSuites: 0,
        numTotalTests: 23,
        numPassedTests: 23,
        numFailedTests: 0,
        startTime: 1000,
        testResults: [
          {
            name: '/workspace/apps/remote-shared/src/features/theme/ui/ThemeProvider.test.tsx',
            status: 'passed',
            startTime: 1000,
            endTime: 13400,
            message: '',
            assertionResults: [
              {
                fullName: 'ThemeProvider TC-01 통과 케이스',
                title: 'TC-01 통과 케이스',
                status: 'passed',
                failureMessages: [],
              },
            ],
          },
          {
            name: '/workspace/scripts/__tests__/harness.test.ts',
            status: 'passed',
            startTime: 1000,
            endTime: 13400,
            message: '',
            assertionResults: [
              {
                fullName: 'harness TC-01 통과 케이스',
                title: 'TC-01 통과 케이스',
                status: 'passed',
                failureMessages: [],
              },
            ],
          },
        ],
      };

      const summary = formatVitestJsonReport(passingReport, {
        workspaceRoot: '/workspace',
        elapsedMs: 12400,
      });

      expect(summary.passed).toBe(true);
      expect(summary.totalFiles).toBe(2);
      expect(summary.failedFiles).toBe(0);
      expect(summary.failedTests).toBe(0);
      expect(summary.failures).toEqual([]);
      expect(summary.output.split('\n')).toHaveLength(1);
      expect(summary.output).toContain('[Test Compact] PASS');
      expect(summary.output).toContain('2 files');
      expect(summary.output).toContain('23 tests');
      expect(summary.output).toContain('0 failed');
      expect(summary.output).not.toContain('ThemeProvider.test.tsx');
    });

    it('TC-02: 일부 테스트 실패 시 통과한 파일과 케이스는 숨기고 실패 항목과 핵심 에러만 압축 출력해야 한다', () => {
      const failingReport = {
        success: false,
        numTotalTestSuites: 3,
        numFailedTestSuites: 1,
        numTotalTests: 4,
        numPassedTests: 3,
        numFailedTests: 1,
        startTime: 1000,
        testResults: [
          {
            name: '/workspace/apps/remote-shared/src/ok1.test.ts',
            status: 'passed',
            message: '',
            assertionResults: [
              { fullName: 'ok1 pass', title: 'pass', status: 'passed', failureMessages: [] },
            ],
          },
          {
            name: '/workspace/apps/remote-cart/src/ok2.test.ts',
            status: 'passed',
            message: '',
            assertionResults: [
              { fullName: 'ok2 pass', title: 'pass', status: 'passed', failureMessages: [] },
            ],
          },
          {
            name: '/workspace/apps/host-vite/src/features/auth/api/auth-api.test.ts',
            status: 'failed',
            message: '',
            assertionResults: [
              {
                fullName: 'auth-api 통과 케이스',
                title: '통과 케이스',
                status: 'passed',
                failureMessages: [],
              },
              {
                fullName: 'auth-api > TC-02: fetchUsers 실패',
                title: 'TC-02: fetchUsers 실패',
                status: 'failed',
                failureMessages: [
                  'TypeError: RequestInit: Expected signal ("AbortSignal {}") to be an instance of AbortSignal.\n    at Object.construct (recordRawHeaders.ts:207:33)\n    at new Ky (Ky.ts:268:18)\n    at extraStackLine1\n    at extraStackLine2',
                ],
              },
            ],
          },
        ],
      };

      const summary = formatVitestJsonReport(failingReport, {
        workspaceRoot: '/workspace',
        elapsedMs: 4200,
      });

      expect(summary.passed).toBe(false);
      expect(summary.failedFiles).toBe(1);
      expect(summary.failedTests).toBe(1);
      expect(summary.failures).toHaveLength(1);
      expect(summary.output).toContain('[Test Compact] FAIL');
      expect(summary.output).toContain('apps/host-vite/src/features/auth/api/auth-api.test.ts');
      expect(summary.output).toContain('TC-02: fetchUsers 실패');
      expect(summary.output).toContain('Expected signal');
      expect(summary.output).not.toContain('ok1.test.ts');
      expect(summary.output).not.toContain('ok2.test.ts');
      expect(summary.output).not.toContain('auth-api 통과 케이스');
    });

    it('EC-01: 테스트 파일 로드·구문 에러로 assertionResults가 비어 있어도 스위트 실패 메시지가 누락되지 않아야 한다', () => {
      const crashedSuiteReport = {
        success: false,
        numTotalTestSuites: 1,
        numFailedTestSuites: 1,
        numTotalTests: 0,
        numPassedTests: 0,
        numFailedTests: 0,
        testResults: [
          {
            name: '/workspace/scripts/__tests__/broken.test.ts',
            status: 'failed',
            message: 'SyntaxError: Unexpected token }\n    at loadModule (vite.js:10:1)',
            assertionResults: [],
          },
        ],
      };

      const summary = formatVitestJsonReport(crashedSuiteReport, {
        workspaceRoot: '/workspace',
        elapsedMs: 500,
      });

      expect(summary.passed).toBe(false);
      expect(summary.failedFiles).toBe(1);
      expect(summary.failures).toHaveLength(1);
      expect(summary.failures[0]?.message).toContain('SyntaxError: Unexpected token');
      expect(summary.output).toContain('scripts/__tests__/broken.test.ts');
    });
  });

  describe('TC-03, TC-04, EC-02: 푸시·PR 생성 전 품질 게이트 및 중복 실행 방지 (verify-todo-before-merge.mjs)', () => {
    it('TC-03: gh pr create 실행 전 품질 게이트가 실패하면 압축 에러와 함께 deny, 성공하면 allow를 반환해야 한다', () => {
      const scope = {
        scope: 'root' as const,
        path: '.',
        branch: 'root/chore/optimize-harness-gates',
        featureDir: 'docs/features/20261129-optimize-harness-gates',
        currentStep: 5,
        isDocsOnly: false,
      };

      const failedPr = evaluateTodoBeforeMerge({
        commandLine: 'gh pr create --title "chore: test" --body "body"',
        activeScope: scope,
        runQualityGate: () => ({
          ok: false,
          biomeOk: true,
          sqlOk: true,
          testOk: false,
          details: ['[Test Compact] FAIL | 1 failed file'],
          summary: '',
        }),
      });
      expect(failedPr.decision).toBe('deny');
      expect(failedPr.reason).toContain('[Test Compact] FAIL');

      const passedPr = evaluateTodoBeforeMerge({
        commandLine: 'gh pr create --title "chore: test" --body "body"',
        activeScope: scope,
        runQualityGate: () => ({
          ok: true,
          biomeOk: true,
          sqlOk: true,
          testOk: true,
          details: [],
          summary: '[Test Compact] PASS | 52 files, 190 tests, 0 failed',
        }),
      });
      expect(passedPr.decision).toBe('allow');
    });

    it('TC-04: git push는 main 직접 푸시 차단, 일반 푸시 중복 테스트 방지, --no-verify 우회 시 품질 게이트 강제를 수행해야 한다', () => {
      const greenScope = {
        scope: 'root' as const,
        path: '.',
        branch: 'root/chore/optimize-harness-gates',
        featureDir: 'docs/features/20261129-optimize-harness-gates',
        currentStep: 4,
        isDocsOnly: false,
      };

      // 1) main 브랜치 직접 푸시 즉시 차단
      const mainPush = evaluateTodoBeforeMerge({
        commandLine: 'git push origin main',
        activeScope: greenScope,
        currentBranch: 'main',
      });
      expect(mainPush.decision).toBe('deny');
      expect(mainPush.reason).toContain('main');

      // 2) 일반 git push: lefthook pre-push와 중복 실행을 막기 위해 runQualityGate 호출 0회
      const qualitySpy = vi.fn(() => ({
        ok: true,
        biomeOk: true,
        sqlOk: true,
        testOk: true,
        details: [],
        summary: 'ok',
      }));
      const normalPush = evaluateTodoBeforeMerge({
        commandLine: 'git push -u origin root/chore/optimize-harness-gates',
        activeScope: greenScope,
        currentBranch: 'root/chore/optimize-harness-gates',
        runQualityGate: qualitySpy,
      });
      expect(normalPush.decision).toBe('allow');
      expect(qualitySpy).not.toHaveBeenCalled();

      // 3) currentStep >= 4에서 --no-verify 우회 푸시 시 품질 게이트 강제
      const bypassPushDenied = evaluateTodoBeforeMerge({
        commandLine: 'git push --no-verify origin root/chore/optimize-harness-gates',
        activeScope: greenScope,
        currentBranch: 'root/chore/optimize-harness-gates',
        runQualityGate: () => ({
          ok: false,
          biomeOk: true,
          sqlOk: true,
          testOk: false,
          details: ['[Test Compact] FAIL | 1 failed'],
          summary: '',
        }),
      });
      expect(bypassPushDenied.decision).toBe('deny');
      expect(bypassPushDenied.reason).toContain('FAIL');

      // 4) currentStep <= 3 (Red/설계) 단계에서는 --no-verify WIP 백업 푸시 허용
      const redStepBypassPush = evaluateTodoBeforeMerge({
        commandLine: 'git push --no-verify origin root/chore/optimize-harness-gates',
        activeScope: { ...greenScope, currentStep: 3 },
        currentBranch: 'root/chore/optimize-harness-gates',
        runQualityGate: qualitySpy,
      });
      expect(redStepBypassPush.decision).toBe('allow');
    });

    it('EC-02: 설계 전용 브랜치(isDocsOnly: true)의 gh pr create는 docsOnly 옵션으로 Biome만 검증하고 통과해야 한다', () => {
      const docsGateSpy = vi.fn(() => ({
        ok: true,
        biomeOk: true,
        sqlOk: true,
        testOk: true,
        details: [],
        summary: 'docsOnly pass',
      }));

      const result = evaluateTodoBeforeMerge({
        commandLine: 'gh pr create --title "docs: contracts" --body "ssot"',
        activeScope: {
          scope: 'root',
          path: '.',
          branch: 'root/docs/contracts',
          featureDir: 'docs/features/20261129-contracts',
          currentStep: 5,
          isDocsOnly: true,
        },
        runQualityGate: docsGateSpy,
      });

      expect(result.decision).toBe('allow');
      expect(docsGateSpy).toHaveBeenCalledWith(expect.objectContaining({ docsOnly: true }));
    });
  });

  describe('TC-05 & TC-06: .agents/hooks.json Stop 훅 제거 및 inject-context.mjs test:compact 가이드 검증', () => {
    it('TC-05: .agents/hooks.json에서 Stop 훅이 제거되고 PreToolUse(run_command) 타임아웃이 60초 이상이어야 한다', () => {
      const hooksJsonPath = resolve(import.meta.dirname, '../../.agents/hooks.json');
      const hooksConfig = JSON.parse(readFileSync(hooksJsonPath, 'utf-8'));
      const harness = hooksConfig['mfe-workflow-harness'];

      expect(harness.Stop).toBeUndefined();
      const runCmdRule = harness.PreToolUse.find(
        (entry: { matcher: string }) => entry.matcher === 'run_command',
      );
      expect(runCmdRule).toBeDefined();
      expect(runCmdRule.hooks[0].timeout).toBeGreaterThanOrEqual(60);
    });

    it('TC-06: inject-context.mjs의 3~4단계 가이드에 pnpm test:compact 우선 사용 안내가 포함되어야 한다', () => {
      writeFileSync(join(tempRoot, 'todo.md'), '# TODO\n', 'utf-8');

      for (const step of [3, 4]) {
        const output = buildContextInjection({
          workspaceRoot: tempRoot,
          eventType: 'PreInvocation',
          activeScope: {
            scope: 'root',
            path: '.',
            branch: 'root/chore/optimize-harness-gates',
            featureDir: 'docs/features/20261129-optimize-harness-gates',
            currentStep: step,
          },
        });
        const msg = output.injectSteps?.[0]?.ephemeralMessage ?? '';
        expect(msg).toContain('pnpm test:compact');
      }
    });
  });
});
