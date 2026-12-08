import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppError } from './app-error.js';

const webpSignature = buffer => buffer.length >= 12
  && buffer.toString('ascii', 0, 4) === 'RIFF'
  && buffer.toString('ascii', 8, 12) === 'WEBP';

export function createListingImageStorage(storageDir) {
  async function remove(imageIds) {
    await Promise.all(imageIds.map(id => unlink(join(storageDir, `${id}.webp`)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    })));
  }

  async function writeBuffers(buffers) {
    await mkdir(storageDir, { recursive: true, mode: 0o700 });
    const imageIds = [];
    try {
      for (const buffer of buffers) {
        const id = randomUUID();
        await writeFile(join(storageDir, `${id}.webp`), buffer, { flag: 'wx', mode: 0o600 });
        imageIds.push(id);
      }
      return imageIds;
    } catch (error) {
      await remove(imageIds);
      throw error;
    }
  }

  return {
    async saveBuffers(buffers) {
      const valid = Array.isArray(buffers) ? buffers : [];
      for (const buffer of valid) {
        if (!Buffer.isBuffer(buffer) || buffer.length < 12 || buffer.length > 1_200_000 || !webpSignature(buffer)) {
          throw new AppError(422, 'LISTING_IMAGE_INVALID', 'Cada fotografía debe ser WebP y pesar menos de 1,2 MB.');
        }
      }
      return writeBuffers(valid);
    },
    async saveDataUrls(dataUrls) {
      const buffers = dataUrls.map(value => {
        const match = /^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
        if (!match) throw new AppError(422, 'LISTING_IMAGE_INVALID', 'Una de las fotografías no tiene un formato válido.');
        const buffer = Buffer.from(match[1], 'base64');
        if (buffer.length < 12 || buffer.length > 1_200_000 || !webpSignature(buffer)) {
          throw new AppError(422, 'LISTING_IMAGE_INVALID', 'Cada fotografía debe ser WebP y pesar menos de 1,2 MB.');
        }
        return buffer;
      });

      return writeBuffers(buffers);
    },
    remove,
    async read(imageId) {
      if (!/^[0-9a-f-]{36}$/i.test(imageId)) return null;
      try {
        return await readFile(join(storageDir, `${imageId}.webp`));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
  };
}
