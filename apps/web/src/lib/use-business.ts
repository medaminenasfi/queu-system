'use client';

import type { BusinessDetails } from '@dowr/shared';
import { useSession } from '@/components/session-provider';
import { useApi } from './use-api';

/** The business being managed, with its plan and languages. */
export function useBusiness() {
  const { current } = useSession();
  return useApi<BusinessDetails>(current ? `/businesses/${current.business.id}` : null);
}
