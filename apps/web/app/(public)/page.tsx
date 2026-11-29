const foundationItems = [
  {
    title: "Web",
    detail: "Next.js + React + TypeScript + Tailwind CSS",
  },
  {
    title: "API",
    detail: "Versioned Node.js API boundary with health/config foundation",
  },
  {
    title: "Worker",
    detail: "Isolated background-runtime boundary prepared for queues later",
  },
];

const productLoop = [
  "Observe",
  "Understand",
  "Generate",
  "Challenge",
  "Evaluate",
  "Learn",
  "Adapt",
];

export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-20 pt-16 sm:px-10 lg:px-12">
      <section className="grid gap-12 pb-20 pt-12 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
        <div>
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.24em] text-[var(--accent)]">
            Day 01 • Foundation
          </p>
          <h1 className="max-w-4xl text-5xl font-semibold leading-[1.02] tracking-[-0.04em] text-[var(--foreground)] sm:text-6xl lg:text-7xl">
            Build the arena before building the battle.
          </h1>
          <p className="mt-7 max-w-2xl text-base leading-7 text-[var(--muted)] sm:text-lg">
            SkillDrillCode starts with a production-oriented monorepo, a real web
            shell, a versioned API boundary, and a worker boundary that can grow
            without forcing premature microservices.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a
              href="#platform"
              className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2 focus:ring-offset-[var(--background)]"
            >
              View foundation
            </a>
            <a
              href="#loop"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold text-[var(--foreground)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] focus:outline-none focus:ring-2 focus:ring-[var(--border-strong)] focus:ring-offset-2 focus:ring-offset-[var(--background)]"
            >
              Product loop
            </a>
          </div>
        </div>

        <aside
          id="health"
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-soft)]"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
            Foundation status
          </p>
          <div className="mt-6 flex items-center gap-3">
            <span
              className="h-3 w-3 rounded-full bg-[var(--success)]"
              aria-hidden="true"
            />
            <span className="font-medium text-[var(--foreground)]">
              Web shell online
            </span>
          </div>
          <div className="mt-7 border-t border-[var(--border)] pt-5 text-sm leading-6 text-[var(--muted)]">
            Database and AI are intentionally out of scope for Day 01. They
            enter only when their dependency order requires them.
          </div>
        </aside>
      </section>

      <section id="platform" className="border-y border-[var(--border)] py-16">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
            Architecture baseline
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--foreground)]">
            Three runtime boundaries, one monorepo.
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {foundationItems.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <h3 className="text-lg font-semibold text-[var(--foreground)]">
                {item.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                {item.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="loop" className="py-16">
        <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
              North star
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--foreground)]">
              Observe → Understand → Generate → Challenge → Evaluate → Learn →
              Adapt
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-[var(--muted)]">
            Every later feature should connect back to this loop instead of
            becoming a disconnected screen.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {productLoop.map((step, index) => (
            <div
              key={step}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-center"
            >
              <span className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                0{index + 1}
              </span>
              <p className="mt-2 text-sm font-semibold text-[var(--foreground)]">
                {step}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="platform-notes"
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <p className="text-sm font-semibold text-[var(--foreground)]">
          Next dependency
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)]">
          Day 02 will lock architecture boundaries and ADRs. Day 03 can then
          build reusable UI primitives without changing the runtime foundation.
        </p>
      </section>
    </div>
  );
}
