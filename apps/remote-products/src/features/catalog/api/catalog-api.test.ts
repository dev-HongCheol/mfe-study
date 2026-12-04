/**
 * @file catalog-api.test.ts
 * @app remote-products (Scope: products | Port: 3002)
 * @exposed false
 * @description [TC-01/TC-02/EC-01] fetchProducts, postAddToCart API 호출, 표준 AbortSignal 진행 중(in-flight)/사전 취소 및 setup.ts 몽키패치 회귀 단위 테스트입니다.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { http, HttpResponse, delay } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../testing/msw/server';
import { delayWithSignal, fetchProducts, postAddToCart } from './catalog-api';

/** 테스트 셋업 파일 경로 (jsdom AbortSignal 몽키패치 회귀 검사용) */
const SETUP_FILE_PATH = resolve(import.meta.dirname, '../../../testing/setup.ts');

describe('catalog-api (TC-02)', () => {
  it('TC-02: fetchProducts는 카테고리 및 검색어 쿼리로 상품을 필터링하고 표준 응답 봉투를 언래핑한다', async () => {
    const products = await fetchProducts({
      category: 'electronics',
      search: '키보드',
    });

    expect(products).toHaveLength(1);
    expect(products[0]?.name).toBe('기계식 무선 키보드 Pro');
    expect(products[0]?.price).toBe(129000);
  });

  it('TC-02: postAddToCart는 POST /api/cart 요청을 전송하고 추가된 장바구니 항목(CartItemView)을 반환한다', async () => {
    const addedItem = await postAddToCart({
      userId: 'user-1',
      productId: 1,
      quantity: 2,
      addedFromHost: 'standalone',
    });

    expect(addedItem.userId).toBe('user-1');
    expect(addedItem.productId).toBe(1);
    expect(addedItem.productName).toBe('기계식 무선 키보드 Pro');
    expect(addedItem.quantity).toBe(2);
    expect(addedItem.addedFromHost).toBe('standalone');
  });

  it('TC-02: delayWithSignal 진행 도중 AbortController.abort()가 호출되면 즉시 AbortError로 중단된다', async () => {
    const controller = new AbortController();
    const promise = delayWithSignal(1500, controller.signal);

    setTimeout(() => {
      controller.abort();
    }, 20);

    await expect(promise).rejects.toThrow();
  });

  it('TC-01: fetchProducts 진행 중(in-flight) HTTP 요청 도중 AbortController.abort()가 호출되면 표준 AbortError로 즉시 중단된다', async () => {
    server.use(
      http.get('http://localhost:4000/api/products', async () => {
        await delay(500);
        return HttpResponse.json({
          success: true,
          data: [],
        });
      }),
    );

    const controller = new AbortController();
    const requestPromise = fetchProducts({ signal: controller.signal });

    setTimeout(() => {
      controller.abort();
    }, 20);

    await expect(requestPromise).rejects.toMatchObject({ code: 'AbortError' });
  });

  it('TC-02: testing/setup.ts에 구 Vitest v3용 Request/fetch 몽키패치가 존재하지 않아야 한다', () => {
    expect(globalThis.Request.name).not.toBe('JsdomCompatibleRequest');

    const setupSource = readFileSync(SETUP_FILE_PATH, 'utf-8');
    expect(setupSource).not.toContain('JsdomCompatibleRequest');
    expect(setupSource).not.toContain('OriginalRequest');
    expect(setupSource).not.toContain('OriginalFetch');
  });

  it('EC-01: 이미 취소된(pre-aborted) AbortSignal 전달 시 네트워크 핸들러를 호출하지 않고 즉시 AbortError로 중단된다', async () => {
    let requestCount = 0;
    server.use(
      http.get('http://localhost:4000/api/products', () => {
        requestCount += 1;
        return HttpResponse.json({
          success: true,
          data: [],
        });
      }),
    );

    const controller = new AbortController();
    controller.abort();

    await expect(fetchProducts({ signal: controller.signal })).rejects.toMatchObject({
      code: 'AbortError',
    });
    expect(requestCount).toBe(0);
  });
});
