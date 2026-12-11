import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useUnsavedChanges } from '../useUnsavedChanges';

describe('useUnsavedChanges', () => {
  it('compares the fields with those when loaded, and the editors with their loaded text', () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(({ ready, name }) => useUnsavedChanges(ready, { name }, onChange), {
      initialProps: { ready: false, name: '' },
    });
    rerender({ ready: true, name: 'Python' });
    expect(result.current.dirty).toBe(false);

    rerender({ ready: true, name: 'Python 2' });
    expect(result.current.dirty).toBe(true);
    rerender({ ready: true, name: 'Python' });
    expect(result.current.dirty).toBe(false);

    act(() => result.current.editorLoaded('description', '<p>Teksti</p>'));
    act(() => result.current.editorChange('description', '<p>Teksti</p>'));
    expect(result.current.dirty).toBe(false);
    act(() => result.current.editorChange('description', '<p>Teksti!</p>'));
    expect(result.current.dirty).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(true);

    act(() => result.current.markSaved());
    expect(result.current.dirty).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });
});
