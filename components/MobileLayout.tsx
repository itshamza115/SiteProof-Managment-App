'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { HardHat, Home, FolderKanban, Plus, AlertTriangle, LayoutGrid, Bell, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import QuickAddSheet from './QuickAddSheet';

interface MobileLayoutProps {
  children: React.ReactNode;
  unreadCount: number;
}

export default function MobileLayout({ children, unreadCount }: MobileLayoutProps) {
  const { activeOrg } = useOrgStore();
  const { profile } = useAuthStore();
  const pathname = usePathname();
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

  const navItems = [
    { name: 'Home', href: '/dashboard', icon: Home },
    { name: 'Projects', href: '/projects', icon: FolderKanban },
    { name: 'Quick Add', action: () => setIsQuickAddOpen(true), icon: Plus, isSpecial: true },
    { name: 'Issues', href: '/issues', icon: AlertTriangle },
    { name: 'Menu', href: '/menu', icon: LayoutGrid },
  ];

  if (!activeOrg) return null;

  return (
    <div className="flex flex-col h-screen bg-slate-50 overflow-hidden">
      {/* Mobile Header */}
      <header className="h-14 flex items-center justify-between px-4 border-b bg-white shrink-0 z-30">
        <div className="flex items-center gap-2 overflow-hidden">
          <HardHat className="h-5 w-5 text-slate-900 shrink-0" />
          <span className="text-base font-bold tracking-tight truncate max-w-[180px]">
            {activeOrg.name}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Link href="/notifications">
            <Button variant="ghost" size="icon" className="relative h-10 w-10">
              <Bell className="h-5 w-5 text-slate-600" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                </span>
              )}
            </Button>
          </Link>
          <Link href="/profile">
            <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold ml-1 overflow-hidden border border-slate-100">
              {profile?.fullName?.charAt(0) || <User className="h-4 w-4" />}
            </div>
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto pb-24">
        {children}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-2 pb-safe-bottom z-40">
        <div className="flex items-center justify-around h-16 max-w-lg mx-auto relative">
          {navItems.map((item) => {
            if (item.isSpecial) {
              return (
                <div key={item.name} className="relative -top-4 flex flex-col items-center">
                  <button
                    onClick={item.action}
                    className="flex items-center justify-center w-12 h-12 rounded-full bg-blue-600 text-white shadow-lg shadow-blue-200 active:scale-95 transition-transform"
                    aria-label="Quick Add"
                  >
                    <item.icon className="h-6 w-6" />
                  </button>
                  <span className="text-[9px] font-bold text-blue-600 mt-1 uppercase tracking-wider">
                    {item.name}
                  </span>
                </div>
              );
            }

            const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href!));
            
            return (
              <Link
                key={item.name}
                href={item.href!}
                className={`flex flex-col items-center justify-center w-full h-full min-h-[60px] transition-colors ${
                  isActive ? 'text-blue-600' : 'text-slate-400'
                }`}
              >
                <item.icon className={`h-6 w-6 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                <span className={`text-[10px] font-medium mt-1 ${isActive ? 'font-bold' : ''}`}>
                  {item.name}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Quick Add Sheet */}
      <QuickAddSheet 
        isOpen={isQuickAddOpen} 
        onClose={() => setIsQuickAddOpen(false)} 
      />
    </div>
  );
}
