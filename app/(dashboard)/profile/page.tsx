'use client';

import { toast } from 'sonner';
import { useState } from 'react';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

import { useIsMobile } from '@/hooks/use-mobile';
import { ArrowLeft, User, Bell, Shield, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';

export default function ProfilePage() {
  const { user, profile, setProfile } = useAuthStore();
  const isMobile = useIsMobile();
  const router = useRouter();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [emailNotifications, setEmailNotifications] = useState(profile?.emailNotifications ?? true);
  const [saving, setSaving] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      router.push('/login');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        fullName,
        emailNotifications,
      });
      setProfile({ ...profile, fullName, emailNotifications } as any);
      toast.success('Profile updated successfully.');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!user || !profile) return null;

  if (isMobile) {
    return (
      <div className="space-y-6 px-1 pb-24">
        <div className="flex flex-col gap-1">
          <button 
            onClick={() => router.back()}
            className="flex items-center text-blue-600 font-bold text-sm mb-2 active:opacity-50"
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </button>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Profile</h1>
          <p className="text-sm font-medium text-slate-500">Manage your account settings.</p>
        </div>

        <div className="space-y-4">
          {/* User Info Card */}
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col items-center text-center">
            <div className="h-20 w-20 rounded-full bg-blue-50 flex items-center justify-center mb-4 text-blue-600 font-black text-2xl border-4 border-white shadow-sm">
              {profile.fullName?.charAt(0) || user.email?.charAt(0).toUpperCase()}
            </div>
            <h2 className="text-xl font-black text-slate-900">{profile.fullName}</h2>
            <p className="text-sm font-medium text-slate-500">{user.email}</p>
            <Badge variant="outline" className="mt-3 rounded-full px-3 py-0.5 text-[10px] uppercase font-black tracking-widest bg-slate-50 border-slate-200">
              {profile.role || 'Member'}
            </Badge>
          </div>

          {/* Settings Sections */}
          <div className="space-y-2">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-4 mb-2">Personal Info</h3>
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-5 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-xs font-black text-slate-500 uppercase tracking-wider">Full Name</Label>
                  <Input 
                    id="fullName" 
                    value={fullName} 
                    onChange={(e) => setFullName(e.target.value)} 
                    placeholder="Enter your full name" 
                    className="h-11 rounded-xl bg-slate-50 border-transparent focus:bg-white text-base"
                  />
                </div>
                <Button 
                  onClick={handleSave} 
                  disabled={saving || !fullName.trim()}
                  className="w-full h-11 rounded-xl font-bold bg-blue-600 hover:bg-blue-700"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-4 mb-2">Preferences</h3>
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-5 flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="email-notifications" className="text-sm font-bold text-slate-900">Email Notifications</Label>
                  <p className="text-xs text-slate-500">Daily summaries and alerts</p>
                </div>
                <Switch 
                  id="email-notifications" 
                  checked={emailNotifications} 
                  onCheckedChange={(val) => {
                    setEmailNotifications(val);
                    // Auto-save preference for better UX
                    updateDoc(doc(db, 'users', user.uid), { emailNotifications: val });
                  }} 
                />
              </div>
            </div>
          </div>

          <div className="pt-4">
            <Button 
              variant="outline" 
              onClick={handleSignOut}
              className="w-full h-12 rounded-2xl border-red-100 text-red-600 hover:bg-red-50 hover:text-red-700 font-bold"
            >
              <LogOut className="mr-2 h-5 w-5" /> Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-slate-500">Manage your personal information.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
          <CardDescription>Update your name and view your account details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input id="email" value={profile.email} disabled className="bg-slate-50" />
            <p className="text-xs text-slate-500">Your email address cannot be changed.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <Input 
              id="fullName" 
              value={fullName} 
              onChange={(e) => setFullName(e.target.value)} 
              placeholder="Enter your full name" 
            />
          </div>
          <Button onClick={handleSave} disabled={saving || !fullName.trim()}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Manage your email notification preferences.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="email-notifications">Email Notifications</Label>
              <p className="text-sm text-slate-500">Receive daily summaries and important alerts.</p>
            </div>
            <Switch 
              id="email-notifications" 
              checked={emailNotifications} 
              onCheckedChange={setEmailNotifications} 
            />
          </div>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Preferences'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
