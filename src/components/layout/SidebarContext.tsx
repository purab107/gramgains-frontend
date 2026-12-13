'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';

interface SidebarContextValue {
  isOpen: boolean;
  isCollapsed: boolean;
  toggleSidebar: () => void;
  openSidebar: () => void;
  closeSidebar: () => void;
}

const STORAGE_KEY = 'gramgains_sidebar_open';

const SidebarContext = createContext<SidebarContextValue>({
  isOpen: true,
  isCollapsed: false,
  toggleSidebar: () => {},
  openSidebar: () => {},
  closeSidebar: () => {},
});

export const SidebarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(true);

  // Restore saved state from localStorage after mount to prevent SSR hydration mismatch
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        setIsOpen(stored === 'true');
      }
    } catch {
      // localStorage unavailable or disabled
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore localStorage write error
      }
      return next;
    });
  }, []);

  const openSidebar = useCallback(() => {
    setIsOpen(true);
    try {
      localStorage.setItem(STORAGE_KEY, 'true');
    } catch {}
  }, []);

  const closeSidebar = useCallback(() => {
    setIsOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, 'false');
    } catch {}
  }, []);

  // Global keyboard shortcut: Ctrl+Shift+S or Cmd+Shift+S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'S' || e.key === 's')) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar]);

  return (
    <SidebarContext.Provider
      value={{
        isOpen,
        isCollapsed: !isOpen,
        toggleSidebar,
        openSidebar,
        closeSidebar,
      }}
    >
      <TooltipProvider delayDuration={150}>
        {children}
      </TooltipProvider>
    </SidebarContext.Provider>
  );
};

export const useSidebar = () => useContext(SidebarContext);
