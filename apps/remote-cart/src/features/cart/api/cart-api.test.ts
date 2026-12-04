/**
 * @file cart-api.test.ts
 * @app remote-cart (Scope: cart | Port: 3003)
 * @exposed false
 * @description [TC-01/TC-02/EC-01] GET /api/cart, POST /api/cart, DELETE /api/cart/:id HTTP 호출, Zod 언래핑, 표준 AbortSignal 진행 중(in-flight)/사전 취소 및 setup.ts 몽키패치 회귀 단위 테스트입니다.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { http, HttpResponse, delay } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../testing/msw/server';
import {
  delayWithSignal,
  deleteCartItemApi,
  fetchCartItems,
  postIncrementCartItem,
} from './cart-api';

/** 테스트 셋업 파일 경로 (jsdom AbortSignal 몽키패치 회귀 검사용) */
const SETUP_FILE_PATH = resolve(import.meta.dirname, '../../../testing/setup.ts');

describe('cart-api (TC-02)', () => {
  it('TC-02: fetchCartItems는 지정 사용자의 장바구니 항목 배열을 Zod 검증 후 언래핑 반환한다', async () => {
    const items = await fetchCartItems({ userId: 'user-1' });

    expect(items).toHaveLength(2);
    expect(items[0]?.productName).toBe('기계식 무선 키보드 Pro');
    expect(items[0]?.createdAt).toBeTruthy();
  });

  it('TC-02: postIncrementCartItem은 POST /api/cart를 호출해 수량이 누적된 항목을 반환한다', async () => {
    const updated = await postIncrementCartItem({
      userId: 'user-1',
      productId: 1,
      quantity: 1,
      addedFromHost: 'rspack',
    });

    expect(updated.productId).toBe(1);
    expect(updated.quantity).toBe(2);
    expect(updated.addedFromHost).toBe('rspack');
  });

  it('TC-02: deleteCartItemApi는 단건 삭제(id)와 전체 비우기(all) 응답을 정확히 언래핑한다', async () => {
    const singleResult = await deleteCartItemApi({ targetId: 1, userId: 'user-1' });
    expect(singleResult).toEqual({ deletedId: 1, deletedCount: 1 });

    const allResult = await deleteCartItemApi({ targetId: 'all', userId: 'user-1' });
    expect(allResult).toEqual({ deletedId: 'all', deletedCount: 1 });
  });

  it('TC-02: delayWithSignal은 대기 중 AbortController.abort() 호출 시 즉시 타이머를 해제하고 AbortError로 거부한다', async () => {
    const controller = new AbortController();
    const delayPromise = delayWithSignal(1500, controller.signal);

    controller.abort();

    await expect(delayPromise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('TC-01: fetchCartItems 진행 중(in-flight) HTTP 요청 도중 AbortController.abort()가 호출되면 표준 AbortError로 즉시 중단된다', async () => {
    server.use(
      http.get('http://localhost:4000/api/cart', async () => {
        await delay(500);
        return HttpResponse.json({
          success: true,
          data: [],
        });
      }),
    );

    const controller = new AbortController();
    const requestPromise = fetchCartItems({ userId: 'user-1', signal: controller.signal });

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
      http.get('http://localhost:4000/api/cart', () => {
        requestCount += 1;
        return HttpResponse.json({
          success: true,
          data: [],
        });
      }),
    );

    const controller = new AbortController();
    controller.abort();

    await expect(
      fetchCartItems({ userId: 'user-1', signal: controller.signal }),
    ).rejects.toMatchObject({
      code: 'AbortError',
    });
    expect(requestCount).toBe(0);
  });
});
