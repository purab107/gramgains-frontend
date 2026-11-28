'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { 
  Calendar, 
  Bell, 
  Scale, 
  UserX,
  PanelLeft
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { UserNav } from '@/components/auth/UserNav';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useSidebar } from './SidebarContext';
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
  const pathname = usePathname();
  const isGuest = useIsGuest();
  const { isOpen, toggleSidebar } = useSidebar();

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

        {/* Sidebar Open Toggle Button (Desktop when collapsed) */}
        {!isOpen && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                className="hidden md:flex h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg shrink-0 transition-colors"
                aria-label="Open sidebar"
              >
                <PanelLeft className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>Open sidebar <span className="text-muted-foreground ml-1 text-[10px]">Ctrl+Shift+S</span></p>
            </TooltipContent>
          </Tooltip>
        )}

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
        <div className="relative">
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

          {/* Notifications Dropdown Card */}
          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-card border border-border rounded-2xl shadow-xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-foreground">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Notifications</h4>
                <button
                  onClick={() => setNotificationsOpen(false)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Close
                </button>
              </div>

              <div className="py-2 space-y-2">
                {hasPendingWeight ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex flex-col gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                        <Scale className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-foreground">Today&apos;s Weigh-In Pending</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                          You haven&apos;t logged your scale reading today. Consistent tracking keeps your adaptive TDEE calibrated.
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        setNotificationsOpen(false);
                        onOpenWeightModal?.();
                      }}
                      className="w-full h-8 text-xs font-semibold gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>Log Today&apos;s Weight</span>
                    </Button>
                  </div>
                ) : (
                  <div className="py-4 text-center text-xs text-muted-foreground">
                    All caught up! No pending notifications.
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
