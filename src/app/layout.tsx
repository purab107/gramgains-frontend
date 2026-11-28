import './globals.css';
import type { Metadata } from 'next';
import { Inter } from "next/font/google";
import { cn } from "@/lib/utils";
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { SessionProvider } from '@/components/providers/SessionProvider';
import { DevSkipProvider } from '@/components/dev-skip';
import { SidebarProvider } from '@/components/layout/SidebarContext';

const inter = Inter({subsets:['latin'],variable:'--font-sans',display:'swap'});

export const metadata: Metadata = {
  title: 'GramGains - Modular Calorie & Macro Tracker',
  description: 'Track daily nutrition with IFCT 2017 & INDB datasets',
  icons: {
    icon: [
      { url: '/icon.png', sizes: '48x48', type: 'image/png' },
      { url: '/images/logo-bg-remove.png', sizes: '1024x1024', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
  },
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={cn("font-sans dark", inter.variable)} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <SessionProvider>
            <DevSkipProvider>
              <SidebarProvider>
                {children}
              </SidebarProvider>
            </DevSkipProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
