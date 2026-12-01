export default function FieldError({ error, name }) {
  const m = error?.details?.[name];
  return m ? (
    <p className="mt-1 text-xs text-[#A4201A]">
      {Array.isArray(m) ? m.join(" ") : String(m)}
    </p>
  ) : null;
}
