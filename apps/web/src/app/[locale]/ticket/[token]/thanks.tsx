'use client';

import type { TicketDetails } from '@dowr/shared';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useId, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

/**
 * Both ways to answer are always shown together, to everyone. Never make one depend on the rating:
 * asking only happy customers for a public review is forbidden by Google.
 */
export function Thanks({
  token,
  thanks,
}: {
  token: string;
  thanks: NonNullable<TicketDetails['thanks']>;
}) {
  const t = useTranslations('thanks');
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(thanks.feedbackSent);

  return (
    <section>
      <h2 className="text-heading mb-4">{t('title')}</h2>
      <div className="flex flex-col gap-3">
        {thanks.reviewUrl && (
          <a
            href={thanks.reviewUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: 'outline', size: 'lg' })}
          >
            {t('google')}
          </a>
        )}
        {sent ? (
          <Alert kind="success">{t('sent')}</Alert>
        ) : open ? (
          <FeedbackForm token={token} onSent={() => setSent(true)} />
        ) : (
          <Button variant="outline" size="lg" onClick={() => setOpen(true)}>
            {t('private')}
          </Button>
        )}
      </div>
    </section>
  );
}

function FeedbackForm({ token, onSent }: { token: string; onSent: () => void }) {
  const t = useTranslations('thanks');
  const errorText = useErrorText();
  const id = useId();
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (rating === null && !comment.trim()) {
      setError(t('choose'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api(`/public/ticket/${token}/feedback`, { method: 'POST', body: { rating, comment } });
      onSent();
    } catch (problem) {
      setError(errorText(problem));
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={send}
      className="border-border bg-surface animate-rise space-y-5 rounded-xl border p-5"
    >
      <fieldset>
        <legend className="mb-1 font-semibold">{t('rating')}</legend>
        <div className="-ms-1.5 flex">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className="has-focus-visible:outline-focus cursor-pointer rounded-lg p-1.5 has-focus-visible:outline-3 sm:p-2"
            >
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                className="sr-only"
              />
              <span className="sr-only">{t('star', { count: value })}</span>
              <Star
                aria-hidden
                className={cn(
                  'size-9 transition-colors',
                  rating !== null && value <= rating
                    ? 'fill-accent text-warning-foreground'
                    : 'text-border-strong',
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={id} className="mb-1.5 block font-semibold">
          {t('comment')}
        </label>
        <textarea
          id={id}
          rows={3}
          maxLength={1000}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          aria-describedby={`${id}-help`}
          className="control"
        />
        <p id={`${id}-help`} className="text-muted mt-1.5 text-sm">
          {t('commentHint')}
        </p>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Button type="submit" loading={busy} className="w-full">
        {t('send')}
      </Button>
    </form>
  );
}
