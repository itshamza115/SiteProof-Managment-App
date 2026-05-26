'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

interface Checklist {
  id: string;
  projectId: string;
  title: string;
  status: 'passed' | 'failed' | 'pending';
  createdAt: string;
}

interface Project {
  id: string;
  name: string;
}

export default function CompliancePage() {
  const { activeOrg } = useOrgStore();
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [projects, setProjects] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'passed' | 'failed' | 'pending'>('all');

  useEffect(() => {
    const fetchData = async () => {
      if (!activeOrg) return;
      setLoading(true);
      try {
        // Fetch projects to map IDs to names
        const projectsQ = query(collection(db, 'projects'), where('organizationId', '==', activeOrg.id));
        const projectsSnap = await getDocs(projectsQ);
        const projectsMap: Record<string, string> = {};
        projectsSnap.forEach(doc => {
          projectsMap[doc.id] = doc.data().name;
        });
        setProjects(projectsMap);

        // Fetch checklists
        const checklistsQ = query(
          collection(db, 'compliance_checklists'),
          where('organizationId', '==', activeOrg.id)
        );
        const checklistsSnap = await getDocs(checklistsQ);
        const checklistsData = checklistsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Checklist[];
        
        // Sort by createdAt descending (client-side since we don't have a composite index)
        checklistsData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        
        setChecklists(checklistsData);
      } catch (error) {
        console.error("Error fetching compliance data:", error);
        toast.error("Failed to load compliance records.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeOrg]);

  const filteredChecklists = checklists.filter(c => filter === 'all' || c.status === filter);

  const total = checklists.length;
  const passedCount = checklists.filter(c => c.status === 'passed').length;
  const failedCount = checklists.filter(c => c.status === 'failed').length;
  const pendingCount = checklists.filter(c => c.status === 'pending').length;
  const complianceScore = total > 0 ? Math.round((passedCount / (total - pendingCount || 1)) * 100) : 0;

  if (!activeOrg) return null;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Compliance Overview</h1>
        <p className="text-slate-500">Global view of safety checklists and site compliance.</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Checklists</CardTitle>
                <ClipboardList className="h-4 w-4 text-slate-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{total}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Passed</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{passedCount}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Failed</CardTitle>
                <XCircle className="h-4 w-4 text-red-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">{failedCount}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Compliance Score</CardTitle>
                <AlertTriangle className={`h-4 w-4 ${complianceScore >= 90 ? 'text-green-500' : complianceScore >= 70 ? 'text-yellow-500' : 'text-red-500'}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{total > 0 && pendingCount !== total ? `${complianceScore}%` : 'N/A'}</div>
                <p className="text-xs text-slate-500">Excludes pending</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle>Safety Records</CardTitle>
                  <CardDescription>All compliance checklists across your organization.</CardDescription>
                </div>
                <div className="flex gap-2">
                  {(['all', 'passed', 'failed', 'pending'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      className={`px-3 py-1 text-sm rounded-full capitalize transition-colors ${
                        filter === f 
                          ? 'bg-slate-900 text-white' 
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredChecklists.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <ClipboardList className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                  <p>No checklists found for the selected filter.</p>
                </div>
              ) : (
                <div className="divide-y">
                  {filteredChecklists.map((checklist) => (
                    <Link 
                      key={checklist.id} 
                      href={`/projects/${checklist.projectId}/compliance/${checklist.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between py-4 hover:bg-slate-50 px-2 -mx-2 rounded-md transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="font-medium">{checklist.title}</div>
                        <div className="text-sm text-slate-500">
                          Project: <span className="text-slate-700">{projects[checklist.projectId] || 'Unknown Project'}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 mt-2 sm:mt-0">
                        <div className="text-sm text-slate-500">
                          {new Date(checklist.createdAt).toLocaleDateString()}
                        </div>
                        <Badge variant={
                          checklist.status === 'passed' ? 'default' : 
                          checklist.status === 'failed' ? 'destructive' : 'secondary'
                        } className={
                          checklist.status === 'passed' ? 'bg-green-500 hover:bg-green-600' : 
                          checklist.status === 'pending' ? 'bg-yellow-500 hover:bg-yellow-600 text-white' : ''
                        }>
                          {checklist.status}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
