import { ReactNode } from 'react';

export function ProtectedRoute({
  children,
}: {
  children: ReactNode;
  requireAdmin?: boolean;
}) {
  return <>{children}</>;
}
