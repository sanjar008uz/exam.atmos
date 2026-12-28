import { useState } from "react";
import { UserRound } from "lucide-react";

export default function Avatar({
  src,
  name,
}: {
  src?: string | null;
  name: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const initials = Array.from(
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] || "")
      .join(""),
  )
    .join("")
    .toLocaleUpperCase();
  return (
    <span className="personal-avatar" aria-hidden="true">
      {src && src !== broken ? (
        <img
          src={src}
          alt=""
          width={64}
          height={64}
          referrerPolicy="no-referrer"
          onError={() => setBroken(src)}
        />
      ) : (
        initials || <UserRound />
      )}
    </span>
  );
}
