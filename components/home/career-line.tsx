import Link from "next/link";
import type { CareerLine } from "@/lib/career-line";

// Six stages from "While you serve" to EAS. Desktop shows every stage with its
// date; the phone shows the bar, where you are, and when the next stage starts.

export function CareerLineCard({ line }: { line: CareerLine }) {
  const current = line.current;
  const next = current !== null ? line.stages[current + 1] : undefined;

  return (
    <section aria-label="Where you are" className="home-card home-line-card">
      <ol className="home-stages">
        {line.stages.map((stage, index) => {
          const here = index === current;
          const passed = current !== null && index < current;
          return (
            <li key={stage.key} className="home-stage" data-here={here || undefined} aria-current={here ? "step" : undefined}>
              <span className="home-stage-bar" data-on={here || passed || undefined} aria-hidden />
              <span className="home-stage-label">{stage.label}</span>
              <span className="home-stage-date">{here ? "You are here" : stage.date ?? ""}</span>
            </li>
          );
        })}
      </ol>

      <div className="home-stage-phone">
        <span className="home-stage-phone-here">{current !== null ? line.stages[current].label : "Where are you?"}</span>
        {next?.date ? <span className="home-stage-phone-next">Next stage {next.date}</span> : null}
      </div>

      {!line.hasDate ? (
        <p className="home-line-note">
          <Link href="/app/profile">Set your EAS date</Link> and every stage gets a real date.
        </p>
      ) : null}
    </section>
  );
}
