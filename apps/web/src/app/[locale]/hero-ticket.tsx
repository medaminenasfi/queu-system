'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Line } from '@/components/line';
import { Plate } from '@/components/ui/plate';
import { cn } from '@/lib/cn';

const CODE = '14';
const AHEAD = 3;
const STEP_MS = 1_500;

/**
 * What a customer sees, from three people ahead to "It's your turn!". Plays once, then rests.
 * An illustration, so screen readers skip it.
 */
export function HeroTicket() {
  const t = useTranslations('ticket');
  const home = useTranslations('home');
  const [ahead, setAhead] = useState(AHEAD);
  const isCalled = ahead < 0;

  useEffect(() => {
    if (isCalled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => setAhead(ahead - 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [ahead, isCalled]);

  return (
    <div
      aria-hidden
      data-inverse
      className={cn(
        'shadow-float mx-auto flex h-104 w-full max-w-76 flex-col items-center justify-between rounded-[1.75rem] border-[10px] border-[#121a2b] px-4 py-7 sm:px-5 text-center transition-colors duration-500',
        isCalled ? 'bg-accent text-accent-foreground' : 'bg-white text-[#121a2b]',
      )}
    >
      <p className={isCalled ? 'font-display text-3xl font-semibold' : 'text-muted font-semibold'}>
        {t(isCalled ? 'calledTitle' : 'yourNumber')}
      </p>
      <Plate tone={isCalled ? 'called' : 'brand'} className="text-[min(7.5rem,28vw)]">
        {CODE}
      </Plate>
      <div className="flex min-h-18 flex-col items-center justify-center gap-3">
        {isCalled ? (
          <p className="text-xl font-semibold">
            {t('goTo', { counter: home('counter', { number: 2 }) })}
          </p>
        ) : (
          <>
            <p className="text-lg font-semibold">{t('ahead', { count: ahead })}</p>
            <Line ahead={ahead} code={CODE} className="text-border-strong" />
          </>
        )}
      </div>
    </div>
  );
}
