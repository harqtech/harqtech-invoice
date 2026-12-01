import { useState } from "react";

export default function Logo({ className = "h-9" }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="inline-flex items-center rounded-[10px] bg-white px-3 py-1.5">
      {broken ? (
        <span className="font-display text-lg font-extrabold text-navy">
          Harqtech Invoice
        </span>
      ) : (
        <img
          src="/logo.png"
          alt="Harqtech Invoice"
          className={`${className} w-auto`}
          onError={() => setBroken(true)}
        />
      )}
    </span>
  );
}
