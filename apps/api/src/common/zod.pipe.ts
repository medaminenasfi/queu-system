import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { AppError } from './app-error.js';

/** `@Body(zod(schema))`: validates input and returns the cleaned value. */
export function zod<S extends z.ZodType>(schema: S): PipeTransform<unknown, z.infer<S>> {
  return {
    transform(value) {
      const result = schema.safeParse(value);
      if (result.success) return result.data;
      const fields = Object.fromEntries(
        result.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
      );
      throw new AppError(400, 'VALIDATION', 'Invalid input', { fields });
    },
  };
}
