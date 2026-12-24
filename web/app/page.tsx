import { ThemeToggle } from '@/components/theme-toggle';

// Placeholder until the home page in docs/designs/home-desktop.png is built.
export default function Home() {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-page items-center justify-between px-5 py-4 md:px-8 lg:px-16">
          <span className="heading text-h4">Papertuck</span>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-page px-5 py-16 md:px-8 lg:px-16 lg:py-24">
        <h1 className="text-h2 md:text-h1">PDF and image tools</h1>
        <p className="mt-4 text-body-lg text-ink-muted">The tools are on their way.</p>
      </main>
    </>
  );
}
