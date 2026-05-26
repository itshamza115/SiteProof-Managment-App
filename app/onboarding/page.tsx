'use client';

import { toast } from 'sonner';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/use-auth-store';
import { useOrgStore } from '@/store/use-org-store';
import { createOrganization } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';

export default function OnboardingPage() {
  const { user } = useAuthStore();
  const { setActiveOrg, setOrganizations } = useOrgStore();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [companyType, setCompanyType] = useState('General Contractor');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !orgName.trim()) return;

    setLoading(true);
    try {
      const newOrg = await createOrganization(user.uid, orgName, companyType);
      setOrganizations([newOrg]);
      setActiveOrg(newOrg);
      router.push('/dashboard');
    } catch (error) {
      console.error(error);
      toast.error('Failed to create organization.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <form onSubmit={handleSubmit}>
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Set up your workspace</CardTitle>
            <CardDescription>Create your company to start managing projects.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="orgName">Company Name</Label>
              <Input 
                id="orgName" 
                placeholder="e.g. Acme Construction" 
                value={orgName} 
                onChange={(e) => setOrgName(e.target.value)} 
                required 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="companyType">Company Type</Label>
              <select 
                id="companyType" 
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={companyType}
                onChange={(e) => setCompanyType(e.target.value)}
              >
                <option value="General Contractor">General Contractor</option>
                <option value="Subcontractor">Subcontractor</option>
                <option value="Electrical">Electrical</option>
                <option value="Plumbing">Plumbing</option>
                <option value="HVAC">HVAC</option>
                <option value="Facilities Maintenance">Facilities Maintenance</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={loading || !orgName.trim()}>
              {loading ? 'Creating...' : 'Create Workspace'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
