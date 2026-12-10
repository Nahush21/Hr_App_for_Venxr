import { Logo } from "@/components/logo";
import { Button, Card } from "@/components/ui";

export default function NotRegisteredPage() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-arctic px-5 py-10">
      <div className="pointer-events-none absolute inset-0 bg-architectural-grid opacity-70" aria-hidden />
      <div className="relative z-10 flex w-full max-w-[420px] flex-col gap-6">
        <Logo size={30} />
        <Card className="p-6 sm:p-7">
          <h1 className="text-xl font-bold">Account not active</h1>
          <p className="mt-2 text-sm leading-relaxed text-graphite/70">
            You&apos;re signed in, but there is no active Venxr People profile for this email. Ask HR to add or reactivate you.
          </p>
          <form action="/auth/signout" method="post" className="mt-5">
            <Button variant="secondary" className="w-full">
              Sign out
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
