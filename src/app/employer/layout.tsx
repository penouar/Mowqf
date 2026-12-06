import { EmployerShell } from '@/components/employer/shell';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <EmployerShell>{children}</EmployerShell>;
}
