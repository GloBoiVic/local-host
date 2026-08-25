import { describe, expect, it } from 'vitest';
import { TandemAPI, resolveApiListenHost } from '../server';
import { createMockContext } from './helpers';

describe('API listen host', () => {
  it('defaults to loopback', () => {
    expect(resolveApiListenHost({})).toBe('127.0.0.1');
  });

  it('rejects an explicitly configured wider host', () => {
    expect(() => resolveApiListenHost({ general: { apiListenHost: '0.0.0.0' } })).toThrow(/must bind to 127\.0\.0\.1/);
  });

  it('actually listens on loopback when started', async () => {
    const context = createMockContext();
    const api = new TandemAPI({ win: context.win as any, registry: context as any, port: 0 });

    await api.start();
    try {
      const address = api.getHttpServer()?.address();
      expect(address).not.toBeNull();
      expect(typeof address).toBe('object');
      expect((address as { address: string }).address).toBe('127.0.0.1');
    } finally {
      api.stop();
    }
  });
});
