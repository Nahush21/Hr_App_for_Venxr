import { Card } from "./ui";
import { Logo } from "./logo";

export function SetupNotice() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-arctic px-5 py-10">
      <div className="pointer-events-none absolute inset-0 bg-architectural-grid opacity-70" aria-hidden />
      <div className="relative z-10 flex w-full max-w-[440px] flex-col gap-6">
        <Logo size={30} />
        <Card className="p-6 sm:p-7">
          <h1 className="text-lg font-bold">Database not connected</h1>
          <p className="mt-2 text-sm leading-relaxed text-graphite/75">
            Copy <code className="rounded bg-lavender/60 px-1.5 py-0.5 text-xs text-navy">.env.example</code> to{" "}
            <code className="rounded bg-lavender/60 px-1.5 py-0.5 text-xs text-navy">.env.local</code>, add the Supabase URL and anon key,
            then restart the dev server.
          </p>
        </Card>
      </div>
    </main>
  );
}
