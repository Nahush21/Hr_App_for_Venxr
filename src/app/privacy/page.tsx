import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy policy · Venxr People",
};

// Public page (see PUBLIC_PATHS in middleware.ts): Google's OAuth consent screen links here.
export default function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-[linear-gradient(125deg,#fbfcff_0%,#f1f4fe_48%,#e1e8ff_100%)] px-6 py-12 sm:px-10">
      <article className="mx-auto max-w-2xl rounded-[1.75rem] bg-white p-7 text-sm leading-relaxed text-graphite shadow-[0_14px_40px_-14px_rgba(5,5,69,0.12)] sm:p-10">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-navy">Privacy policy</h1>
        <p className="mt-2 text-graphite/70">Venxr People, the internal HR platform for Venxr employees.</p>

        <Section title="Who can use it">
          Only Venxr employees whom HR has added to the platform. Google sign-in is limited to @venxr.tech accounts.
        </Section>

        <Section title="What we collect">
          <ul className="list-disc space-y-1 pl-5">
            <li>From Google sign-in: your name, email address and profile photo. We do not access your Gmail, Drive or any other Google data.</li>
            <li>Work records you or HR enter: profile details, attendance, leave, work-from-home and expense requests, appraisals and payslips.</li>
            <li>Your location, only when you check in or out and only if you allow it, to confirm you are at an office.</li>
          </ul>
        </Section>

        <Section title="How we use it">
          To sign you in and to run HR processes such as attendance, leave, payroll and appraisals. We do not sell your data or use it for advertising.
        </Section>

        <Section title="Who can see it">
          You, and the HR staff, managers and admins who need it for their role. Data is stored with our hosting providers (Supabase and Vercel) and is not shared with anyone else unless the law requires it.
        </Section>

        <Section title="Your choices">
          You can turn off location access in your browser or phone settings at any time. To see, correct or delete your data, contact HR.
        </Section>

        <Section title="Contact">Questions about this policy: contact Venxr HR.</Section>

        <p className="mt-8 text-xs text-graphite/55">Last updated: 11 December 2026</p>
        <Link href="/login" className="mt-4 inline-block text-sm font-semibold text-navy underline underline-offset-2">
          Back to sign in
        </Link>
      </article>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="font-heading text-base font-bold text-navy">{title}</h2>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}
