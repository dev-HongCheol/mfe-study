/**
 * @file run-tests-compact.mjs
 * @app mfe-study-root (Scope: root)
 * @exposed false
 * @description Vitest를 JSON 리포터로 실행한 뒤, 전체 통과 시에는 단일 1줄 요약만 출력하고 실패 시에는 실패한 파일·테스트·핵심 에러만 압축 출력하는 토큰 절약형 테스트 실행 래퍼입니다.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { WORKSPACE_ROOT, isDirectExecution, normalizeSlashes } from './harness-utils.mjs';

/** 실패 케이스당 출력할 에러 메시지 최대 줄 수 (스택 트레이스 노이즈 압축) */
const MAX_ERROR_LINES = 3;

/** 비정상 크래시로 JSON 리포트가 생성되지 않았을 때 폴백 출력할 최대 줄 수 */
const MAX_FALLBACK_OUTPUT_LINES = 20;

/**
 * 긴 Vitest 에러 메시지에서 핵심 원인 최대 MAX_ERROR_LINES줄만 추출합니다.
 *
 * @param {string} rawMessage - Vitest가 기록한 원본 에러 메시지 문자열
 * @returns {string} 압축된 핵심 에러 문자열
 */
function condenseErrorMessage(rawMessage) {
  const lines = String(rawMessage || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  // [분기 설명] 에러 본문이 비어 있는 경우에도 실패 원인이 누락되지 않도록 기본 문구를 제공합니다.
  if (lines.length === 0) {
    return '(에러 메시지 없음)';
  }

  return lines.slice(0, MAX_ERROR_LINES).join(' | ');
}

/**
 * 절대 테스트 파일 경로를 워크스페이스 루트 기준의 슬래시(/) 상대 경로로 변환합니다.
 *
 * @param {string} filePath - Vitest JSON 리포트의 testResult.name 경로
 * @param {string} workspaceRoot - 워크스페이스 루트 경로
 * @returns {string} 정규화된 상대 경로
 */
function toRelativeTestPath(filePath, workspaceRoot) {
  const normalizedFile = normalizeSlashes(filePath);
  const normalizedRoot = normalizeSlashes(workspaceRoot).replace(/\/$/, '');

  // [분기 설명] 플랫폼 경로 형식이 섞여 들어와도 테스트와 실제 실행 양쪽에서 일관된 상대 경로를 반환합니다.
  if (normalizedFile.startsWith(`${normalizedRoot}/`)) {
    return normalizedFile.slice(normalizedRoot.length + 1);
  }

  return normalizeSlashes(relative(workspaceRoot, filePath));
}

/**
 * Vitest JSON 리포트 객체를 토큰 절약형 요약 구조체 및 출력 문자열로 변환하는 순수 함수입니다.
 *
 * @param {Record<string, any>} report - Vitest --reporter=json 출력 객체
 * @param {{ workspaceRoot?: string, elapsedMs?: number }} [options={}] - 경로 정규화 및 실행 시간 옵션
 * @returns {{
 *   passed: boolean,
 *   totalFiles: number,
 *   failedFiles: number,
 *   totalTests: number,
 *   passedTests: number,
 *   failedTests: number,
 *   durationSeconds: string,
 *   failures: Array<{ file: string, testName: string, message: string }>,
 *   output: string
 * }} 압축된 테스트 요약 객체
 */
export function formatVitestJsonReport(report, options = {}) {
  const workspaceRoot = options.workspaceRoot || WORKSPACE_ROOT;
  const testResults = Array.isArray(report?.testResults) ? report.testResults : [];

  // [분기 설명] Vitest JSON의 numTotalTestSuites는 describe 블록 수까지 포함하므로, 실제 테스트 파일 수는 testResults 배열 길이로 계산합니다.
  const totalFiles =
    testResults.length > 0 ? testResults.length : Number(report?.numTotalTestSuites ?? 0);
  const failedFiles =
    testResults.length > 0
      ? testResults.filter((suite) => suite?.status === 'failed').length
      : Number(report?.numFailedTestSuites ?? 0);
  const totalTests = Number(report?.numTotalTests ?? 0);
  const passedTests = Number(report?.numPassedTests ?? 0);
  const failedTests = Number(report?.numFailedTests ?? 0);
  const elapsedMs = Number(options.elapsedMs ?? 0);
  const durationSeconds = (Math.max(0, elapsedMs) / 1000).toFixed(1);

  /** 실패한 파일·테스트 케이스 목록 */
  const failures = [];

  for (const suite of testResults) {
    // [분기 설명] 통과한 테스트 파일은 토큰 절약을 위해 출력과 실패 목록에서 완전히 제외합니다.
    if (suite?.status !== 'failed') {
      continue;
    }

    const relFile = toRelativeTestPath(suite.name || '(unknown)', workspaceRoot);
    const assertions = Array.isArray(suite.assertionResults) ? suite.assertionResults : [];
    const failedAssertions = assertions.filter((item) => item?.status === 'failed');

    // [분기 설명] 구문 에러나 모듈 로드 실패처럼 assertionResults 없이 스위트 자체가 크래시한 경우에도 원인을 보존합니다.
    if (failedAssertions.length === 0) {
      failures.push({
        file: relFile,
        testName: '(스위트 로드/실행 실패)',
        message: condenseErrorMessage(suite.message),
      });
      continue;
    }

    for (const item of failedAssertions) {
      const rawFailure = Array.isArray(item.failureMessages)
        ? item.failureMessages.join('\n')
        : String(item.failureMessages || '');
      failures.push({
        file: relFile,
        testName: String(item.fullName || item.title || '(이름 없는 테스트)'),
        message: condenseErrorMessage(rawFailure),
      });
    }
  }

  const passed =
    Boolean(report?.success) && failedFiles === 0 && failedTests === 0 && failures.length === 0;

  // [분기 설명] 전체 테스트가 통과한 경우 컨텍스트 토큰을 최소화하기 위해 단 1줄 요약만 생성합니다.
  if (passed) {
    return {
      passed: true,
      totalFiles,
      failedFiles: 0,
      totalTests,
      passedTests,
      failedTests: 0,
      durationSeconds,
      failures: [],
      output: `[Test Compact] PASS | ${totalFiles} files, ${totalTests} tests, 0 failed (${durationSeconds}s)`,
    };
  }

  /** 파일별로 그룹화해 실패 항목만 압축 출력할 라인 배열 */
  const lines = [
    `[Test Compact] FAIL | ${failedFiles} failed files, ${failedTests} failed tests / ${totalTests} total (${durationSeconds}s)`,
  ];

  const groupedByFile = new Map();
  for (const failure of failures) {
    if (!groupedByFile.has(failure.file)) {
      groupedByFile.set(failure.file, []);
    }
    groupedByFile.get(failure.file).push(failure);
  }

  for (const [file, items] of groupedByFile.entries()) {
    lines.push(`- ${file}`);
    for (const item of items) {
      lines.push(`  * ${item.testName} -> ${item.message}`);
    }
  }

  return {
    passed: false,
    totalFiles,
    failedFiles,
    totalTests,
    passedTests,
    failedTests,
    durationSeconds,
    failures,
    output: lines.join('\n'),
  };
}

/**
 * 실제 워크스페이스에서 Vitest를 JSON 출력 모드로 실행하고 압축 요약 결과를 반환합니다.
 *
 * @param {{ workspaceRoot?: string, extraArgs?: string[] }} [options={}] - 실행 경로 및 추가 Vitest 인자
 * @returns {ReturnType<typeof formatVitestJsonReport>} 실행 및 포맷팅 결과
 */
export function runTestsCompact(options = {}) {
  const workspaceRoot = options.workspaceRoot || WORKSPACE_ROOT;
  const extraArgs = Array.isArray(options.extraArgs) ? options.extraArgs : [];
  const tempReportPath = join(
    tmpdir(),
    `mfe-vitest-report-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}.json`,
  );

  /** 로컬 설치된 Vitest CLI 진입점 경로 (Corepack 프롬프트 및 Windows 쉘 이슈 회피) */
  const localVitestEntry = resolve(workspaceRoot, 'node_modules', 'vitest', 'vitest.mjs');
  const vitestArgs = ['run', '--reporter=json', `--outputFile=${tempReportPath}`, ...extraArgs];

  const startedAt = Date.now();
  let spawnResult;

  try {
    // [분기 설명] 로컬 vitest.mjs가 존재하면 현재 Node 바이너리로 직접 실행해 크로스 플랫폼 호환성과 속도를 확보합니다.
    if (existsSync(localVitestEntry)) {
      spawnResult = spawnSync(process.execPath, [localVitestEntry, ...vitestArgs], {
        cwd: workspaceRoot,
        encoding: 'utf-8',
        stdio: 'pipe',
      });
    } else {
      spawnResult = spawnSync('pnpm', ['vitest', ...vitestArgs], {
        cwd: workspaceRoot,
        encoding: 'utf-8',
        stdio: 'pipe',
        shell: process.platform === 'win32',
      });
    }

    const elapsedMs = Date.now() - startedAt;

    // [분기 설명] JSON 리포트 파일이 정상 생성된 경우 stdout 노이즈와 무관하게 정확한 JSON 결과를 파싱합니다.
    if (existsSync(tempReportPath)) {
      const rawJson = readFileSync(tempReportPath, 'utf-8');
      const parsedReport = JSON.parse(rawJson);
      const summary = formatVitestJsonReport(parsedReport, { workspaceRoot, elapsedMs });

      // [분기 설명] 리포트는 통과로 보이나 프로세스 종료 코드가 0이 아닌 비정상 종료를 안전하게 실패로 승격합니다.
      if (summary.passed && spawnResult.status !== 0) {
        return {
          ...summary,
          passed: false,
          output: `[Test Compact] FAIL | Vitest 비정상 종료 (exitCode=${spawnResult.status})`,
        };
      }

      return summary;
    }

    const fallbackRaw = `${spawnResult.stderr || ''}\n${spawnResult.stdout || ''}`.trim();
    const tailLines = fallbackRaw.split(/\r?\n/).filter(Boolean).slice(-MAX_FALLBACK_OUTPUT_LINES);
    const durationSeconds = (Math.max(0, elapsedMs) / 1000).toFixed(1);

    return {
      passed: false,
      totalFiles: 0,
      failedFiles: 1,
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      durationSeconds,
      failures: [
        {
          file: '(vitest-runner)',
          testName: '(JSON 리포트 미생성)',
          message: tailLines.join(' | ') || `exitCode=${spawnResult.status ?? 'unknown'}`,
        },
      ],
      output: [
        `[Test Compact] FAIL | Vitest 실행 오류 (exitCode=${spawnResult.status ?? 'unknown'}, ${durationSeconds}s)`,
        ...tailLines.map((line) => `  ${line}`),
      ].join('\n'),
    };
  } finally {
    // [분기 설명] 임시 JSON 리포트 파일은 성공·실패 여부와 무관하게 항상 정리해 임시 디렉토리 누수를 방지합니다.
    if (existsSync(tempReportPath)) {
      try {
        unlinkSync(tempReportPath);
      } catch {
        // 임시 파일 정리 실패는 결과 반환을 방해하지 않습니다.
      }
    }
  }
}

// CLI 직접 실행 시 압축 결과만 출력하고 통과 여부에 따라 종료 코드 반환
if (isDirectExecution(import.meta.url)) {
  const rawArgs = process.argv.slice(2);
  const extraArgs = rawArgs[0] === '--' ? rawArgs.slice(1) : rawArgs;
  const summary = runTestsCompact({ extraArgs });
  console.log(summary.output);
  process.exit(summary.passed ? 0 : 1);
}
