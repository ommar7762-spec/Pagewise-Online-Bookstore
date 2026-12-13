/** Labelled form control with an inline, screen-reader-announced error message. */
export default function Field({ label, id, error, hint, as = 'input', children, ...props }) {
  const Control = as;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control id={id} aria-invalid={error ? 'true' : undefined} aria-describedby={describedBy} {...props}>{children}</Control>
      {hint && <span id={`${id}-hint`} className="hint">{hint}</span>}
      {error && <span id={`${id}-error`} className="error" role="alert">{error}</span>}
    </div>
  );
}
