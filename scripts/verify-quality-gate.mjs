/**
 * @file verify-quality-gate.mjs
 * @app mfe-study-root (Scope: root)
 * @exposed false
 * @description 푸시·PR 생성 직전에 Biome 포맷/린트, 3종 SQL 해시 동기화, 토큰 절약형 Vitest 압축 테스트를 일괄 검증하는 공통 품질 게이트 모듈입니다.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { WORKSPACE_ROOT, isDirectExecution } from './harness-utils.mjs';
import { runTestsCompact } from './run-tests-compact.mjs';
import { verifySqlSync } from './verify-sql-sync.mjs';

/**
 * 워크스페이스 전체 Biome 포맷팅 및 린트 검사를 실행합니다.
 *
 * @param {string} workspaceRoot - 워크스페이스 루트 경로
 * @returns {{ ok: boolean, message: string }} Biome 검사 결과
 */
function runBiomeCheck(workspaceRoot) {
  /** 로컬 설치된 Biome 실행 파일 경로 */
  const localBiomeBin = resolve(workspaceRoot, 'node_modules', '@biomejs', 'biome', 'bin', 'biome');
  let result;

  // [분기 설명] 로컬 Biome 바이너리를 우선 실행해 Corepack 프롬프트와 OS 쉘 차이를 방지합니다.
  if (existsSync(localBiomeBin)) {
    result = spawnSync(process.execPath, [localBiomeBin, 'check', '.'], {
      cwd: workspaceRoot,
      encoding: 'utf-8',
      stdio: 'pipe',
    });
  } else {
    result = spawnSync('pnpm', ['biome', 'check', '.'], {
      cwd: workspaceRoot,
      encoding: 'utf-8',
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });
  }

  if (result.status === 0) {
    return { ok: true, message: 'Biome PASS' };
  }

  return {
    ok: false,
    message: 'Biome 포맷팅/린트 검사 실패 (pnpm check:write 실행 필요)',
  };
}

/**
 * Biome, 3종 SQL 동기화, 압축 Vitest 테스트를 순차 실행해 구조화된 품질 게이트 결과를 반환합니다.
 *
 * @param {{ workspaceRoot?: string, docsOnly?: boolean, extraTestArgs?: string[] }} [options={}] - 품질 게이트 옵션
 * @returns {{
 *   ok: boolean,
 *   biomeOk: boolean,
 *   sqlOk: boolean,
 *   testOk: boolean,
 *   details: string[],
 *   summary: string
 * }} 품질 게이트 종합 결과
 */
export function runQualityGate(options = {}) {
  const workspaceRoot = options.workspaceRoot || WORKSPACE_ROOT;
  const docsOnly = Boolean(options.docsOnly);
  const details = [];

  // 1) Biome 검사 (코드·문서 전용 브랜치 공통)
  const biomeResult = runBiomeCheck(workspaceRoot);
  const biomeOk = biomeResult.ok;
  if (!biomeOk) {
    details.push(biomeResult.message);
  }

  // [분기 설명] 코드 변경이 없는 설계 전용 브랜치(docsOnly)는 Biome만 확인하고 SQL·Vitest 실행을 생략합니다.
  if (docsOnly) {
    return {
      ok: biomeOk,
      biomeOk,
      sqlOk: true,
      testOk: true,
      details,
      summary: biomeOk ? '[Quality Gate] PASS (docsOnly | Biome OK)' : '',
    };
  }

  // 2) 백엔드 3종 SQL 해시 및 인메모리 검증
  const sqlResult = verifySqlSync();
  const sqlOk = Boolean(sqlResult.valid);
  if (!sqlOk) {
    details.push(sqlResult.error || '3종 SQL 동기화 검증 실패');
  }

  // 3) 토큰 절약형 Vitest 전체 테스트 검증
  const testResult = runTestsCompact({
    workspaceRoot,
    extraArgs: options.extraTestArgs,
  });
  const testOk = testResult.passed;
  if (!testOk) {
    details.push(testResult.output);
  }

  const ok = biomeOk && sqlOk && testOk;
  return {
    ok,
    biomeOk,
    sqlOk,
    testOk,
    details,
    summary: ok ? `[Quality Gate] PASS | Biome OK | SQL OK | ${testResult.output}` : '',
  };
}

// CLI 직접 실행 시 결과 요약 출력
if (isDirectExecution(import.meta.url)) {
  const docsOnly = process.argv.includes('--docs-only');
  const result = runQualityGate({ docsOnly });
  if (result.ok) {
    console.log(result.summary);
    process.exit(0);
  }
  console.error(result.details.join('\n'));
  process.exit(1);
}
