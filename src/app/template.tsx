'use client';
import { usePathname } from 'next/navigation';
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isProduct = /^\/products\/.+/.test(pathname);
  const isAdmin = pathname.startsWith('/admin');
  // Fiche produit : zero animation d'entree (garde-fou bug prix).
  if (isProduct || isAdmin) return <>{children}</>;
  return <div key={pathname} className="apple-page-enter">{children}</div>;
}
