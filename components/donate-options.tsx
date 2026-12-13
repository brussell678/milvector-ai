import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

// The ways to give, shared by the public and workspace Donate pages. On a
// phone the button is the way in (a phone cannot scan its own screen); the QR
// code shows from md up, for someone reading on a computer. The links are the
// ones the QR codes in public/assets hold, without their "from a QR scan" tags.
// PayPal's donate page also offers Venmo, so Venmo is not a separate option.

const OPTIONS = [
  {
    name: "PayPal or Venmo",
    line: "PayPal's donate page. On a phone it offers Venmo too.",
    href: "https://www.paypal.com/donate/?hosted_button_id=SCFQPU7KCBZM8",
    qr: "/assets/paypal-venmo-qr.png",
    button: "Give with PayPal or Venmo",
  },
  {
    name: "Cash App",
    line: "Opens Cash App to $RussellInnovation.",
    href: "https://cash.app/$RussellInnovation",
    qr: "/assets/cashapp-qr.png",
    button: "Give with Cash App",
  },
] as const;

export const DONATE_LINKS = OPTIONS.map((option) => option.href);

export function DonateOptions() {
  return (
    <section className="section-card" aria-labelledby="donate-ways">
      <h2 id="donate-ways" className="section-title">
        Two ways to give
      </h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {OPTIONS.map((option) => (
          <article key={option.name} className="subtle-panel flex flex-col p-5">
            <p className="text-lg font-bold">{option.name}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{option.line}</p>
            <a href={option.href} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4 w-full sm:w-auto sm:self-start">
              {option.button} <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
            <div className="mt-5 hidden items-center gap-4 md:flex">
              <Image
                src={option.qr}
                alt={`QR code that opens ${option.name}`}
                width={120}
                height={120}
                className="rounded-lg border border-[var(--line)] bg-white p-1.5"
              />
              <p className="text-sm text-[var(--muted)]">Or scan it with your phone&apos;s camera.</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function DonateWhy() {
  return (
    <section className="section-card">
      <h2 className="section-title">Why it matters</h2>
      <div className="mt-2 space-y-3 text-sm leading-6 text-[var(--muted)]">
        <p>
          MilVector is free, with no paywall and no subscription, and your information is never sold to recruiters, lenders or anyone
          else. The AI behind the tools costs real money, and today it is paid out of pocket.
        </p>
        <p>If MilVector helped you, a donation keeps it free for the next person behind you.</p>
      </div>
    </section>
  );
}
