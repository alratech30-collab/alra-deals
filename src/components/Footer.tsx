import { Link } from 'react-router-dom'
import { CATEGORIES } from '@/lib/api'

export function Footer() {
  return (
    <footer className="mt-16 border-t border-hairline">
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4">
          <div className="col-span-2 flex flex-col gap-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-black">
                <span className="text-base font-bold">A</span>
              </span>
              <span className="text-lg font-semibold text-fg">Alra Deals</span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-fg-muted">
              Verified shopping deals you can trust. Every price is checked against real history so
              you always know how much you save.
            </p>
          </div>

          <FooterColumn title="Browse">
            {CATEGORIES.map((c) => (
              <Link
                key={c}
                to={`/search?category=${c}`}
                className="text-sm text-fg-muted transition-colors hover:text-fg"
              >
                {c}
              </Link>
            ))}
          </FooterColumn>

          <FooterColumn title="Product">
            <Link to="/search" className="text-sm text-fg-muted transition-colors hover:text-fg">
              Search
            </Link>
            <Link to="/profile" className="text-sm text-fg-muted transition-colors hover:text-fg">
              Saved deals
            </Link>
            <Link to="/admin" className="text-sm text-fg-muted transition-colors hover:text-fg">
              Admin dashboard
            </Link>
          </FooterColumn>

          <FooterColumn title="Company">
            <span className="text-sm text-fg-muted">About</span>
            <span className="text-sm text-fg-muted">Methodology</span>
            <span className="text-sm text-fg-muted">Contact</span>
          </FooterColumn>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-hairline pt-6 sm:flex-row sm:items-center">
          <span className="text-xs text-fg-subtle">
            2026 Alra Deals. Prices verified hourly.
          </span>
          <span className="text-xs text-fg-subtle">
            Always check the final price at the merchant before buying.
          </span>
        </div>
      </div>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-fg-subtle">{title}</span>
      {children}
    </div>
  )
}
