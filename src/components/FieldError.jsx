export default function FieldError({ error, name }) {
  const m = error?.details?.[name];
  return m ? (
    <p className="mt-1 text-xs text-bad">
      {Array.isArray(m) ? m.join(" ") : String(m)}
    </p>
  ) : null;
}
