import { randomUUID } from 'node:crypto';
import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Logger,
  Param,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import sharp from 'sharp';
import { CurrentUser, Public, Roles } from '../auth/auth.guard.js';
import type { AuthUser } from '../auth/session.service.js';
import { AppError } from '../common/app-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { StorageService } from './storage.service.js';

const MAX_BYTES = 4 * 1024 * 1024;
const FORMATS = ['jpeg', 'png', 'webp'];

@Controller()
export class LogoController {
  private readonly logger = new Logger('Logo');

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly limits: RateLimitService,
  ) {}

  @Roles('OWNER')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  @Post('businesses/:businessId/logo')
  async upload(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    await this.limits.hit('logo', user.id, 30, 3600);
    const image = await reencode(file?.buffer);
    const name = `${randomUUID()}.webp`;
    await this.storage.put(`logos/${businessId}/${name}`, image, 'image/webp');
    const logoUrl = `/api/v1/public/logos/${businessId}/${name}`;
    await this.replace(businessId, logoUrl);
    return { logoUrl };
  }

  @Roles('OWNER')
  @HttpCode(204)
  @Delete('businesses/:businessId/logo')
  async remove(@Param('businessId') businessId: string) {
    await this.replace(businessId, null);
  }

  // The name changes with every upload, so browsers may keep it forever
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @Public()
  @Get('public/logos/:owner/:name')
  async show(@Param('owner') owner: string, @Param('name') name: string) {
    const valid = /^[a-z0-9]+$/.test(owner) && /^[a-f0-9-]{36}\.webp$/.test(name);
    const stream = valid ? await this.storage.get(`logos/${owner}/${name}`) : null;
    if (!stream) throw new AppError(404, 'NOT_FOUND', 'Image not found');
    return new StreamableFile(stream, { type: 'image/webp' });
  }

  private async replace(businessId: string, logoUrl: string | null) {
    const before = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId } });
    await this.prisma.business.update({ where: { id: businessId }, data: { logoUrl } });
    if (!before.logoUrl) return;
    const key = before.logoUrl.replace('/api/v1/public/', '');
    // A leftover file is harmless: never fail the request for it
    await this.storage
      .delete(key)
      .catch((error: Error) => this.logger.warn(`Old logo not deleted: ${error.message}`));
  }
}

/** Decoding and encoding again removes hidden data (GPS, scripts) and proves it is an image. */
async function reencode(input: Buffer | undefined) {
  try {
    const image = sharp(input, { limitInputPixels: 40_000_000 });
    if (!input || !FORMATS.includes((await image.metadata()).format)) throw new Error('format');
    return await image
      .rotate()
      .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new AppError(400, 'BAD_IMAGE', 'Send a JPEG, PNG or WebP image');
  }
}
