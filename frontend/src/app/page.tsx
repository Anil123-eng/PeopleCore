import Link from 'next/link';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import {
  EmployeeLifecycleIllustration,
  AttendanceLeaveIllustration,
  PayrollAnalyticsIllustration,
  AnalyticsIllustration,
} from '@/components/marketing/FeatureIllustrations';

const features = [
  {
    title: 'Employee Lifecycle',
    description:
      'Easily onboard, manage profiles, and track the entire journey of your workforce from hire to retire.',
    Illustration: EmployeeLifecycleIllustration,
    href: '/employees',
  },
  {
    title: 'Attendance and Leave',
    description:
      'Track hours, manage shifts, and approve leave requests effortlessly in real-time.',
    Illustration: AttendanceLeaveIllustration,
    href: '/attendance',
  },
  {
    title: 'Payroll',
    description:
      'Calculate error-free payroll, generate payslips, and run payroll periods with confidence.',
    Illustration: PayrollAnalyticsIllustration,
    href: '/payroll',
  },
  {
    title: 'Analytics',
    description:
      'Gain insights into headcount, attendance, and workforce trends with real-time analytics.',
    Illustration: AnalyticsIllustration,
    href: '/analytics',
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />

      <main className="flex-1">
        <section className="bg-gradient-to-b from-primary-50 to-white">
          <div className="mx-auto max-w-4xl px-6 py-20 text-center">
            <h1 className="text-balance text-4xl font-bold leading-tight text-gray-900 md:text-5xl">
              Employee Lifecycle, Attendance, Leave, and Payroll in One Place.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">
              PeopleCore simplifies workforce management, time tracking, and payroll runs.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-lg bg-primary-600 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-primary-700"
              >
                Get Started
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-lg bg-primary-100 px-6 py-3 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-200"
              >
                Login
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-16">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <Link
                key={feature.title}
                href={feature.href}
                className="group flex flex-col rounded-xl border border-gray-100 bg-white p-8 shadow-sm transition hover:border-primary-200 hover:shadow-md"
              >
                <div className="flex h-40 items-center justify-center">
                  <feature.Illustration className="h-40 w-60" />
                </div>
                <h2 className="mt-6 text-xl font-semibold text-gray-900">{feature.title}</h2>
                <p className="mt-3 flex-1 text-gray-600">{feature.description}</p>
                <span className="mt-4 inline-flex items-center text-sm font-medium text-primary-600 group-hover:text-primary-700">
                  View {feature.title}
                  <svg
                    className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}