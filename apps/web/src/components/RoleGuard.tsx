'use client';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: string[];
  children: React.ReactNode;
}) {
  const { user } = useSelector((s: RootState) => s.auth);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h2 className="text-xl font-semibold text-slate-900">Authentication Required</h2>
        <p className="mt-2 text-sm text-slate-600">Please sign in to access this workspace.</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  const authorized = user.roles.some((r) => allowedRoles.includes(r));
  if (!authorized) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h2 className="text-xl font-semibold text-rose-600">Access Denied</h2>
        <p className="mt-2 text-sm text-slate-600">
          This area requires one of the following roles: {allowedRoles.join(', ')}.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
