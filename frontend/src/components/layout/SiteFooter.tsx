import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="bg-white border-t border-gray-200">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-6 sm:flex-row">
        <p className="text-sm text-gray-500">© 2026 PeopleCore HRMS.</p>
        <ul className="flex items-center gap-6">
          <li>
            <Link href="/privacy" className="text-sm text-gray-600 transition-colors hover:text-gray-900">
              Privacy Policy
            </Link>
          </li>
          <li>
            <Link href="/support" className="text-sm text-gray-600 transition-colors hover:text-gray-900">
              Support
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}