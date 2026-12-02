/**
 * @file vitest-v4-config.test.ts
 * @app mfe-study-root (Scope: root)
 * @exposed false
 * @description [TC-01, EC-01] 중앙 pnpm catalog의 Vitest v4 업그레이드, Node 최소 버전(>=22.12.0) 및 루트 문서 버전 표기 정합성을 검증하는 단위 테스트입니다.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** 워크스페이스 루트 절대 경로 상수 */
const WORKSPACE_ROOT = resolve(import.meta.dirname, '../..');

/**
 * 워크스페이스 루트 기준 상대 경로의 텍스트 파일을 UTF-8로 읽어 반환합니다.
 *
 * @param relativePath - 워크스페이스 루트 기준 상대 파일 경로
 * @returns 파일 원문 문자열
 */
function readWorkspaceFile(relativePath: string): string {
  return readFileSync(resolve(WORKSPACE_ROOT, relativePath), 'utf-8');
}

describe('Vitest v4 업그레이드 및 버전 정합성 검증 (TC-01, EC-01)', () => {
  it('TC-01: pnpm-workspace.yaml catalog의 vitest 범위가 ^4.x이고 실제 설치된 vitest 메이저 버전이 4이다', () => {
    const workspaceYaml = readWorkspaceFile('pnpm-workspace.yaml');
    const vitestPkg = JSON.parse(readWorkspaceFile('node_modules/vitest/package.json')) as {
      version: string;
    };

    expect(workspaceYaml).toMatch(/^\s*vitest:\s*\^4\.\d+\.\d+/m);
    expect(Number(vitestPkg.version.split('.')[0])).toBe(4);
  });

  it('TC-01: 루트 package.json의 engines.node가 Vitest v4 최소 요구 버전(>=22.12.0)으로 정렬되어 있다', () => {
    const rootPkg = JSON.parse(readWorkspaceFile('package.json')) as {
      engines?: { node?: string };
    };

    expect(rootPkg.engines?.node).toBe('>=22.12.0');
  });

  it('EC-01: README.md와 Study 06 문서의 Node.js 및 vitest 버전 표기가 현행 버전과 일치한다', () => {
    const readme = readWorkspaceFile('README.md');
    const study06 = readWorkspaceFile('docs/study/06-workspace-and-harness-setup-guide.md');

    expect(readme).not.toContain('`v22.5.0`');
    expect(readme).toContain('`v22.12.0`');

    expect(study06).not.toContain('v22.5.0');
    expect(study06).toContain('v22.12.0');
    expect(study06).not.toContain('vitest: ^3.0.5');
    expect(study06).toMatch(/vitest:\s*\^4\.\d+\.\d+/);
  });
});
