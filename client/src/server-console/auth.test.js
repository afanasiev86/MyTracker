import { beforeEach, describe, expect, it, vi } from 'vitest';

const adapter = vi.hoisted(() => ({
  init: vi.fn(), updateToken: vi.fn(), hasResourceRole: vi.fn(), logout: vi.fn(), token: 'test-token',
}));
vi.mock('keycloak-js', () => ({ default: class { constructor() { return adapter; } } }));

describe('Вход в приложение Сервер', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    adapter.init.mockResolvedValue(true);
  });

  it('включает код авторизации с S256 и проверяет роль приложения', async () => {
    const auth = await import('./auth.js');
    adapter.hasResourceRole.mockReturnValue(true);
    await auth.initialize();

    expect(adapter.init).toHaveBeenCalledWith(expect.objectContaining({
      flow: 'standard', pkceMethod: 'S256', redirectUri: new URL('/server/', location.origin).href,
    }));
    expect(adapter.hasResourceRole).toHaveBeenCalledWith('administrator', 'server-console');
    expect(auth.getStatus()).toBe('ready');
    expect(await auth.getAccessToken()).toBe('test-token');
    expect(adapter.updateToken).toHaveBeenCalledWith(30);
  });

  it('отказывает пользователю без роли и при отзыве роли', async () => {
    const auth = await import('./auth.js');
    adapter.hasResourceRole.mockReturnValue(false);
    await auth.initialize();
    expect(auth.getStatus()).toBe('forbidden');
    await expect(auth.getAccessToken()).rejects.toThrow('Администратор');

    adapter.hasResourceRole.mockReturnValue(true);
    adapter.onAuthRefreshSuccess();
    expect(auth.getStatus()).toBe('ready');
    auth.reportDenied(403);
    expect(auth.getStatus()).toBe('forbidden');
  });
});
