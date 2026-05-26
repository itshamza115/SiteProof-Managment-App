'use client';

import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useAuthStore } from '@/store/use-auth-store';
import { useOrgStore } from '@/store/use-org-store';
import { getUserProfile, getUserOrganizations } from '@/lib/db';
import { useRouter, usePathname } from 'next/navigation';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setProfile, setLoading, isLoading } = useAuthStore();
  const { setOrganizations, setActiveOrg } = useOrgStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser) {
        try {
          const profile = await getUserProfile(firebaseUser.uid);
          setProfile(profile);
          
          const orgs = await getUserOrganizations(firebaseUser.uid);
          setOrganizations(orgs);
          if (orgs.length > 0) {
            setActiveOrg(orgs[0]);
          } else if (pathname !== '/onboarding') {
            router.push('/onboarding');
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      } else {
        setProfile(null);
        setOrganizations([]);
        setActiveOrg(null);
      }
      
      setLoading(false);
    });

    return () => unsubscribe();
  }, [setUser, setProfile, setOrganizations, setActiveOrg, setLoading, router, pathname]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
      </div>
    );
  }

  return <>{children}</>;
}
