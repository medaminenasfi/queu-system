'use client';

import type { TicketDetails } from '@dowr/shared';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useId, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, controlClass, useErrorText } from '@/components/ui/form';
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
    <section className="mt-8">
      <h2 className="mb-4 text-xl font-semibold">{t('title')}</h2>
      <div className="flex flex-col gap-3">
        {thanks.reviewUrl && (
          <a
            href={thanks.reviewUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: 'outline' })}
          >
            {t('google')}
          </a>
        )}
        {sent ? (
          <Alert kind="success">{t('sent')}</Alert>
        ) : open ? (
          <FeedbackForm token={token} onSent={() => setSent(true)} />
        ) : (
          <Button variant="outline" onClick={() => setOpen(true)}>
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
    <form onSubmit={send} className="border-border bg-surface space-y-4 rounded-xl border p-4">
      <fieldset>
        <legend className="mb-1 font-medium">{t('rating')}</legend>
        <div className="-ms-2 flex">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className="has-focus-visible:outline-accent cursor-pointer rounded-lg p-2 has-focus-visible:outline-3"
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
                  'size-8',
                  rating !== null && value <= rating ? 'fill-accent text-accent' : 'text-muted',
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={id} className="mb-1.5 block font-medium">
          {t('comment')}
        </label>
        <textarea
          id={id}
          rows={3}
          maxLength={1000}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          aria-describedby={`${id}-help`}
          className={cn(controlClass, 'py-2.5')}
        />
        <p id={`${id}-help`} className="text-muted mt-1.5 text-sm">
          {t('commentHint')}
        </p>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Button type="submit" disabled={busy} className="w-full">
        {t('send')}
      </Button>
    </form>
  );
}
