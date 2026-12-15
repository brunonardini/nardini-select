const ORIGIN = 'https://admin.invalid';

/**
 * Whether a link opens an Admin page in the same tab, and so can change
 * page without loading a document. API routes, public pages, hashes, and
 * relative or external addresses do not.
 */
export function opensAdminPage({
  href,
  target,
  download,
}: {
  href: string;
  target?: string;
  download?: unknown;
}): boolean {
  if (target || (download !== undefined && download !== false)) return false;
  if (!href.startsWith('/') || !URL.canParse(href, ORIGIN)) return false;
  const { origin, pathname } = new URL(href, ORIGIN);
  if (origin !== ORIGIN) return false;
  if (pathname === '/admin/api' || pathname.startsWith('/admin/api/'))
    return false;
  return pathname === '/admin' || pathname.startsWith('/admin/');
}
