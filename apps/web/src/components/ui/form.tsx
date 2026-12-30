'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useId, useState, useSyncExternalStore } from 'react';
import {
  type DefaultValues,
  type FieldValues,
  type Path,
  type RegisterOptions,
  useForm,
  type UseFormReturn,
} from 'react-hook-form';
import type { z } from 'zod';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button } from './button';
import { Alert } from './feedback';

const HELP = 'mt-1.5 flex items-start gap-1.5 text-sm';

export function useErrorText() {
  const t = useTranslations('errors');
  return (error: unknown) => {
    const code = error instanceof ApiError ? error.code : 'INTERNAL';
    return t.has(code as 'INTERNAL') ? t(code as 'INTERNAL') : t('INTERNAL');
  };
}

const noSubscription = () => () => {};
/**
 * False until the page's JavaScript runs. Submitting earlier would make the browser send the
 * form by itself, possibly with a password.
 */
function useHydrated() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

/** A form validated by the same schema as the API. */
export function useAppForm<S extends z.ZodType<FieldValues, FieldValues>>(
  schema: S,
  defaultValues: DefaultValues<z.input<S>>,
  action: (values: z.output<S>) => Promise<unknown>,
) {
  type In = z.input<S>;
  const form = useForm<In, unknown, z.output<S>>({
    resolver: zodResolver(schema),
    defaultValues,
  });
  const errorText = useErrorText();
  const [saved, setSaved] = useState(false);

  const submit = form.handleSubmit(async (values) => {
    setSaved(false);
    try {
      await action(values);
      setSaved(true);
    } catch (error) {
      const fields = Object.entries(error instanceof ApiError ? error.fields : {});
      for (const [name, message] of fields) form.setError(name as Path<In>, { message });
      if (fields.length === 0) form.setError('root', { message: errorText(error) });
    }
  });
  return { form, submit, saved };
}

type FieldProps<In extends FieldValues, Out> = {
  form: UseFormReturn<In, unknown, Out>;
  name: Path<In>;
  label: string;
  hint?: string;
  children?: ReactNode;
  multiline?: boolean;
  options?: RegisterOptions<In, Path<In>>;
} & Omit<ComponentProps<'input'>, 'form' | 'name' | 'children'>;

/** Label, control, hint and error. With `children` it becomes a select. */
export function Field<In extends FieldValues, Out>({
  form,
  name,
  label,
  hint,
  children,
  multiline,
  options,
  className,
  ...props
}: FieldProps<In, Out>) {
  const t = useTranslations('validation');
  const id = useId();
  const message = form.getFieldState(name, form.formState).error?.message;
  const control = {
    id,
    ...form.register(name, options),
    'aria-invalid': Boolean(message),
    'aria-describedby': message || hint ? `${id}-help` : undefined,
    className: 'control',
  };

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children ? (
        <select {...control}>{children}</select>
      ) : multiline ? (
        <textarea {...control} rows={3} dir={props.dir} disabled={props.disabled} />
      ) : (
        <input {...control} {...props} className={cn('control', className)} />
      )}
      {message ? (
        <FieldError id={`${id}-help`}>
          {t.has(message as 'required') ? t(message as 'required') : t('invalid')}
        </FieldError>
      ) : (
        hint && (
          <p id={`${id}-help`} className={cn(HELP, 'text-muted')}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** An icon as well as a colour, for people who don't see red. */
export function FieldError({
  children,
  ...props
}: {
  id?: string;
  role?: 'alert';
  children: ReactNode;
}) {
  return (
    <p className={cn(HELP, 'text-danger font-semibold')} {...props}>
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** One answer to tick, alone or in a group. The whole line is the target. */
export function CheckLine({ children, className, ...props }: ComponentProps<'input'>) {
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-center gap-3', className)}>
      <input type="checkbox" className="size-5 shrink-0" {...props} />
      <span>{children}</span>
    </label>
  );
}

export function CheckField<In extends FieldValues, Out>({
  form,
  name,
  label,
  hint,
  disabled,
}: Pick<FieldProps<In, Out>, 'form' | 'name' | 'label' | 'hint' | 'disabled'>) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input
        type="checkbox"
        disabled={disabled}
        {...form.register(name)}
        className="mt-0.5 size-5 shrink-0"
      />
      <span>
        <span className="font-semibold">{label}</span>
        {hint && <span className="text-muted mt-0.5 block text-sm">{hint}</span>}
      </span>
    </label>
  );
}

/** The result, then the button. `children` is the text of the button. */
export function FormFooter<In extends FieldValues, Out>({
  form,
  saved,
  savedText,
  children,
  className = 'w-full sm:w-auto',
}: {
  form: UseFormReturn<In, unknown, Out>;
  saved?: boolean;
  savedText?: string;
  children: ReactNode;
  className?: string;
}) {
  const { errors, isSubmitting } = form.formState;
  const ready = useHydrated();
  return (
    <>
      {errors.root?.message && <Alert kind="error">{errors.root.message}</Alert>}
      {saved && savedText && !isSubmitting && <Alert kind="success">{savedText}</Alert>}
      <Button
        type="submit"
        disabled={!ready}
        loading={isSubmitting}
        // Not faded while the page is loading: every form would blink
        className={cn(!ready && 'disabled:opacity-100', className)}
      >
        {children}
      </Button>
    </>
  );
}
