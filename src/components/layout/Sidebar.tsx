'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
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
          "bg-card border-r border-border flex flex-col justify-between h-screen sticky top-0 shrink-0 overflow-hidden hidden md:flex z-30 text-foreground transition-[width] duration-200 ease-in-out",
          isOpen ? "w-64" : "w-16"
        )}
      >
        <div className={cn("flex flex-col justify-between h-full shrink-0 transition-[width] duration-200", isOpen ? "w-64" : "w-16")}>
          <div className="flex flex-col flex-1 min-h-0">
            {/* Brand Header */}
            {isOpen ? (
              <div className="p-5 shrink-0 flex items-center justify-between gap-2">
                <BrandLogo size="md" showWordmark href="/" priority />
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
            ) : (
              <div className="py-5 shrink-0 flex items-center justify-center">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={toggleSidebar}
                      className="group relative flex items-center justify-center w-10 h-10 rounded-xl hover:bg-accent transition-all cursor-pointer text-muted-foreground hover:text-foreground focus:outline-none"
                      aria-label="Open sidebar"
                    >
                      {/* Default: Logo */}
                      <div className="transition-all duration-200 group-hover:scale-90 group-hover:opacity-0 flex items-center justify-center">
                        <Image
                          src="/images/logo-bg-remove.png"
                          alt="GramGains"
                          width={28}
                          height={28}
                          className="object-contain select-none"
                          priority
                        />
                      </div>
                      {/* Hover: Toggle Icon */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200">
                        <PanelLeft className="w-5 h-5" />
                      </div>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    <p>Open sidebar <span className="text-muted-foreground ml-1 text-[10px]">Ctrl+Shift+S</span></p>
                  </TooltipContent>
                </Tooltip>
              </div>
            )}

            {/* Navigation Items */}
            <nav className={cn("space-y-1.5 flex-1", isOpen ? "px-3.5" : "px-2 flex flex-col items-center")}>
              {navItems.map((item) => {
                const isActive = pathname === item.href;
                const Icon = item.icon;

                const linkContent = (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center transition-all text-sm font-medium",
                      isOpen
                        ? "gap-3.5 px-4 py-3 rounded-2xl w-full"
                        : "justify-center w-10 h-10 rounded-xl",
                      isActive
                        ? "bg-accent text-accent-foreground font-semibold"
                        : "text-muted-foreground hover:text-accent-foreground hover:bg-accent/50"
                    )}
                    aria-label={item.label}
                  >
                    <Icon className={cn("w-5 h-5 shrink-0", isActive ? "text-accent-foreground" : "text-muted-foreground")} />
                    {isOpen && <span className="truncate">{item.label}</span>}
                  </Link>
                );

                if (!isOpen) {
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        {linkContent}
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        <p>{item.label}</p>
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                return linkContent;
              })}
            </nav>
          </div>

          {/* Bottom Actions (Logout/Guest) */}
          <div className={cn("pb-6 pt-2 border-t border-border", isOpen ? "px-3.5 space-y-1.5" : "px-2 flex flex-col items-center")}>
            {isGuest ? (
              isOpen ? (
                <button
                  onClick={handleExitGuest}
                  className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-amber-600 hover:bg-amber-500/10"
                >
                  <UserX className="w-5 h-5 shrink-0" />
                  <span>Exit Guest Mode</span>
                </button>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={handleExitGuest}
                      className="flex items-center justify-center w-10 h-10 rounded-xl transition-all text-amber-600 hover:bg-amber-500/10"
                      aria-label="Exit Guest Mode"
                    >
                      <UserX className="w-5 h-5 shrink-0" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    <p>Exit Guest Mode</p>
                  </TooltipContent>
                </Tooltip>
              )
            ) : (
              isOpen ? (
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-muted-foreground hover:text-red-600 hover:bg-red-500/10"
                >
                  <LogOut className="w-5 h-5 shrink-0 text-muted-foreground" />
                  <span>Logout</span>
                </button>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={handleSignOut}
                      className="flex items-center justify-center w-10 h-10 rounded-xl transition-all text-muted-foreground hover:text-red-600 hover:bg-red-500/10"
                      aria-label="Logout"
                    >
                      <LogOut className="w-5 h-5 shrink-0 text-muted-foreground" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    <p>Logout</p>
                  </TooltipContent>
                </Tooltip>
              )
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Tab Bar */}
      <BottomTabBar />
    </>
  );
};
