import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { ApiError, errorMessage } from "../api/client";
import { Button, Modal } from "./controls";

export type FieldErrors = Record<string, string | undefined>;
export type FormResult<T> = { data: T } | { errors: FieldErrors };

type EditorProps<T> = {
  title: string;
  onClose: () => void;
  fields: readonly string[];
  validate: (form: HTMLFormElement) => FormResult<T>;
  onSave: (data: T) => Promise<unknown>;
  children: (errors: FieldErrors) => ReactNode;
};

function useMutation(onSuccess: () => void) {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<unknown>, handleError?: (error: unknown) => boolean) {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError("");
    try {
      await action();
      onSuccess();
    } catch (failure) {
      if (!handleError?.(failure)) setError(errorMessage(failure));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return { pending, error, run };
}

function fieldError(error: unknown, fields: readonly string[]): FieldErrors | undefined {
  if (!(error instanceof ApiError)) return;
  const [field, message] = error.message.match(/^([a-z_]+):\s*(.+)$/s)?.slice(1) ?? [];
  if ([422, 404, 409].includes(error.status) && message && fields.includes(field)) {
    return { [field]: message };
  }
  if (error.status === 409 && fields.includes("name") && error.code === "course_name_exists") {
    return { name: error.message };
  }
  if (error.status === 404 && fields.includes("course_id") && error.code === "course_not_found") {
    return { course_id: error.message };
  }
}

export function Editor<T>({ title, onClose, fields, validate, onSave, children }: EditorProps<T>) {
  const form = useRef<HTMLFormElement>(null);
  const focusOnError = useRef(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { pending, error, run } = useMutation(onClose);

  useLayoutEffect(() => {
    if (focusOnError.current) {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      focusOnError.current = false;
    }
  }, [errors]);

  function showErrors(next: FieldErrors) {
    focusOnError.current = true;
    setErrors(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validate(event.currentTarget);
    if ("errors" in result) {
      showErrors(result.errors);
      return;
    }
    setErrors({});
    void run(() => onSave(result.data), (failure) => {
      const next = fieldError(failure, fields);
      if (next) showErrors(next);
      return Boolean(next);
    });
  }

  return (
    <Modal open title={title} onClose={onClose} pending={pending}>
      <form ref={form} className="editor" noValidate onSubmit={submit} onChange={(event) => {
        const field = event.target;
        if ((field instanceof HTMLInputElement || field instanceof HTMLSelectElement) && errors[field.name]) {
          setErrors({ ...errors, [field.name]: undefined });
        }
      }}>
        <fieldset className="editor-fields" disabled={pending}>
          {children(errors)}
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <Button variant="secondary" disabled={pending} onClick={onClose}>Отмена</Button>
          <Button loading={pending} type="submit">Сохранить</Button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmDelete({ title, children, onDelete, onClose }: {
  title: string;
  children: ReactNode;
  onDelete: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { pending, error, run } = useMutation(onClose);

  return (
    <Modal open title={title} onClose={onClose} pending={pending}>
      <p className="delete-description">{children}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <Button autoFocus variant="secondary" disabled={pending} onClick={onClose}>Отмена</Button>
        <Button variant="danger" loading={pending} onClick={() => void run(onDelete)}>Удалить</Button>
      </div>
    </Modal>
  );
}
