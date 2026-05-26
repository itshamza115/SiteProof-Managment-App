'use client';

import { toast } from 'sonner';

import { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { HardHat } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createUserProfile, getUserProfile } from '@/lib/db';

export default function SignupPage() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleGoogleSignup = async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      
      const profile = await getUserProfile(result.user.uid);
      if (!profile) {
        await createUserProfile(result.user.uid, result.user.email || '', result.user.displayName || 'User');
      }
      
      router.push('/onboarding');
    } catch (error) {
      console.error(error);
      toast.error('Failed to sign up.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-slate-900 rounded-full">
              <HardHat className="h-8 w-8 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">Create an account</CardTitle>
          <CardDescription>Start managing your site evidence today</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            className="w-full" 
            variant="outline" 
            onClick={handleGoogleSignup} 
            disabled={loading}
          >
            {loading ? 'Signing up...' : 'Sign up with Google'}
          </Button>
          <div className="text-center text-sm text-slate-500 mt-4">
            Already have an account? <Link href="/login" className="text-slate-900 underline">Sign in</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
