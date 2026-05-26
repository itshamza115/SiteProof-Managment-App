'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/use-auth-store';
import { useOrgStore } from '@/store/use-org-store';
import { auth, db } from '@/lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { HardHat, LayoutDashboard, FolderKanban, ClipboardList, AlertTriangle, Package, FileText, Settings, LogOut, Menu, X, Moon, Sun, Palette, Clock, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useThemeStore, Theme } from '@/store/use-theme-store';
import { useIsMobile } from '@/hooks/use-mobile';
import MobileLayout from '@/components/MobileLayout';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuthStore();
  const { activeOrg } = useOrgStore();
  const { theme, setTheme } = useThemeStore();
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [unreadCount, setUnreadCount] = useState(0);

  if (pathname !== prevPathname) {
    setIsMobileMenuOpen(false);
    setPrevPathname(pathname);
  }

  useEffect(() => {
    if (!user) {
      router.push('/login');
    } else if (!activeOrg && pathname !== '/onboarding') {
      router.push('/onboarding');
    }
  }, [user, activeOrg, router, pathname]);

  useEffect(() => {
    if (!user || !activeOrg) return;

    const q = query(
      collection(db, 'notifications'),
      where('organizationId', '==', activeOrg.id),
      where('userId', '==', user.uid),
      where('read', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUnreadCount(snapshot.docs.length);
    }, (error) => {
      console.error("Error fetching notifications:", error);
    });

    return () => unsubscribe();
  }, [user, activeOrg]);

  if (!user || !activeOrg) return null;

  if (isMobile) {
    return (
      <MobileLayout unreadCount={unreadCount}>
        {children}
      </MobileLayout>
    );
  }

  const navItems = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Projects', href: '/projects', icon: FolderKanban },
    { name: 'Timesheets', href: '/timesheets', icon: Clock },
    { name: 'Issues', href: '/issues', icon: AlertTriangle },
    { name: 'Deliveries', href: '/deliveries', icon: Package },
    { name: 'Compliance', href: '/compliance', icon: ClipboardList },
    { name: 'Reports', href: '/reports', icon: FileText },
    { name: 'Notifications', href: '/notifications', icon: Bell, badge: unreadCount },
    { name: 'Team', href: '/team', icon: Settings },
  ];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-white z-20">
        <div className="h-16 flex items-center px-6 border-b">
          <HardHat className="h-6 w-6 text-slate-900" />
          <span className="ml-2 text-lg font-bold tracking-tight truncate">{activeOrg.name}</span>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link key={item.name} href={item.href} className={`flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                <div className="flex items-center">
                  <item.icon className={`mr-3 h-5 w-5 ${isActive ? 'text-slate-900' : 'text-slate-400'}`} />
                  {item.name}
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t">
          <div className="flex items-center justify-between mb-4 px-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Theme</span>
            <div className="flex gap-1">
              <button onClick={() => setTheme('light')} className={`p-1.5 rounded-md ${theme === 'light' ? 'bg-slate-200 text-slate-900' : 'text-slate-500 hover:bg-slate-100'}`} title="Light"><Sun className="h-4 w-4" /></button>
              <button onClick={() => setTheme('dark')} className={`p-1.5 rounded-md ${theme === 'dark' ? 'bg-slate-200 text-slate-900' : 'text-slate-500 hover:bg-slate-100'}`} title="Dark"><Moon className="h-4 w-4" /></button>
              <button onClick={() => setTheme('dark-green')} className={`p-1.5 rounded-md ${theme === 'dark-green' ? 'bg-emerald-200 text-emerald-900' : 'text-emerald-500 hover:bg-emerald-100'}`} title="Dark Green"><Palette className="h-4 w-4" /></button>
              <button onClick={() => setTheme('dark-blue')} className={`p-1.5 rounded-md ${theme === 'dark-blue' ? 'bg-blue-200 text-blue-900' : 'text-blue-500 hover:bg-blue-100'}`} title="Dark Blue"><Palette className="h-4 w-4" /></button>
              <button onClick={() => setTheme('dark-red')} className={`p-1.5 rounded-md ${theme === 'dark-red' ? 'bg-red-200 text-red-900' : 'text-red-500 hover:bg-red-100'}`} title="Dark Red"><Palette className="h-4 w-4" /></button>
            </div>
          </div>
          <Link href="/profile" className="flex items-center mb-4 hover:bg-slate-50 p-2 rounded-md transition-colors cursor-pointer">
            <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold shrink-0">
              {profile?.fullName?.charAt(0) || 'U'}
            </div>
            <div className="ml-3 truncate">
              <p className="text-sm font-medium text-slate-900 truncate">{profile?.fullName}</p>
              <p className="text-xs text-slate-500 truncate">{profile?.email}</p>
            </div>
          </Link>
          <Button variant="ghost" className="w-full justify-start text-slate-600" onClick={() => auth.signOut()}>
            <LogOut className="mr-3 h-4 w-4" />
            Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="fixed inset-0 bg-slate-900/80" onClick={() => setIsMobileMenuOpen(false)} />
          <aside className="relative flex w-64 flex-col bg-white h-full shadow-xl">
            <div className="h-16 flex items-center justify-between px-4 border-b">
              <div className="flex items-center">
                <HardHat className="h-6 w-6 text-slate-900" />
                <span className="ml-2 text-lg font-bold tracking-tight truncate">{activeOrg.name}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(false)}>
                <X className="h-6 w-6" />
              </Button>
            </div>
            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
              {navItems.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link key={item.name} href={item.href} className={`flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                    <div className="flex items-center">
                      <item.icon className={`mr-3 h-5 w-5 ${isActive ? 'text-slate-900' : 'text-slate-400'}`} />
                      {item.name}
                    </div>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t">
              <Link href="/profile" className="flex items-center mb-4 hover:bg-slate-50 p-2 rounded-md transition-colors cursor-pointer" onClick={() => setIsMobileMenuOpen(false)}>
                <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold shrink-0">
                  {profile?.fullName?.charAt(0) || 'U'}
                </div>
                <div className="ml-3 truncate">
                  <p className="text-sm font-medium text-slate-900 truncate">{profile?.fullName}</p>
                  <p className="text-xs text-slate-500 truncate">{profile?.email}</p>
                </div>
              </Link>
              <Button variant="ghost" className="w-full justify-start text-slate-600" onClick={() => auth.signOut()}>
                <LogOut className="mr-3 h-4 w-4" />
                Sign out
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden h-16 flex items-center justify-between px-4 border-b bg-white z-10">
          <div className="flex items-center">
            <HardHat className="h-6 w-6 text-slate-900" />
            <span className="ml-2 text-lg font-bold tracking-tight truncate">{activeOrg.name}</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(true)}>
            <Menu className="h-6 w-6" />
          </Button>
        </header>
        
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
