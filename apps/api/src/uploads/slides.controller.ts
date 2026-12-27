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
import { effectivePlan, hasFeature, MAX_SLIDES, type Slide } from '@dowr/shared';
import { type CurrentMembership, Member, Public, Roles } from '../auth/auth.guard.js';
import { AppError } from '../common/app-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LiveService } from '../queues/live.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { ONE_IMAGE, reencode } from './image.js';
import { StorageService } from './storage.service.js';

/** Pictures shown on the TV screens of a business. */
@Roles('OWNER', 'MANAGER')
@Controller()
export class SlidesController {
  private readonly logger = new Logger('Slides');

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly limits: RateLimitService,
    private readonly live: LiveService,
  ) {}

  @Get('businesses/:businessId/slides')
  async list(@Param('businessId') businessId: string): Promise<Slide[]> {
    return this.prisma.slide.findMany({
      where: { businessId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, url: true },
    });
  }

  @UseInterceptors(FileInterceptor('file', ONE_IMAGE))
  @Post('businesses/:businessId/slides')
  async upload(
    @Param('businessId') businessId: string,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<Slide> {
    await this.limits.hit('slide', businessId, 60, 3600);
    const image = await reencode(file?.buffer, 1920, 1080);
    const name = `${randomUUID()}.webp`;
    const slide = await this.prisma.$transaction(
      async (db) => {
        await db.$queryRaw`SELECT id FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
        const business = await db.business.findUniqueOrThrow({ where: { id: businessId } });
        if (!hasFeature(effectivePlan(business), 'display')) {
          const details = { feature: 'display' };
          throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', details);
        }
        if ((await db.slide.count({ where: { businessId } })) >= MAX_SLIDES) {
          throw new AppError(409, 'TOO_MANY_SLIDES', 'Delete a picture first');
        }
        await this.storage.put(`slides/${businessId}/${name}`, image, 'image/webp');
        const url = `/api/v1/public/slides/${businessId}/${name}`;
        return db.slide.create({ data: { businessId, url }, select: { id: true, url: true } });
      },
      { timeout: 15_000 },
    );
    await this.refreshScreens(businessId);
    return slide;
  }

  @HttpCode(204)
  @Delete('slides/:slideId')
  async remove(@Member() { businessId }: CurrentMembership, @Param('slideId') id: string) {
    const { url } = await this.prisma.slide.delete({ where: { id, businessId } });
    // A leftover file is harmless: never fail the request for it
    await this.storage
      .delete(url.replace('/api/v1/public/', ''))
      .catch((error: Error) => this.logger.warn(`Old picture not deleted: ${error.message}`));
    await this.refreshScreens(businessId);
  }

  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @Public()
  @Get('public/slides/:owner/:name')
  async show(@Param('owner') owner: string, @Param('name') name: string) {
    const valid = /^[a-z0-9]+$/.test(owner) && /^[a-f0-9-]{36}\.webp$/.test(name);
    const stream = valid ? await this.storage.get(`slides/${owner}/${name}`) : null;
    if (!stream) throw new AppError(404, 'NOT_FOUND', 'Image not found');
    return new StreamableFile(stream, { type: 'image/webp' });
  }

  private async refreshScreens(businessId: string) {
    const where = { businessId, displayKeyHash: { not: null } };
    const queues = await this.prisma.queue.findMany({ where, select: { id: true } });
    for (const { id } of queues) await this.live.publish(id);
  }
}
