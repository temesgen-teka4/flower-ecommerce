'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ADMIN_NAV = [
  { href: '/admin', label: 'Order Queue' },
  { href: '/admin/prep', label: 'Stem Prep' },
  { href: '/admin/dispatch', label: 'Dispatch' },
  { href: '/admin/settings', label: 'Settings' },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A2F]">
              Petals &amp; Stem · Florist Operations
            </p>
            <p className="font-serif-editorial text-xl font-semibold text-[#1C1917]">
              Shop &amp; Fulfillment Console
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            {ADMIN_NAV.map((item) => {
              const isActive =
                item.href === '/admin'
                  ? pathname === '/admin'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3.5 py-2 transition ${
                    isActive
                      ? 'bg-[#1E3A2F] text-white'
                      : 'border border-[#E7E5E4] bg-[#FAF8F5] text-[#1C1917] hover:bg-[#F1F3EE]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <Link
              href="/"
              className="ml-1 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-[#57534E] transition hover:text-[#1C1917]"
            >
              Storefront ↗
            </Link>
          </nav>
        </div>
      </header>

      <div>{children}</div>
    </div>
  );
}