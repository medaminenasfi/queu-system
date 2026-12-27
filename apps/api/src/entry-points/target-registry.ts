import { Injectable } from '@nestjs/common';
import type { TargetType } from '@dowr/shared';

type Exists = (businessId: string, targetId: string) => Promise<boolean>;

/** Each module says which targets an entry point may lead to. The queue module registers QUEUE. */
@Injectable()
export class TargetRegistry {
  private readonly checks = new Map<TargetType, Exists>();

  register(type: TargetType, exists: Exists) {
    this.checks.set(type, exists);
  }

  async isValid(businessId: string, type: TargetType, targetId: string | null) {
    if (targetId === null) return true;
    return (await this.checks.get(type)?.(businessId, targetId)) ?? false;
  }
}
