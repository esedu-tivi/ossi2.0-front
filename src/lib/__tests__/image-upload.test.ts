// Uploading an image of a theme or a project: the type is checked, a large image is made
// smaller, and the server's answer gives the address or the message.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_BASE, imageFiles, shrinkImage, uploadImage } from '../image-upload';

const png = (bytes = 10) => new File([new Uint8Array(bytes)], 'kuva.png', { type: 'image/png' });

beforeEach(() => {
  sessionStorage.setItem('mutatedToken', 'opettajan-token');
  // A small image: jsdom has no image decoding.
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })));
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('image upload', () => {
  it('takes only the image files of a paste', () => {
    const files = [png(), new File(['x'], 'muistio.txt', { type: 'text/plain' })];
    expect(imageFiles({ files: files as unknown as FileList }).map(f => f.name)).toEqual(['kuva.png']);
    expect(imageFiles(null)).toEqual([]);
  });

  it('keeps a GIF and a small image as they are', async () => {
    const gif = new File(['GIF89a'], 'a.gif', { type: 'image/gif' });
    expect(await shrinkImage(gif)).toBe(gif);
    const small = png();
    expect(await shrinkImage(small)).toBe(small);
  });

  it('tells when an image cannot be read', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('bad'); }));
    await expect(shrinkImage(png())).rejects.toThrow('Kuvaa ei voitu lukea.');
  });

  it('sends the image with the login and gives its address', async () => {
    const fetchMock = vi.fn(async () => Response.json({ success: true, id: 'abc' }, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await uploadImage(png())).toBe(`${IMAGE_BASE}/abc`);
    expect(IMAGE_BASE).toMatch(/\/images$/);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(IMAGE_BASE);
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Authorization: 'opettajan-token', 'Content-Type': 'image/png' });
  });

  it('refuses other files, and tells the server\'s message', async () => {
    await expect(uploadImage(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }))).rejects.toThrow('PNG-, JPEG-, WebP- tai GIF-kuva');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ success: false, message: 'Vain opettaja voi lisätä kuvia.' }, { status: 403 })));
    await expect(uploadImage(png())).rejects.toThrow('Vain opettaja voi lisätä kuvia.');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(uploadImage(png())).rejects.toThrow('Tarkista yhteys');
  });
});
