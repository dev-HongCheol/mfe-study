/**
 * @file setup.ts
 * @app remote-cart (Scope: cart | Port: 3003)
 * @exposed false
 * @description Vitest v4 jsdom 테스트 환경 초기화, jest-dom 매처 등록, MSW 서버 생명주기 제어 및 픽스처·공유 쿼리 캐시·스토리지 초기화를 수행합니다.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { resetMockCartFixtures } from './msw/handlers';
import { server } from './msw/server';
import { sharedQueryClient } from './stubs/remote-shared-utils';

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMockCartFixtures();
  sharedQueryClient.clear();
  // [분기 설명] jsdom 환경에서 이전 테스트의 로컬 스토리지 잔존 상태가 다음 테스트에 누수되지 않도록 매번 초기화합니다.
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});

afterAll(() => {
  server.close();
});
