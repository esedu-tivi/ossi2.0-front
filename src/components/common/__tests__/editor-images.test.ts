// Images pasted or chosen in the editor: shown at once, then given their OSSI address, or
// taken away with a message when the upload fails.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { insertImages, type ImageEditor } from '../editor-images';

type Node = { type: string; url?: string; uploadId?: string | null; children: unknown[] };

/** An editor of top-level nodes only, enough for images. */
function fakeEditor() {
  const nodes: Node[] = [];
  const editor: ImageEditor = {
    tf: {
      insertNodes: inserted => nodes.push(...(inserted as Node[])),
      setNodes: (props, { at }) => Object.assign(nodes[at[0]], props),
      removeNodes: ({ at }) => nodes.splice(at[0], 1),
    },
    api: {
      nodes: ({ match }) => nodes.map((node, i) => [node, [i]] as [unknown, number[]]).filter(([node]) => match(node)),
    },
  };
  return { editor, nodes };
}

beforeAll(() => {
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:http://localhost/${++n}`);
  URL.revokeObjectURL = vi.fn();
});

const file = (name: string) => new File(['x'], name, { type: 'image/png' });

describe('insertImages', () => {
  it('shows each image at once and gives it its address when uploaded', async () => {
    const { editor, nodes } = fakeEditor();
    let finish!: (url: string) => void;
    const upload = vi.fn(() => new Promise<string>(resolve => { finish = resolve; }));
    const done = vi.fn();
    const inserting = insertImages(editor, [file('a.png')], upload, done);

    expect(nodes[0]).toMatchObject({ type: 'img', url: 'blob:http://localhost/1' });
    expect(nodes[0].uploadId).toBeTruthy();
    expect(nodes[1]).toMatchObject({ type: 'p' });

    finish('/images/abc');
    await inserting;
    expect(nodes[0]).toMatchObject({ type: 'img', url: '/images/abc', uploadId: null });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/1');
    expect(done).toHaveBeenCalledWith([]);
  });

  it('takes away an image whose upload fails and tells why', async () => {
    const { editor, nodes } = fakeEditor();
    const upload = vi.fn(async (f: File) => {
      if (f.name === 'iso.png') throw new Error('Kuva on liian suuri (enintään 5 Mt).');
      return '/images/ok';
    });
    const done = vi.fn();
    await insertImages(editor, [file('ok.png'), file('iso.png')], upload, done);
    expect(nodes.filter(n => n.type === 'img').map(n => n.url)).toEqual(['/images/ok']);
    expect(done).toHaveBeenCalledWith(['Kuva on liian suuri (enintään 5 Mt).']);
  });

  it('does nothing to an image removed while it uploaded', async () => {
    const { editor, nodes } = fakeEditor();
    let finish!: (url: string) => void;
    const inserting = insertImages(editor, [file('a.png')], () => new Promise(resolve => { finish = resolve; }), vi.fn());
    nodes.splice(0, 1);
    finish('/images/abc');
    await inserting;
    expect(nodes.some(n => n.type === 'img')).toBe(false);
  });
});
