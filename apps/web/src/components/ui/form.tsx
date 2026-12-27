'use client';

import { zodResolver } from '@hookform/resolvers/zod';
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

export const controlClass =
  'border-border bg-surface min-h-11 w-full rounded-lg border px-3 aria-invalid:border-danger disabled:opacity-60';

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

export function Alert({ kind, children }: { kind: 'error' | 'success'; children: ReactNode }) {
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-lg border px-4 py-3',
        kind === 'error'
          ? 'border-danger/30 bg-danger-surface text-danger'
          : 'border-primary/30 bg-primary/10 text-primary-hover',
      )}
    >
      {children}
    </p>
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
    className: controlClass,
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children ? (
        <select {...control}>{children}</select>
      ) : multiline ? (
        <textarea
          {...control}
          rows={3}
          dir={props.dir}
          disabled={props.disabled}
          className={cn(controlClass, 'py-2.5')}
        />
      ) : (
        <input {...control} {...props} />
      )}
      {(message || hint) && (
        <p
          id={`${id}-help`}
          className={cn('mt-1.5 text-sm', message ? 'text-danger' : 'text-muted')}
        >
          {message
            ? t.has(message as 'required')
              ? t(message as 'required')
              : t('invalid')
            : hint}
        </p>
      )}
    </div>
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
    <label className="flex min-h-11 items-start gap-3 py-2">
      <input
        type="checkbox"
        disabled={disabled}
        {...form.register(name)}
        className="accent-primary mt-0.5 size-5 shrink-0"
      />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="text-muted block text-sm">{hint}</span>}
      </span>
    </label>
  );
}

export function FormFooter<In extends FieldValues, Out>({
  form,
  saved,
  savedText,
  children,
}: {
  form: UseFormReturn<In, unknown, Out>;
  saved?: boolean;
  savedText?: string;
  children: ReactNode;
}) {
  const { errors, isSubmitting } = form.formState;
  const ready = useHydrated();
  return (
    <>
      {errors.root?.message && <Alert kind="error">{errors.root.message}</Alert>}
      {saved && savedText && !isSubmitting && <Alert kind="success">{savedText}</Alert>}
      <Button type="submit" disabled={!ready || isSubmitting} className="w-full sm:w-auto">
        {children}
      </Button>
    </>
  );
}
