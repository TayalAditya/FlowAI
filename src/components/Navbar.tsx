'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { LayoutDashboard, CheckSquare, Calendar, LogOut, Sparkles } from 'lucide-react';
import Image from 'next/image';
import Logo from './Logo';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks',     label: 'Tasks',     icon: CheckSquare },
  { href: '/schedule',  label: 'Schedule',  icon: Calendar },
  { href: '/showcase',  label: 'AI',        icon: Sparkles },
];

export default function Navbar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  return (
    <>
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
      background: '#FFFFF9', borderBottom: '2px solid #0c0c0a',
    }}>
      <div style={{
        maxWidth: 1152, margin: '0 auto', padding: '0 16px',
        height: 56, display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', gap: 12,
      }}>

        {/* Logo */}
        <Logo href="/dashboard" size={30} fontSize={17} />

        {/* Nav links — top bar (hidden on mobile, replaced by bottom nav) */}
        <div className="mobile-nav-hide" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  padding: '6px 10px', borderRadius: 2, textDecoration: 'none',
                  fontFamily: 'var(--font-brutal)', fontWeight: 700, fontSize: 13,
                  color: active ? '#0c0c0a' : '#6B6B5E',
                  background: active ? '#00C566' : 'transparent',
                  border: active ? '2px solid #0c0c0a' : '2px solid transparent',
                  boxShadow: active ? '2px 2px 0 #0c0c0a' : 'none',
                  transition: 'all 0.12s ease',
                }}
                onMouseEnter={e => { if (!active) { const el = e.currentTarget as HTMLAnchorElement; el.style.background = '#EDFBF1'; el.style.color = '#0c0c0a'; el.style.border = '2px solid #0c0c0a'; } }}
                onMouseLeave={e => { if (!active) { const el = e.currentTarget as HTMLAnchorElement; el.style.background = 'transparent'; el.style.color = '#6B6B5E'; el.style.border = '2px solid transparent'; } }}
              >
                <Icon size={14} />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>

        {/* User */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {user?.photoURL && (
            <Image
              src={user.photoURL}
              alt={user.displayName ?? 'User'}
              width={28} height={28}
              style={{ borderRadius: 2, border: '2px solid #0c0c0a' }}
            />
          )}
          <span className="hidden md:block" style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#6B6B5E', maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.displayName?.split(' ')[0]}
          </span>
          <button
            onClick={signOut}
            style={{ padding: 6, borderRadius: 2, background: 'transparent', border: 'none', cursor: 'pointer', color: '#6B6B5E', display: 'flex', alignItems: 'center', transition: 'color 0.15s' }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#e11d48'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#6B6B5E'; }}
            title="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </nav>

    {/* Mobile bottom nav */}
    <div className="mobile-nav">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
              textDecoration: 'none', position: 'relative',
              color: active ? '#0c0c0a' : '#6B6B5E',
              background: active ? '#EDFBF1' : 'transparent',
              fontFamily: 'var(--font-brutal)', fontWeight: 700, fontSize: 10, letterSpacing: '0.02em',
              borderRight: '2px solid #0c0c0a',
              transition: 'background 0.12s',
            }}
          >
            {active && <span style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: '#00C566' }} />}
            <Icon size={18} strokeWidth={active ? 2.5 : 2} />
            <span>{label}</span>
          </Link>
        );
      })}
    </div>
    </>
  );
}
