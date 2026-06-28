import { AuthProvider } from '@/contexts/AuthContext';
import Navbar from '@/components/Navbar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Navbar />
      <main className="pt-14 min-h-screen bg-base main-mobile-pb">{children}</main>
    </AuthProvider>
  );
}
