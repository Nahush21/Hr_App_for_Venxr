import { Logo } from "@/components/logo";
import { Button, Card } from "@/components/ui";

export default function NotRegisteredPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Logo />
      <Card className="p-6">
        <h1 className="text-xl font-bold">Account not active</h1>
        <p className="mt-2 text-sm text-graphite/80">
          You&apos;re signed in, but there is no active Venxr People profile for this email. Ask HR to add or reactivate you.
        </p>
        <form action="/auth/signout" method="post" className="mt-4">
          <Button variant="secondary" className="w-full">Sign out</Button>
        </form>
      </Card>
    </main>
  );
}
