'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { 
  Calendar, 
  Bell, 
  Scale, 
  UserX,
  X 
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { UserNav } from '@/components/auth/UserNav';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useIsGuest } from '@/lib/guest-session';
import { getLocalDateString, formatHeaderDate } from '@/lib/date-utils';

interface NavbarProps {
  selectedDate?: string;
  onDateChange?: (date: string) => void;
  userProfile?: {
    name: string;
    targetCalories?: number;
  } | null;
  onOpenLogModal?: () => void;
  onOpenWeightModal?: () => void;
  hasPendingWeight?: boolean;
  title?: string;
  subtitle?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  selectedDate = getLocalDateString(),
  onDateChange,
  userProfile,
  onOpenLogModal,
  onOpenWeightModal,
  hasPendingWeight = false,
  title,
  subtitle,
}) => {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isGuest = useIsGuest();

  // Close notifications on click outside or Escape
  useEffect(() => {
    if (!notificationsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notificationsOpen]);

  const fullName = userProfile?.name || 'Purab';
  const firstName = fullName.split(' ')[0] || 'Purab';

  // Determine title & subtitle dynamically if not explicitly provided
  let headerTitle = title;
  let headerSubtitle = subtitle;

  if (!headerTitle || !headerSubtitle) {
    if (pathname === '/tracker') {
      headerTitle = headerTitle || 'Daily Tracker';
      headerSubtitle = headerSubtitle || 'Log your meals, track macros, and monitor water intake.';
    } else if (pathname === '/analytics') {
      headerTitle = headerTitle || 'Metabolic Analytics';
      headerSubtitle = headerSubtitle || 'Real-world energy expenditure, smoothed weight trends, and actionable insights.';
    } else if (pathname === '/profile') {
      headerTitle = headerTitle || 'Profile & Settings Hub';
      headerSubtitle = headerSubtitle || 'Manage your personal biometrics, macro calculations, and app configurations.';
    } else if (pathname === '/saved-meals') {
      headerTitle = headerTitle || 'Saved Meals';
      headerSubtitle = headerSubtitle || 'Manage your custom recipes and saved meal preps.';
    } else if (pathname === '/calculator') {
      headerTitle = headerTitle || 'Metabolic Calculator';
      headerSubtitle = headerSubtitle || 'Calculate your TDEE, BMR, and target macronutrient goals.';
    } else {
      // Default to Home tab header format
      headerTitle = headerTitle || `Welcome back, ${firstName}!`;
      headerSubtitle = headerSubtitle || 'Fuel your goals, one meal at a time.';
    }
  }

  return (
    <header className="w-full bg-transparent px-4 lg:px-8 py-4 flex items-center justify-between">
      {/* Mobile Brand & Desktop Main Header Title */}
      <div className="flex items-center gap-3">
        {/* Mobile brand */}
        <div className="flex items-center md:hidden">
          <BrandLogo size="sm" showWordmark href="/" priority />
        </div>

        {/* Main Header Title & Subtitle for Desktop */}
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {headerTitle}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {headerSubtitle}
          </p>
        </div>
      </div>

      {/* Header Right Actions: Date | Divider | Bell | Dark Mode Toggle | Profile PFP */}
      <div className="flex items-center gap-2.5 sm:gap-3.5">
        {/* Guest Mode Pill */}
        {isGuest && (
          <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-1">
            <UserX className="w-3.5 h-3.5 text-amber-500" />
            <span className="text-[11px] font-semibold text-amber-600">Guest Session</span>
          </div>
        )}

        {/* Date Display / Picker */}
        {onDateChange ? (
          <label className="relative flex items-center gap-1.5 sm:gap-2 text-muted-foreground hover:text-foreground cursor-pointer transition-colors bg-muted/40 hover:bg-muted/70 px-2 sm:px-2.5 py-1.5 rounded-xl border border-border/60 text-xs sm:text-sm shrink-0">
            <Calendar className="w-4 h-4 text-primary shrink-0" />
            <span className="font-medium text-foreground hidden min-[520px]:inline whitespace-nowrap">
              {formatHeaderDate(selectedDate)}
            </span>
            <input
              type="date"
              value={selectedDate}
              max={getLocalDateString()}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                const today = getLocalDateString();
                onDateChange(val > today ? today : val);
              }}
              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
            />
          </label>
        ) : (
          <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground shrink-0">
            <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="text-xs sm:text-sm font-normal text-muted-foreground hidden min-[520px]:inline whitespace-nowrap">
              {formatHeaderDate(selectedDate)}
            </span>
          </div>
        )}


        {/* Vertical Divider */}
        <div className="h-7 w-[1px] bg-border mx-0.5 hidden sm:block" />

        {/* Notification Bell with Indicator Badge & Popover */}
        <div className="relative" ref={notificationRef}>
          <button
            type="button"
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="relative p-2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-full hover:bg-muted/50 focus:outline-none"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            {hasPendingWeight ? (
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
              </span>
            ) : (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-primary rounded-full ring-2 ring-card" />
            )}
          </button>

          {/* Mobile Backdrop Overlay */}
          {notificationsOpen && (
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 sm:hidden animate-in fade-in duration-150"
              onClick={() => setNotificationsOpen(false)}
              aria-hidden="true"
            />
          )}

          {/* Notifications Dropdown Card */}
          {notificationsOpen && (
            <div className="fixed inset-x-4 top-16 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 z-50 bg-card/95 backdrop-blur-md border border-border/80 rounded-2xl shadow-xl p-4 animate-in fade-in zoom-in-95 duration-150 text-foreground">
              <div className="flex items-center justify-between pb-3 border-b border-border/60">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-foreground">Notifications</h4>
                  {hasPendingWeight && (
                    <span className="px-2 py-0.5 text-[10px] font-medium bg-amber-500/15 text-amber-500 rounded-full">
                      Action required
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setNotificationsOpen(false)}
                  className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                  aria-label="Close notifications"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-2.5">
                {hasPendingWeight ? (
                  <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
                        <Scale className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-foreground">Today&apos;s Weigh-In</p>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                          Log your scale reading to keep your adaptive expenditure and macro targets calibrated.
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        setNotificationsOpen(false);
                        onOpenWeightModal?.();
                      }}
                      className="w-full h-8 text-xs font-medium gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground transition-all shadow-sm"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>Log Today&apos;s Weight</span>
                    </Button>
                  </div>
                ) : (
                  <div className="py-5 flex flex-col items-center justify-center text-center gap-1.5">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-1">
                      <Bell className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-medium text-foreground">All caught up</p>
                    <p className="text-[11px] text-muted-foreground">No pending notifications right now.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* User Profile Dropdown (Circle PFP at last) */}
        <UserNav userProfileName={userProfile?.name} />
      </div>
    </header>
  );
};
