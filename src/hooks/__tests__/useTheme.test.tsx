import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTheme } from '../useTheme';

const systemDark = (dark: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never;
};

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('follows the system by default', () => {
    systemDark(true);
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('system');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('remembers a chosen theme and applies it', () => {
    systemDark(true);
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('light'));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(localStorage.getItem('ossi:theme')).toBe('light');

    // A new page starts with the chosen theme.
    const again = renderHook(() => useTheme());
    expect(again.result.current.theme).toBe('light');
  });

  it('forgets the choice when going back to the system', () => {
    systemDark(false);
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('dark'));
    expect(document.documentElement).toHaveClass('dark');
    act(() => result.current.setTheme('system'));
    expect(localStorage.getItem('ossi:theme')).toBeNull();
    expect(document.documentElement).not.toHaveClass('dark');
  });
});
