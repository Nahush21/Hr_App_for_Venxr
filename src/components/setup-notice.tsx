import { Card } from "./ui";
import { Logo } from "./logo";

export function SetupNotice() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Logo />
      <Card>
        <h1 className="text-lg font-bold">Database not connected</h1>
        <p className="mt-2 text-sm text-graphite/80">
          Copy <code>.env.example</code> to <code>.env.local</code>, add the Supabase URL and anon key, then restart the dev server.
          See the README for the full setup.
        </p>
      </Card>
    </main>
  );
}
