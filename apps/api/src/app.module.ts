import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AdminController } from './admin/admin.controller.js';
import { AuditService } from './audit/audit.service.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { AuthService } from './auth/auth.service.js';
import { GOOGLE_ENDPOINTS, googleEndpoints, GoogleService } from './auth/google.service.js';
import { LoginMethodsController } from './auth/login-methods.controller.js';
import { PhoneCodeService } from './auth/phone-code.service.js';
import { SessionService } from './auth/session.service.js';
import { BranchesController } from './businesses/branches.controller.js';
import { BranchesService } from './businesses/branches.service.js';
import { BusinessesController } from './businesses/businesses.controller.js';
import { BusinessesService } from './businesses/businesses.service.js';
import { ConfigModule } from './config/config.module.js';
import { EntryPointsController, PublicController } from './entry-points/entry-points.controller.js';
import { EntryPointsService } from './entry-points/entry-points.service.js';
import { JoinSessionService } from './entry-points/join-session.service.js';
import { PosterService } from './entry-points/poster.service.js';
import { TargetRegistry } from './entry-points/target-registry.js';
import { HealthController } from './health/health.controller.js';
import { JobsService } from './jobs/jobs.service.js';
import { MailService } from './mail/mail.service.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { PushChannel } from './notifications/push.channel.js';
import { SmsChannel } from './notifications/sms.channel.js';
import { WhatsappChannel } from './notifications/whatsapp.channel.js';
import { PaymentProviders } from './payments/payment-provider.js';
import { PaymentsController, TestPaymentsController } from './payments/payments.controller.js';
import { PaymentsService } from './payments/payments.service.js';
import { CreditsService } from './plans/credits.service.js';
import { PlansService } from './plans/plans.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AlertsService } from './queues/alerts.service.js';
import { ConsoleController } from './queues/console.controller.js';
import { DisplayController, DisplayKeyController } from './queues/display.controller.js';
import { DisplayService } from './queues/display.service.js';
import { LineService } from './queues/line.service.js';
import { LiveService } from './queues/live.service.js';
import { PrivacyService } from './queues/privacy.service.js';
import { PublicQueueController } from './queues/public-queue.controller.js';
import { PublicQueueService } from './queues/public-queue.service.js';
import { QueuesController } from './queues/queues.controller.js';
import { QueuesService } from './queues/queues.service.js';
import { StatsController } from './queues/stats.controller.js';
import { StatsService } from './queues/stats.service.js';
import { TimersService } from './queues/timers.service.js';
import { RateLimitGuard } from './rate-limit/rate-limit.guard.js';
import { RateLimitService } from './rate-limit/rate-limit.service.js';
import { RealtimeGateway } from './realtime/realtime.gateway.js';
import { RealtimeService } from './realtime/realtime.service.js';
import { RedisModule } from './redis/redis.module.js';
import { LogoController } from './uploads/logo.controller.js';
import { SlidesController } from './uploads/slides.controller.js';
import { StorageService } from './uploads/storage.service.js';

@Module({
  imports: [ConfigModule, PrismaModule, RedisModule],
  controllers: [
    HealthController,
    AuthController,
    LoginMethodsController,
    BusinessesController,
    BranchesController,
    LogoController,
    SlidesController,
    EntryPointsController,
    PublicController,
    AdminController,
    PaymentsController,
    TestPaymentsController,
    QueuesController,
    ConsoleController,
    PublicQueueController,
    DisplayKeyController,
    DisplayController,
    StatsController,
  ],
  providers: [
    // Order matters: cheap rate limits first, then login and roles
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    AlertsService,
    AuditService,
    AuthService,
    BranchesService,
    BusinessesService,
    CreditsService,
    DisplayService,
    EntryPointsService,
    { provide: GOOGLE_ENDPOINTS, useValue: googleEndpoints },
    GoogleService,
    JobsService,
    JoinSessionService,
    LineService,
    LiveService,
    MailService,
    NotificationsService,
    PaymentProviders,
    PaymentsService,
    PhoneCodeService,
    PlansService,
    PosterService,
    PrivacyService,
    PublicQueueService,
    PushChannel,
    QueuesService,
    RateLimitService,
    RealtimeGateway,
    RealtimeService,
    SessionService,
    SmsChannel,
    StatsService,
    StorageService,
    TargetRegistry,
    TimersService,
    WhatsappChannel,
  ],
})
export class AppModule {}
