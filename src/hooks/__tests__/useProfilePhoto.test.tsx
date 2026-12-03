import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const account = { homeAccountId: 'abc' };
const acquireTokenSilent = vi.fn().mockResolvedValue({ accessToken: 'token' });
let accounts: unknown[] = [account];

vi.mock('@azure/msal-react', () => ({
  useMsal: () => ({ instance: { getActiveAccount: () => null, acquireTokenSilent }, accounts }),
}));

import { useProfilePhoto } from '../useProfilePhoto';

describe('useProfilePhoto', () => {
  beforeEach(() => {
    sessionStorage.clear();
    accounts = [account];
    acquireTokenSilent.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reads the Microsoft 365 photo from Graph once and keeps it in the tab', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['kuva'], { type: 'image/jpeg' }) });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useProfilePhoto());
    await waitFor(() => expect(result.current).toMatch(/^data:image\/jpeg;base64,/));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('graph.microsoft.com/v1.0/me/photos'), { headers: { Authorization: 'Bearer token' } });

    const again = renderHook(() => useProfilePhoto());
    expect(again.result.current).toBe(result.current);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('has no photo when the user has none', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    const { result } = renderHook(() => useProfilePhoto());
    await waitFor(() => expect(acquireTokenSilent).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it('does not ask Graph after a dev login (no Microsoft account)', () => {
    accounts = [];
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useProfilePhoto());
    expect(result.current).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
