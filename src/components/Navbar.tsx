'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Compass,
  Sparkles,
  Plus,
  Users,
  MessageSquare,
  Bell,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  LayoutDashboard,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  Flame,
} from 'lucide-react';
import { useTheme } from './ThemeProvider';
import { useCurrency } from './CurrencyProvider';
import { useSound } from './SoundProvider';
import { useAuth } from './AuthProvider';
import { CURRENCY_META, type SupportedCurrency } from '@/lib/geo';
import { Avatar } from './ui/Primitives';
import { cn } from '@/lib/ids';

const NAV_LINKS = [
  { href: '/', label: 'Feed', icon: Flame },
  { href: '/ask', label: 'Anon Ask', icon: MessageSquare },
  { href: '/dive', label: 'Daily Dive', icon: Sparkles },
  { href: '/memes', label: 'Meme Lab', icon: Compass },
  { href: '/explore', label: 'Giveaways', icon: Users },
];

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { currency, setCurrency } = useCurrency();
  const { muted, toggleMute } = useSound();
  const { user, unreadNotifications, unreadMessages, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  const isStaff = user && ['support_agent', 'moderator', 'admin', 'super_admin'].includes(user.role);

  return (
    <>
      <header className="sticky top-0 z-40 bg-paper/95 backdrop-blur-md border-b-2 border-border w-full">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0 group min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-acid text-[#111111] border-2 border-border shadow-sticker-sm font-display font-black text-base sm:text-lg -rotate-3 group-hover:rotate-3 transition-transform shrink-0">
              A!
            </span>
            <span className="font-display font-black text-lg sm:text-xl tracking-tight leading-none whitespace-nowrap">
              Aje<span className="text-coral">eb</span>
              <span className="hidden sm:inline text-xs font-mono text-muted ml-0.5">.lol</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-display font-bold border-2 transition-all',
                    active
                      ? 'bg-ink text-paper border-border shadow-sticker-sm'
                      : 'border-transparent hover:border-border hover:bg-surface'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
              aria-label="Select display currency"
              title="Region pricing (auto-detected)"
              className="h-9 px-1.5 sm:px-2 rounded-xl border-2 border-border bg-surface font-mono font-bold text-[11px] sm:text-xs cursor-pointer shrink-0"
            >
              {(Object.keys(CURRENCY_META) as SupportedCurrency[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_META[code].flag} {code}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'SFX Off — tap to enable' : 'SFX On — tap to mute'}
              className="hidden sm:flex w-9 h-9 rounded-xl border-2 border-border bg-surface items-center justify-center hover:bg-surface-2 transition-transform active:scale-90 shrink-0"
            >
              {muted ? <VolumeX className="w-4 h-4 text-muted" /> : <Volume2 className="w-4 h-4 text-coral" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="w-9 h-9 rounded-xl border-2 border-border bg-surface flex items-center justify-center hover:bg-surface-2 transition-transform active:scale-90 shrink-0"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-acid" />}
            </button>

            <Link
              href="/tasks/new"
              className="hidden sm:inline-flex kb-btn bg-coral text-white py-2 px-3.5 text-sm whitespace-nowrap shrink-0 hover:brightness-105"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              Post Task
            </Link>

            {user ? (
              <div className="flex items-center gap-1.5 relative">
                <Link
                  href="/messages"
                  aria-label="Messages"
                  className="relative w-9 h-9 rounded-xl border-2 border-border bg-surface flex items-center justify-center hover:bg-surface-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  {unreadMessages > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-coral text-white border border-border text-[10px] font-mono font-bold flex items-center justify-center">
                      {unreadMessages > 9 ? '9+' : unreadMessages}
                    </span>
                  )}
                </Link>
                <Link
                  href="/dashboard?tab=notifications"
                  aria-label="Notifications"
                  className="relative w-9 h-9 rounded-xl border-2 border-border bg-surface flex items-center justify-center hover:bg-surface-2"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-acid text-[#111111] border border-border text-[10px] font-mono font-bold flex items-center justify-center">
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-label="Open account menu"
                  className="rounded-full focus:outline-none focus:ring-2 focus:ring-acid"
                >
                  <Avatar src={user.avatarUrl} name={user.displayName} size="md" />
                </button>

                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 top-12 z-50 w-56 kb-card p-2 bg-surface">
                      <div className="px-3 py-2 border-b-2 border-surface-2 mb-1">
                        <p className="font-display font-black text-sm truncate">{user.displayName}</p>
                        <p className="font-mono text-xs text-muted truncate">@{user.username}</p>
                      </div>
                      <Link
                        href="/dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-surface-2"
                      >
                        <LayoutDashboard className="w-4 h-4" /> Dashboard
                      </Link>
                      <Link
                        href={`/users/${user.username}`}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-surface-2"
                      >
                        <Users className="w-4 h-4" /> Public Profile
                      </Link>
                      {isStaff && (
                        <Link
                          href="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-coral hover:bg-surface-2"
                        >
                          <ShieldAlert className="w-4 h-4" /> Admin Console
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={logout}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-left hover:bg-surface-2 mt-1 border-t border-surface-2"
                      >
                        <LogOut className="w-4 h-4" /> Log out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/auth/login"
                  className="hidden sm:inline-flex font-display font-bold text-sm px-3 py-2 rounded-xl hover:bg-surface-2"
                >
                  Log in
                </Link>
                <Link
                  href="/auth/register"
                  className="kb-btn bg-acid text-[#111111] py-1.5 sm:py-2 px-2.5 sm:px-3.5 text-xs sm:text-sm whitespace-nowrap shrink-0"
                >
                  Join<span className="hidden sm:inline"> 18+</span>
                </Link>
              </div>
            )}

            <button
              type="button"
              className="md:hidden w-9 h-9 rounded-xl border-2 border-border bg-surface flex items-center justify-center shrink-0"
              onClick={() => {
                setMenuOpen(false);
                setMobileOpen((o) => !o);
              }}
              aria-label="Toggle mobile menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile slide-down drawer (works for both signed-in and signed-out users) */}
        {mobileOpen && (
          <div className="md:hidden border-t-2 border-border bg-surface px-4 py-3 space-y-1.5">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-display font-bold text-sm border-2 transition-colors',
                    active ? 'bg-acid text-[#0f0f0f] border-border' : 'border-transparent hover:bg-surface-2'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={toggleMute}
              className="sm:hidden w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-display font-bold text-sm border-2 border-transparent hover:bg-surface-2"
            >
              {muted ? <VolumeX className="w-4 h-4 text-muted" /> : <Volume2 className="w-4 h-4 text-coral" />}
              Sound Effects: {muted ? 'Off' : 'On'}
            </button>
            <Link
              href="/tasks/new"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 kb-btn bg-coral text-white text-sm w-full mt-2"
            >
              <Plus className="w-4 h-4 stroke-[3]" /> Post a Bounty (₹199+)
            </Link>
            {!user && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-surface-2">
                <Link
                  href="/auth/login"
                  onClick={() => setMobileOpen(false)}
                  className="kb-btn bg-paper text-ink text-xs py-2"
                >
                  Log in
                </Link>
                <Link
                  href="/auth/register"
                  onClick={() => setMobileOpen(false)}
                  className="kb-btn bg-acid text-[#0f0f0f] text-xs py-2"
                >
                  Join 18+
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Mobile bottom navigation bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-paper/95 backdrop-blur-md border-t-2 border-border px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around"
        aria-label="Mobile navigation"
      >
        <Link
          href="/explore"
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-mono font-bold',
            pathname.startsWith('/explore') ? 'text-coral' : 'text-muted'
          )}
        >
          <Compass className="w-5 h-5" />
          Explore
        </Link>
        <Link
          href="/surprise"
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-mono font-bold',
            pathname.startsWith('/surprise') ? 'text-coral' : 'text-muted'
          )}
        >
          <Sparkles className="w-5 h-5" />
          Surprise
        </Link>
        <Link
          href="/tasks/new"
          aria-label="Create task"
          className="w-11 h-11 -mt-5 rounded-2xl bg-coral text-white border-2 border-border shadow-sticker-sm flex items-center justify-center"
        >
          <Plus className="w-6 h-6 stroke-[3]" />
        </Link>
        <Link
          href="/dive"
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-mono font-bold',
            pathname.startsWith('/dive') ? 'text-coral' : 'text-muted'
          )}
        >
          <Flame className="w-5 h-5" />
          Dive
        </Link>
        <Link
          href={user ? '/dashboard' : '/auth/login'}
          className={cn(
            'flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-mono font-bold',
            pathname.startsWith('/dashboard') ? 'text-coral' : 'text-muted'
          )}
        >
          <LayoutDashboard className="w-5 h-5" />
          {user ? 'Home' : 'Sign in'}
        </Link>
      </nav>
    </>
  );
}
