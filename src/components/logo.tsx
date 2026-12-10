// Placeholder wordmark until Venxr shares the official logo files.
export function Logo({ tone = "navy" }: { tone?: "navy" | "white" }) {
  const color = tone === "navy" ? "text-navy" : "text-white";
  return (
    <span className={`inline-flex items-baseline gap-1.5 font-heading ${color}`}>
      <span className="text-xl font-bold tracking-tight">venxr</span>
      <span className="text-sm font-medium opacity-80">People</span>
    </span>
  );
}
