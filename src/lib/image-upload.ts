// Images in the rich text of themes and projects: a large image is made smaller in the
// browser and uploaded to OSSI (POST /images, teachers only); the text keeps its address.
// The address is beside the GraphQL address: /graphql → /images, /api/graphql → /api/images.

const graphqlUrl = import.meta.env.VITE_GRAPHQL_URL || '/graphql';
export const IMAGE_BASE = graphqlUrl.replace(/\/graphql\/?$/, '/images');

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
/** The server's limit for one image. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** The longer side of an image made smaller. */
export const MAX_IMAGE_SIDE = 1600;
/** An image as small as this, in bytes and size, is uploaded as it is. */
const SMALL_ENOUGH = 500 * 1024;

export class ImageUploadError extends Error {}

/** The image files of a paste, a drop or a file field. */
export const imageFiles = (data: { files: FileList | null } | null | undefined): File[] =>
  [...(data?.files ?? [])].filter(file => file.type.startsWith('image/'));

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));

/**
 * The image to upload: a GIF (it may be animated) and a small image as they are; a large one
 * scaled so that its longer side is at most MAX_IMAGE_SIDE, as WebP (JPEG where the browser
 * cannot make WebP, PNG for a PNG, which may be transparent).
 */
export async function shrinkImage(file: File): Promise<Blob> {
  if (file.type === 'image/gif') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageUploadError('Kuvaa ei voitu lukea.');
  }
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= SMALL_ENOUGH) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = await toBlob(canvas, 'image/webp', 0.85);
  if (webp?.type === 'image/webp') return webp.size < file.size ? webp : file;
  const fallback = await toBlob(canvas, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
  return fallback && fallback.size < file.size ? fallback : file;
}

/** Uploads an image file (made smaller first) and gives its address for the text. */
export async function uploadImage(file: File): Promise<string> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) throw new ImageUploadError('Kuvan pitää olla PNG-, JPEG-, WebP- tai GIF-kuva.');
  const image = await shrinkImage(file);
  if (image.size > MAX_IMAGE_BYTES) throw new ImageUploadError('Kuva on liian suuri (enintään 5 Mt).');
  let response: Response;
  try {
    response = await fetch(IMAGE_BASE, {
      method: 'POST',
      headers: { Authorization: sessionStorage.getItem('mutatedToken') ?? '', 'Content-Type': image.type || file.type },
      body: image,
    });
  } catch {
    throw new ImageUploadError('Kuvan tallennus epäonnistui. Tarkista yhteys ja yritä uudelleen.');
  }
  const body = await response.json().catch(() => null) as { success?: boolean; id?: string; message?: string } | null;
  if (!response.ok || !body?.success || !body.id) throw new ImageUploadError(body?.message ?? 'Kuvan tallennus epäonnistui.');
  return `${IMAGE_BASE}/${body.id}`;
}
