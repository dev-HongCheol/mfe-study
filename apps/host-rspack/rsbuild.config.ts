/**
 * @file rsbuild.config.ts
 * @app host-rspack (Scope: host-rspack | Port: 3001)
 * @exposed false
 * @description Port 3001 고정, 3대 원격 앱(이종 Vite ESM 2종 + 동종 Rspack Global 1종) mf-manifest.json 동시 소비, shareStrategy: 'loaded-first', React 서브패스 포함 6종 싱글톤 통일 및 @mf-types 자동 소비를 구성하는 Rsbuild(Rspack) 설정입니다 ([Study 14 § 5]).
 */
import { pluginModuleFederation } from '@module-federation/rsbuild-plugin';
import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

export default defineConfig({
  source: {
    entry: {
      index: './src/main.ts',
    },
  },
  html: {
    // [Study 14 § 4.1] remote_shared(:3004) 오프라인 시 순수 DOM 폴백을 렌더링할 <template>을 포함한 커스텀 HTML 템플릿을 지정합니다.
    template: './index.html',
  },
  server: {
    port: 3001,
    strictPort: true,
    cors: {
      origin: '*',
    },
  },
  tools: {
    rspack: {
      watchOptions: {
        // [Study 04 #04 ⑥] @mf-types 자동 다운로드·갱신 시 Rspack 파일 워처의 무한 재컴파일 루프를 차단합니다.
        ignored: ['**/node_modules/**', '**/@mf-types/**', '**/.mf/**'],
      },
    },
  },
  plugins: [
    pluginReact(),
    pluginModuleFederation({
      name: 'host_rspack',
      // [Study 14 § 5] loaded-first 전략으로 오프라인 도메인 리모트(:3002/:3003)가 호스트 초기 부팅을 차단하는 현상을 방지하고 호스트 싱글톤을 최우선 재사용합니다.
      shareStrategy: 'loaded-first',
      dev: {
        // [Study 04 #04 ④] 정적 remotes 구조에서 불필요한 16322 WebSocket 동적 타입 힌트 클라이언트 주입을 차단합니다.
        disableDynamicRemoteTypeHints: true,
      },
      dts: {
        consumeTypes: {
          typesOnBuild: true,
          abortOnError: false,
        },
      },
      remotes: {
        // 이종 Vite 7 ESM 공급자 2종 + 동종 Rsbuild/Rspack Global 공급자 1종을 mf-manifest.json 정본으로 소비합니다.
        remote_shared: 'remote_shared@http://localhost:3004/mf-manifest.json',
        remote_products: 'remote_products@http://localhost:3002/mf-manifest.json',
        remote_cart: 'remote_cart@http://localhost:3003/mf-manifest.json',
      },
      shared: {
        react: {
          singleton: true,
          requiredVersion: '^19.1.0',
        },
        // [이종 번들러 방어] Vite Dev(ESM) 공급자와 Rspack 호스트 간 React Automatic JSX Transform 서브패스 공유 경합(jsxDEV is not a function)을 차단합니다.
        'react/jsx-runtime': {
          singleton: true,
          requiredVersion: '^19.1.0',
        },
        'react/jsx-dev-runtime': {
          singleton: true,
          requiredVersion: '^19.1.0',
        },
        'react-dom': {
          singleton: true,
          requiredVersion: '^19.1.0',
        },
        'react-dom/client': {
          singleton: true,
          requiredVersion: '^19.1.0',
        },
        '@tanstack/react-query': {
          singleton: true,
          requiredVersion: '^5.74.4',
        },
      },
    }),
  ],
});
