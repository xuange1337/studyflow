import {
  useId,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  loading?: boolean;
};

export function Button({
  children, className = "", variant = "primary", size = "md",
  type = "button", loading = false, disabled, ...props
}: ButtonProps) {
  return (
    <button
      {...props} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`button ${variant} ${size} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
};

function Field({
  id, label, hint, error, required, className = "", children,
}: FieldProps & { id: string; required?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={id}>
        {label}{required && <span className="field-required" aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function descriptions(id: string, hint?: string, error?: string, description?: string) {
  return [description, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
}

export type InputProps = InputHTMLAttributes<HTMLInputElement> & FieldProps;

export function Input({ label, hint, error, id, className, required, ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <Field {...{ label, hint, error, className, required }} id={fieldId}>
      <input
        {...props} id={fieldId} className="field-control" required={required}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={descriptions(fieldId, hint, error, props["aria-describedby"])}
      />
    </Field>
  );
}

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & FieldProps;

export function Select({ label, hint, error, id, className, required, ...props }: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <Field {...{ label, hint, error, className, required }} id={fieldId}>
      <select
        {...props} id={fieldId} className="field-control" required={required}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={descriptions(fieldId, hint, error, props["aria-describedby"])}
      />
    </Field>
  );
}

export function Card({ className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`card ${className}`} />;
}

export type BadgeProps = { children: ReactNode; tone?: Tone; className?: string };

export function Badge({ children, tone = "neutral", className = "" }: BadgeProps) {
  return <span className={`badge ${tone} ${className}`}>{children}</span>;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`spinner ${className}`} aria-hidden="true" />;
}

export type ModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  pending?: boolean;
  children: ReactNode;
  className?: string;
};

export function Modal({ open, title, onClose, children, pending, className = "" }: ModalProps) {
  const heading = useId();
  const element = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = element.current;
    if (!dialog || !open) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={element} className={`modal ${className}`} aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = isBackdrop(event);
      }}
      onPointerUp={(event) => {
        if (!pending && pressedBackdrop.current && isBackdrop(event)) onClose();
        pressedBackdrop.current = false;
      }}
    >
      <div className="modal-body">
        <h1 className="modal-heading" id={heading}>{title}</h1>
        {children}
      </div>
    </dialog>
  );
}

function isBackdrop({ currentTarget, clientX, clientY }: {
  currentTarget: HTMLDialogElement;
  clientX: number;
  clientY: number;
}) {
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
  return clientX < left || clientX > right || clientY < top || clientY > bottom;
}
