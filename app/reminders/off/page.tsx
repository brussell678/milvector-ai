import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";

export const metadata: Metadata = { title: "Reminder emails", robots: { index: false } };

export default async function RemindersOff({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <PageContainer className="py-16" size="md">
      <section className="section-card space-y-4">
        {error ? (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight">That link didn&apos;t work</h1>
            <p className="text-base text-[var(--text-2)]">
              It may be old or cut short. Sign in and turn reminder emails off in your Profile instead.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold tracking-tight">Reminder emails are off</h1>
            <p className="text-base text-[var(--text-2)]">You won&apos;t get any more. Your plan is still there whenever you want it.</p>
          </>
        )}
        <p>
          <Link href="/app/profile#reminders" className="btn btn-secondary">
            Reminder settings in your Profile
          </Link>
        </p>
      </section>
    </PageContainer>
  );
}
