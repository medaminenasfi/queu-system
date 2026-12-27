import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import sharp from 'sharp';
import { AppError } from '../common/app-error.js';

const FORMATS = ['jpeg', 'png', 'webp'];
export const ONE_IMAGE: MulterOptions = { limits: { fileSize: 4 * 1024 * 1024, files: 1 } };

/** Decoding and encoding again removes hidden data (GPS, scripts) and proves it is an image. */
export async function reencode(input: Buffer | undefined, width: number, height: number) {
  try {
    const image = sharp(input, { limitInputPixels: 40_000_000 });
    if (!input || !FORMATS.includes((await image.metadata()).format)) throw new Error('format');
    return await image
      .rotate()
      .resize(width, height, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new AppError(400, 'BAD_IMAGE', 'Send a JPEG, PNG or WebP image');
  }
}
