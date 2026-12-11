// Whether a loaded form has changes not saved yet, e.g. for asking before another theme or
// project is opened in its place.
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * `fields` are the form's values other than the rich text editors', compared with those when
 * the form became `ready` (loaded). The editors report the loaded text in their own form
 * through `editorLoaded` (PlateEditor's onLoaded), and the user's edits through `editorChange`.
 */
export function useUnsavedChanges(ready: boolean, fields: unknown, onChange?: (dirty: boolean) => void) {
  const snapshot = JSON.stringify(fields);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const editorBase = useRef<Record<string, string>>({});
  const editorLast = useRef<Record<string, string>>({});

  useEffect(() => {
    if (ready && baseline === null) setBaseline(snapshot);
  }, [ready, baseline, snapshot]);

  const dirty = baseline !== null && (snapshot !== baseline || editorDirty);

  useEffect(() => {
    onChange?.(dirty);
  }, [dirty, onChange]);

  const editorLoaded = useCallback((field: string, html: string) => {
    editorBase.current[field] = html;
    editorLast.current[field] = html;
  }, []);

  const editorChange = useCallback((field: string, html: string) => {
    editorLast.current[field] = html;
    // Without a loaded value (an editor not telling it) the first output is the baseline.
    if (!(field in editorBase.current)) {
      editorBase.current[field] = html;
      return;
    }
    setEditorDirty(Object.keys(editorLast.current).some(key => editorLast.current[key] !== editorBase.current[key]));
  }, []);

  /** After saving: the saved values are the new baseline. */
  const markSaved = useCallback(() => {
    setBaseline(snapshot);
    editorBase.current = { ...editorLast.current };
    setEditorDirty(false);
  }, [snapshot]);

  return { dirty, editorLoaded, editorChange, markSaved };
}
