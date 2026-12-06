/**
 * @file server.ts
 * @app host-rspack (Scope: host-rspack | Port: 3001)
 * @exposed false
 * @description Vitest Node/jsdom 환경에서 HTTP 요청을 가로채는 MSW v2 서버 인스턴스입니다.
 */
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/** host-rspack 테스트용 MSW 서버 인스턴스 */
export const server = setupServer(...handlers);
