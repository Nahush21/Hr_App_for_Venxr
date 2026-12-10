import Image from "next/image";

// Venxr mark (from the brand file) + wordmark. Navy on light backgrounds, white on dark.
export function Logo({ tone = "navy", size = 28 }: { tone?: "navy" | "white"; size?: number }) {
  const color = tone === "navy" ? "text-navy" : "text-white";
  return (
    <span className={`inline-flex items-center gap-2 font-heading ${color}`}>
      <Image
        src={tone === "navy" ? "/brand/venxr-mark.png" : "/brand/venxr-mark-white.png"}
        alt=""
        width={size}
        height={size}
        priority
      />
      <span className="inline-flex items-baseline gap-1.5">
        <span className="text-xl font-bold tracking-tight">venxr</span>
        <span className="text-sm font-medium opacity-80">People</span>
      </span>
    </span>
  );
}
