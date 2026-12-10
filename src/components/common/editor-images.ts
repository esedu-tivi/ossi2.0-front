// Images pasted, dropped or chosen in the rich text editor: each is shown at once from the
// browser's own copy and uploaded; when the upload is done, the image gets its OSSI address.
// An image still uploading has a blob: address, which is not saved (plate-editor-html.ts).

/** The editor calls needed here (Plate's editor API). */
export interface ImageEditor {
  tf: {
    insertNodes: (nodes: unknown[], options?: unknown) => void;
    setNodes: (props: Record<string, unknown>, options: { at: number[] }) => void;
    removeNodes: (options: { at: number[] }) => void;
  };
  api: {
    nodes: (options: { at: number[]; match: (node: unknown) => boolean }) => Iterable<[unknown, number[]]>;
  };
}

let nextUploadId = 0;

const pathOf = (editor: ImageEditor, uploadId: string) =>
  [...editor.api.nodes({ at: [], match: node => (node as { uploadId?: string }).uploadId === uploadId })][0]?.[1];

/**
 * Inserts the images and uploads them. `onDone` is called once all have finished, with the
 * error messages of those that failed (their images are taken away).
 */
export async function insertImages(
  editor: ImageEditor,
  files: File[],
  upload: (file: File) => Promise<string>,
  onDone: (errors: string[]) => void,
) {
  const errors: string[] = [];
  await Promise.all(files.map(async file => {
    const uploadId = `upload-${++nextUploadId}`;
    const preview = URL.createObjectURL(file);
    editor.tf.insertNodes([
      { type: 'img', url: preview, uploadId, children: [{ text: '' }] },
      { type: 'p', children: [{ text: '' }] },
    ]);
    try {
      const url = await upload(file);
      const at = pathOf(editor, uploadId);
      // The image may have been removed while it was uploading.
      if (at) editor.tf.setNodes({ url, uploadId: null }, { at });
    } catch (error) {
      const at = pathOf(editor, uploadId);
      if (at) editor.tf.removeNodes({ at });
      errors.push(error instanceof Error ? error.message : String(error));
    } finally {
      URL.revokeObjectURL(preview);
    }
  }));
  onDone(errors);
}
