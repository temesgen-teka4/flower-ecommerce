import Link from 'next/link';

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Same-Day Delivery Banner */}
      <div className="bg-[#1E3A2F] px-4 py-2 text-center text-xs font-medium text-white">
        Same-day flower delivery available when you order before 2:00 PM EAT
      </div>

      {/* Storefront Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-[#FAF8F5]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#1C1917]"
          >
            Petals &amp; Stem
          </Link>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#1C1917]">
            <Link href="/shop" className="transition hover:text-[#1E3A2F]">
              Shop All
            </Link>
            <Link
              href="/shop?occasion=Romantic"
              className="hidden transition hover:text-[#1E3A2F] sm:inline"
            >
              Romantic
            </Link>
            <Link
              href="/shop?occasion=Birthday"
              className="hidden transition hover:text-[#1E3A2F] sm:inline"
            >
              Birthday
            </Link>
            <Link
              href="/checkout"
              className="rounded-lg bg-[#1E3A2F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#142820]"
            >
              Checkout
            </Link>
          </nav>
        </div>
      </header>

      {/* Page Content */}
      <div className="flex-1">{children}</div>

      {/* Storefront Footer */}
      <footer className="mt-16 border-t border-[#E7E5E4] bg-[#F1F3EE] py-8">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 text-xs text-[#57534E] sm:flex-row sm:px-6">
          <p className="font-medium text-[#1C1917]">
            Petals &amp; Stem — Hand-Tied Bouquets &amp; Scheduled Delivery
          </p>
          <p>Fresh morning stems · Equal-value seasonal substitution guarantee</p>
        </div>
      </footer>
    </div>
  );
}