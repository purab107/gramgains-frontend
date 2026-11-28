'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  Home, 
  SquarePen, 
  Bookmark, 
  LogOut,
  UserX,
  BarChart3,
  User,
  PanelLeft
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { signOut } from '@/lib/auth-client';
import { useIsGuest, endGuestSession } from '@/lib/guest-session';
import { BottomTabBar } from './BottomTabBar';
import { useSidebar } from './SidebarContext';
import { cn } from '@/lib/utils';

interface SidebarProps {
  userProfile?: {
    name: string;
    targetCalories: number;
    goal: string;
  } | null;
}

export const Sidebar: React.FC<SidebarProps> = ({ userProfile }) => {
  const pathname = usePathname();
  const router = useRouter();
  const isGuest = useIsGuest();
  const { isOpen, toggleSidebar } = useSidebar();

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace('/login');
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const handleExitGuest = () => {
    endGuestSession();
    router.replace('/login');
  };

  const navItems = [
    {
      label: 'Home',
      href: '/',
      icon: Home,
    },
    {
      label: 'Tracker',
      href: '/tracker',
      icon: SquarePen,
    },
    {
      label: 'Analytics',
      href: '/analytics',
      icon: BarChart3,
    },
    {
      label: 'Saved Meals',
      href: '/saved-meals',
      icon: Bookmark,
    },
    {
      label: 'Profile',
      href: '/profile',
      icon: User,
    },
  ];

  return (
    <>
      <aside
        className={cn(
          "bg-card border-border flex flex-col justify-between h-screen sticky top-0 shrink-0 overflow-hidden hidden md:flex z-30 text-foreground transition-[width,border-color] duration-200 ease-in-out",
          isOpen ? "w-64 border-r" : "w-0 border-r-0 pointer-events-none"
        )}
      >
        <div className="w-64 flex flex-col justify-between h-full shrink-0">
          <div className="flex flex-col flex-1 min-h-0">
            {/* Brand Header */}
            <div className="p-6 shrink-0 flex items-center justify-between gap-2">
              <BrandLogo size="md" showWordmark showSubtitle href="/" priority />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggleSidebar}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg shrink-0 transition-colors"
                    aria-label="Close sidebar"
                  >
                    <PanelLeft className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>Close sidebar <span className="text-muted-foreground ml-1 text-[10px]">Ctrl+Shift+S</span></p>
                </TooltipContent>
              </Tooltip>
            </div>

          {/* Main Navigation Items */}
          <nav className="px-3.5 space-y-1.5 flex-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all text-sm font-medium ${
                    isActive
                      ? 'bg-accent text-accent-foreground font-semibold'
                      : 'text-muted-foreground hover:text-accent-foreground hover:bg-accent/50'
                  }`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-accent-foreground' : 'text-muted-foreground'}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions (Logout/Guest) */}
        <div className="px-3.5 pb-6 pt-2 space-y-1.5 border-t border-border">
          {isGuest ? (
            <button
              onClick={handleExitGuest}
              className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-amber-600 hover:bg-amber-500/10"
            >
              <UserX className="w-5 h-5 shrink-0" />
              <span>Exit Guest Mode</span>
            </button>
          ) : (
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-muted-foreground hover:text-red-600 hover:bg-red-500/10"
            >
              <LogOut className="w-5 h-5 shrink-0 text-muted-foreground" />
              <span>Logout</span>
            </button>
          )}
        </div>
        </div>
      </aside>

      {/* Mobile Bottom Tab Bar */}
      <BottomTabBar />
    </>
  );
};
