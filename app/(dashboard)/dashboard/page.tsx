'use client';

import { toast } from 'sonner';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy, limit, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FolderKanban, AlertTriangle, FileText, CheckCircle2, Trash2, Users, FileBarChart, ChevronRight, Clock } from 'lucide-react';
import Link from 'next/link';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatDistanceToNow } from 'date-fns';

export default function DashboardPage() {
  const { activeOrg } = useOrgStore();
  const isMobile = useIsMobile();
  const [stats, setStats] = useState({
    activeProjects: 0,
    openIssues: 0,
    recentLogs: 0,
    logsToday: 0,
    complianceRate: 100,
  });
  const [budgetStats, setBudgetStats] = useState({
    totalBudget: 0,
    totalSpent: 0,
  });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [issueChartData, setIssueChartData] = useState<any[]>([]);
  const [logsChartData, setLogsChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityToDelete, setActivityToDelete] = useState<string | null>(null);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

  const confirmDeleteActivity = async () => {
    if (!activityToDelete) return;
    try {
      await deleteDoc(doc(db, 'timeline_events', activityToDelete));
      setRecentActivity(recentActivity.filter(a => a.id !== activityToDelete));
      setActivityToDelete(null);
    } catch (error) {
      console.error("Error deleting activity:", error);
      toast.error("Failed to delete activity.");
    }
  };

  const handleDeleteActivity = (e: React.MouseEvent, activityId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setActivityToDelete(activityId);
  };

  useEffect(() => {
    if (!activeOrg) return;

    const fetchStats = async () => {
      try {
        // Fetch active projects count
        const projectsQ = query(collection(db, 'projects'), where('organizationId', '==', activeOrg.id), where('status', '==', 'active'));
        const projectsSnap = await getDocs(projectsQ);
        
        // Fetch open issues count
        const issuesQ = query(collection(db, 'issues'), where('organizationId', '==', activeOrg.id), where('status', 'in', ['open', 'in_progress']));
        const issuesSnap = await getDocs(issuesQ);
        
        // Fetch recent logs
        const logsQ = query(collection(db, 'daily_logs'), where('organizationId', '==', activeOrg.id), orderBy('createdAt', 'desc'), limit(10));
        const logsSnap = await getDocs(logsQ);

        // Calculate logs today
        const todayStr = new Date().toISOString().split('T')[0];
        const logsTodayQ = query(
          collection(db, 'daily_logs'), 
          where('organizationId', '==', activeOrg.id), 
          where('logDate', '==', todayStr)
        );
        const logsTodaySnap = await getDocs(logsTodayQ);

        // Fetch compliance checklists
        const checklistsQ = query(collection(db, 'compliance_checklists'), where('organizationId', '==', activeOrg.id));
        const checklistsSnap = await getDocs(checklistsQ);
        
        let passed = 0;
        let total = checklistsSnap.size;
        checklistsSnap.forEach(doc => {
          if (doc.data().status === 'passed') passed++;
        });
        const complianceRate = total > 0 ? Math.round((passed / total) * 100) : 100;

        // Fetch budgets
        const budgetsQ = query(collection(db, 'project_budgets'), where('organizationId', '==', activeOrg.id));
        const budgetsSnap = await getDocs(budgetsQ);
        let totalBudget = 0;
        budgetsSnap.forEach(doc => {
          totalBudget += doc.data().totalBudget || 0;
        });

        // Fetch budget items
        const budgetItemsQ = query(collection(db, 'budget_items'), where('organizationId', '==', activeOrg.id));
        const budgetItemsSnap = await getDocs(budgetItemsQ);
        let totalSpent = 0;
        budgetItemsSnap.forEach(doc => {
          totalSpent += doc.data().actualAmount || 0;
        });

        setBudgetStats({
          totalBudget,
          totalSpent,
        });

        // Fetch recent activity
        const activityQ = query(collection(db, 'timeline_events'), where('organizationId', '==', activeOrg.id), orderBy('eventTime', 'desc'), limit(5));
        const activitySnap = await getDocs(activityQ);
        setRecentActivity(activitySnap.docs.map(d => ({ id: d.id, ...d.data() })));

        // Process issue severity for chart
        const severityCounts: Record<string, number> = { low: 0, medium: 0, high: 0, critical: 0 };
        issuesSnap.forEach(doc => {
          const sev = doc.data().severity || 'low';
          if (severityCounts[sev] !== undefined) {
            severityCounts[sev]++;
          }
        });
        setIssueChartData([
          { name: 'Low', value: severityCounts.low },
          { name: 'Medium', value: severityCounts.medium },
          { name: 'High', value: severityCounts.high },
          { name: 'Critical', value: severityCounts.critical },
        ].filter(item => item.value > 0));

        // Process logs for last 7 days chart
        const logsByDay: Record<string, number> = {};
        const today = new Date();
        for (let i = 6; i >= 0; i--) {
          const d = new Date(today);
          d.setDate(d.getDate() - i);
          logsByDay[d.toLocaleDateString('en-US', { weekday: 'short' })] = 0;
        }
        logsSnap.forEach(doc => {
          const date = new Date(doc.data().createdAt);
          const day = date.toLocaleDateString('en-US', { weekday: 'short' });
          if (logsByDay[day] !== undefined) {
            logsByDay[day]++;
          }
        });
        setLogsChartData(Object.keys(logsByDay).map(key => ({ name: key, logs: logsByDay[key] })));

        setStats({
          activeProjects: projectsSnap.size,
          openIssues: issuesSnap.size,
          recentLogs: logsSnap.size,
          logsToday: logsTodaySnap.size,
          complianceRate,
        });
      } catch (error) {
        console.error("Error fetching stats:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [activeOrg]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-32 bg-slate-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div className="space-y-8 px-1">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-sm font-medium text-slate-500">Welcome back to site.</p>
        </div>

        {/* Mobile Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between min-h-[120px]">
            <div className="h-9 w-9 rounded-2xl bg-blue-50 flex items-center justify-center">
              <FolderKanban className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <div className="text-2xl font-black text-slate-900">{stats.activeProjects}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Active Projects</div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between min-h-[120px]">
            <div className="h-9 w-9 rounded-2xl bg-orange-50 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <div className="text-2xl font-black text-slate-900">{stats.openIssues}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Open Issues</div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between min-h-[120px]">
            <div className="h-9 w-9 rounded-2xl bg-emerald-50 flex items-center justify-center">
              <FileText className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <div className="text-2xl font-black text-slate-900">{stats.logsToday}</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Logs Today</div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between min-h-[120px]">
            <div className="h-9 w-9 rounded-2xl bg-purple-50 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <div className="text-2xl font-black text-slate-900">{stats.complianceRate}%</div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Compliance</div>
            </div>
          </div>
        </div>

        {/* Quick Links */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-[0.2em] px-1">Quick Links</h2>
          <div className="grid grid-cols-3 gap-3">
            <Link href="/projects" className="flex flex-col items-center gap-2">
              <div className="h-14 w-14 rounded-2xl bg-white shadow-sm border border-slate-100 flex items-center justify-center active:scale-95 transition-transform">
                <FolderKanban className="h-6 w-6 text-slate-700" />
              </div>
              <span className="text-[10px] font-bold text-slate-600 uppercase">Projects</span>
            </Link>
            <Link href="/team" className="flex flex-col items-center gap-2">
              <div className="h-14 w-14 rounded-2xl bg-white shadow-sm border border-slate-100 flex items-center justify-center active:scale-95 transition-transform">
                <Users className="h-6 w-6 text-slate-700" />
              </div>
              <span className="text-[10px] font-bold text-slate-600 uppercase">Team</span>
            </Link>
            <Link href="/reports" className="flex flex-col items-center gap-2">
              <div className="h-14 w-14 rounded-2xl bg-white shadow-sm border border-slate-100 flex items-center justify-center active:scale-95 transition-transform">
                <FileBarChart className="h-6 w-6 text-slate-700" />
              </div>
              <span className="text-[10px] font-bold text-slate-600 uppercase">Reports</span>
            </Link>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-[0.2em]">Recent Activity</h2>
            <Link href="/activity" className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">View All</Link>
          </div>
          <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
            {recentActivity.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs font-medium">
                No recent activity to show.
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="p-4 flex items-center gap-4 active:bg-slate-50 transition-colors">
                    <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0">
                      <Clock className="h-5 w-5 text-slate-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{activity.title}</p>
                      <p className="text-[10px] font-medium text-slate-500 truncate">{activity.summary}</p>
                    </div>
                    <div className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
                      {formatDistanceToNow(new Date(activity.eventTime), { addSuffix: true }).replace('about ', '')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-slate-500">Overview of your site activity and compliance.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeProjects}</div>
            <p className="text-xs text-slate-500">Currently in progress</p>
          </CardContent>
        </Card>
        {activeOrg.role !== 'client' && (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Open Issues</CardTitle>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.openIssues}</div>
                <p className="text-xs text-slate-500">Requires attention</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Recent Logs</CardTitle>
                <FileText className="h-4 w-4 text-slate-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.recentLogs}</div>
                <p className="text-xs text-slate-500">Submitted recently</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Compliance</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.complianceRate}%</div>
                <p className="text-xs text-slate-500">Checklists passed</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {activeOrg.role !== 'client' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Budget Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex justify-between items-end mb-2">
              <div className="text-2xl font-bold">£{(budgetStats.totalSpent / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-sm font-normal text-slate-500">of £{(budgetStats.totalBudget / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} spent</span></div>
              <div className="text-sm font-medium text-slate-500">{budgetStats.totalBudget > 0 ? Math.round((budgetStats.totalSpent / budgetStats.totalBudget) * 100) : 0}%</div>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2.5">
              <div 
                className={`h-2.5 rounded-full ${budgetStats.totalBudget > 0 && (budgetStats.totalSpent / budgetStats.totalBudget) >= 0.9 ? 'bg-red-600' : budgetStats.totalBudget > 0 && (budgetStats.totalSpent / budgetStats.totalBudget) >= 0.75 ? 'bg-yellow-400' : 'bg-blue-600'}`} 
                style={{ width: `${Math.min(budgetStats.totalBudget > 0 ? (budgetStats.totalSpent / budgetStats.totalBudget) * 100 : 0, 100)}%` }}
              ></div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeOrg.role !== 'client' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
          <Card className="col-span-4">
            <CardHeader>
              <CardTitle>Daily Logs (Last 7 Days)</CardTitle>
              <CardDescription>Number of logs submitted across all projects.</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={logsChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} />
                  <Bar dataKey="logs" fill="#0f172a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card className="col-span-3">
            <CardHeader>
              <CardTitle>Open Issues by Severity</CardTitle>
              <CardDescription>Breakdown of currently open issues.</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px] flex items-center justify-center">
              {issueChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={issueChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {issueChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-sm text-slate-500">No open issues found.</div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className={activeOrg.role === 'client' ? "col-span-7" : "col-span-4"}>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest updates across all your projects.</CardDescription>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-8">
                No recent activity found. Start by creating a project and adding a daily log.
              </div>
            ) : (
              <div className="space-y-4">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-start gap-4 border-b pb-4 last:border-0 last:pb-0 group">
                    <div className="mt-1 bg-slate-100 p-2 rounded-full">
                      <FileText className="h-4 w-4 text-slate-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <p className="text-sm font-medium">{activity.title}</p>
                        {activeOrg.role !== 'client' && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-700 hover:bg-red-50"
                            onClick={(e) => handleDeleteActivity(e, activity.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                      <p className="text-sm text-slate-500">{activity.summary}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {new Date(activity.eventTime).toLocaleDateString()} at {new Date(activity.eventTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        {activeOrg.role !== 'client' && (
          <Card className="col-span-3">
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common tasks you might need to do.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link href="/projects" className="flex items-center p-3 rounded-lg border hover:bg-slate-50 transition-colors">
                <FolderKanban className="h-5 w-5 mr-3 text-slate-500" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Create Project</p>
                  <p className="text-xs text-slate-500">Set up a new site</p>
                </div>
              </Link>
              <Link href="/projects" className="flex items-center p-3 rounded-lg border hover:bg-slate-50 transition-colors">
                <AlertTriangle className="h-5 w-5 mr-3 text-slate-500" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Log Issue</p>
                  <p className="text-xs text-slate-500">Select a project to report</p>
                </div>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmModal
        isOpen={!!activityToDelete}
        title="Delete Activity"
        description="Are you sure you want to delete this activity? This action cannot be undone."
        onConfirm={confirmDeleteActivity}
        onCancel={() => setActivityToDelete(null)}
        confirmText="Delete"
      />
    </div>
  );
}
