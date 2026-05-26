'use client';

import { toast } from 'sonner';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FileText, Download, Sparkles, Loader2, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import ReactMarkdown from 'react-markdown';
import { 
  exportWeeklyProjectReport, 
  exportProjectSummaryReport, 
  exportOrganisationReport 
} from '@/lib/pdf-generator';

export default function ReportsPage() {
  const { activeOrg } = useOrgStore();
  const [exporting, setExporting] = useState<string | null>(null);
  
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [generatingReport, setGeneratingReport] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);

  useEffect(() => {
    const fetchProjects = async () => {
      if (!activeOrg) return;
      try {
        const q = query(collection(db, 'projects'), where('organizationId', '==', activeOrg.id));
        const snap = await getDocs(q);
        const projs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setProjects(projs);
        if (projs.length > 0) setSelectedProjectId(projs[0].id);
      } catch (error) {
        console.error("Error fetching projects:", error);
      }
    };
    fetchProjects();
  }, [activeOrg]);

  const handleExportOrgReport = async () => {
    if (!activeOrg) return;
    setExporting('org_pdf');
    try {
      await exportOrganisationReport(activeOrg.id, activeOrg.name);
      toast.success('Organisation report generated successfully!');
    } catch (error) {
      console.error('Error generating organisation report:', error);
      toast.error('Failed to generate organisation report.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportWeeklyReport = async () => {
    if (!activeOrg || !selectedProjectId) return;
    setExporting('weekly_pdf');
    try {
      const selectedProject = projects.find(p => p.id === selectedProjectId);
      await exportWeeklyProjectReport(selectedProjectId, activeOrg.id, activeOrg.name, selectedProject?.name || 'Project');
      toast.success('Weekly project report generated successfully!');
    } catch (error) {
      console.error('Error generating weekly project report:', error);
      toast.error('Failed to generate weekly project report.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportProjectSummary = async () => {
    if (!activeOrg || !selectedProjectId) return;
    setExporting('summary_pdf');
    try {
      const selectedProject = projects.find(p => p.id === selectedProjectId);
      await exportProjectSummaryReport(selectedProjectId, activeOrg.id, activeOrg.name, selectedProject?.name || 'Project');
      toast.success('Project summary report generated successfully!');
    } catch (error) {
      console.error('Error generating project summary report:', error);
      toast.error('Failed to generate project summary report.');
    } finally {
      setExporting(null);
    }
  };

  const handleGenerateWeeklyReport = async () => {
    if (!activeOrg || !selectedProjectId) return;
    setGeneratingReport(true);
    setAiReport(null);

    try {
      const selectedProject = projects.find(p => p.id === selectedProjectId);
      if (!selectedProject) throw new Error("Project not found");

      // Get dates for the past 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const sevenDaysAgoStr = sevenDaysAgo.toISOString();

      // Fetch Logs
      const logsQ = query(
        collection(db, 'daily_logs'), 
        where('organizationId', '==', activeOrg.id),
        where('projectId', '==', selectedProjectId)
      );
      const logsSnap = await getDocs(logsQ);
      const logs = logsSnap.docs.map(d => d.data()).filter(l => l.createdAt >= sevenDaysAgoStr);

      // Fetch Issues
      const issuesQ = query(
        collection(db, 'issues'), 
        where('organizationId', '==', activeOrg.id),
        where('projectId', '==', selectedProjectId)
      );
      const issuesSnap = await getDocs(issuesQ);
      const issues = issuesSnap.docs.map(d => d.data()).filter(i => i.createdAt >= sevenDaysAgoStr);

      // Fetch Deliveries
      const deliveriesQ = query(
        collection(db, 'deliveries'), 
        where('organizationId', '==', activeOrg.id),
        where('projectId', '==', selectedProjectId)
      );
      const deliveriesSnap = await getDocs(deliveriesQ);
      const deliveries = deliveriesSnap.docs.map(d => d.data()).filter(d => d.createdAt >= sevenDaysAgoStr);

      // Fetch Milestones
      const milestonesQ = query(
        collection(db, 'project_milestones'), 
        where('organizationId', '==', activeOrg.id),
        where('projectId', '==', selectedProjectId)
      );
      const milestonesSnap = await getDocs(milestonesQ);
      const milestones = milestonesSnap.docs.map(d => d.data()); // We might want all milestones or just recent ones

      const response = await fetch('/api/ai/weekly-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName: selectedProject.name,
          logs,
          issues,
          deliveries,
          milestones
        }),
      });

      if (!response.ok) throw new Error('Failed to generate report');

      const data = await response.json();
      setAiReport(data.report);
      toast.success('Weekly report generated successfully!');
    } catch (error) {
      console.error('Error generating weekly report:', error);
      toast.error('AI feature unavailable, please try again');
    } finally {
      setGeneratingReport(false);
    }
  };

  const copyToClipboard = () => {
    if (aiReport) {
      navigator.clipboard.writeText(aiReport);
      toast.success('Report copied to clipboard');
    }
  };

  const downloadReport = () => {
    if (aiReport) {
      const blob = new Blob([aiReport], { type: 'text/markdown;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `weekly_report_${new Date().toISOString().split('T')[0]}.md`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const downloadCSV = (filename: string, csvData: string) => {
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportProjects = async () => {
    if (!activeOrg) return;
    setExporting('projects');
    try {
      const q = query(collection(db, 'projects'), where('organizationId', '==', activeOrg.id));
      const snap = await getDocs(q);
      
      let csv = 'ID,Name,Status,Client,Address,Start Date,Created At\n';
      snap.forEach(doc => {
        const d = doc.data();
        csv += `"${doc.id}","${d.name || ''}","${d.status || ''}","${d.clientName || ''}","${d.address || ''}","${d.startDate || ''}","${d.createdAt || ''}"\n`;
      });
      
      downloadCSV(`projects_${new Date().toISOString().split('T')[0]}.csv`, csv);
    } catch (error) {
      console.error("Error exporting projects:", error);
      toast.error("Failed to export projects.");
    } finally {
      setExporting(null);
    }
  };

  const exportIssues = async () => {
    if (!activeOrg) return;
    setExporting('issues');
    try {
      const q = query(collection(db, 'issues'), where('organizationId', '==', activeOrg.id));
      const snap = await getDocs(q);
      
      let csv = 'ID,Project ID,Title,Severity,Status,Type,Created At\n';
      snap.forEach(doc => {
        const d = doc.data();
        csv += `"${doc.id}","${d.projectId || ''}","${d.title || ''}","${d.severity || ''}","${d.status || ''}","${d.type || ''}","${d.createdAt || ''}"\n`;
      });
      
      downloadCSV(`issues_${new Date().toISOString().split('T')[0]}.csv`, csv);
    } catch (error) {
      console.error("Error exporting issues:", error);
      toast.error("Failed to export issues.");
    } finally {
      setExporting(null);
    }
  };

  const exportDailyLogs = async () => {
    if (!activeOrg) return;
    setExporting('logs');
    try {
      const q = query(collection(db, 'daily_logs'), where('organizationId', '==', activeOrg.id));
      const snap = await getDocs(q);
      
      let csv = 'ID,Project ID,Date,Weather,Workforce,Work Completed,Issues,Created At\n';
      snap.forEach(doc => {
        const d = doc.data();
        csv += `"${doc.id}","${d.projectId || ''}","${d.logDate || ''}","${d.weather || ''}","${d.workforceCount || ''}","${(d.workCompleted || '').replace(/"/g, '""')}","${(d.issuesEncountered || '').replace(/"/g, '""')}","${d.createdAt || ''}"\n`;
      });
      
      downloadCSV(`daily_logs_${new Date().toISOString().split('T')[0]}.csv`, csv);
    } catch (error) {
      console.error("Error exporting logs:", error);
      toast.error("Failed to export daily logs.");
    } finally {
      setExporting(null);
    }
  };

  const exportBudget = async () => {
    if (!activeOrg) return;
    setExporting('budget');
    try {
      // We need project names, so fetch projects first
      const projectsQ = query(collection(db, 'projects'), where('organizationId', '==', activeOrg.id));
      const projectsSnap = await getDocs(projectsQ);
      const projectMap: Record<string, string> = {};
      projectsSnap.forEach(doc => {
        projectMap[doc.id] = doc.data().name || 'Unknown Project';
      });

      const q = query(collection(db, 'budget_items'), where('organizationId', '==', activeOrg.id));
      const snap = await getDocs(q);
      
      let csv = 'Project Name,Category,Description,Supplier,Budgeted (£),Actual (£),Variance (£),Status\n';
      snap.forEach(doc => {
        const d = doc.data();
        const projectName = projectMap[d.projectId] || 'Unknown Project';
        const budgeted = (d.budgetedAmount || 0) / 100;
        const actual = (d.actualAmount || 0) / 100;
        const variance = budgeted - actual;
        
        csv += `"${projectName}","${d.category || ''}","${(d.description || '').replace(/"/g, '""')}","${(d.supplier || '').replace(/"/g, '""')}","${budgeted.toFixed(2)}","${actual.toFixed(2)}","${variance.toFixed(2)}","${d.status || ''}"\n`;
      });
      
      downloadCSV(`budget_report_${new Date().toISOString().split('T')[0]}.csv`, csv);
    } catch (error) {
      console.error("Error exporting budget:", error);
      toast.error("Failed to export budget.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-slate-500">Generate and export project evidence packs.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        
        {/* Organisation Report */}
        <Card>
          <CardHeader>
            <CardTitle>Organisation Report</CardTitle>
            <CardDescription>Download a PDF overview of all active projects and issues.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full" 
              onClick={handleExportOrgReport} 
              disabled={exporting !== null}
            >
              {exporting === 'org_pdf' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
              {exporting === 'org_pdf' ? 'Generating...' : 'Download PDF Report'}
            </Button>
          </CardContent>
        </Card>

        {/* Project Reports */}
        <Card className="md:col-span-2 lg:col-span-2">
          <CardHeader>
            <CardTitle>Project Reports</CardTitle>
            <CardDescription>Generate detailed PDF reports for a specific project.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="projectSelect" className="text-sm font-medium">Select Project</label>
              <select 
                id="projectSelect"
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                disabled={projects.length === 0 || exporting !== null}
              >
                {projects.length === 0 ? (
                  <option value="">No projects found</option>
                ) : (
                  projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))
                )}
              </select>
            </div>
            <div className="flex gap-4">
              <Button 
                className="flex-1" 
                onClick={handleExportWeeklyReport} 
                disabled={!selectedProjectId || exporting !== null}
              >
                {exporting === 'weekly_pdf' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
                {exporting === 'weekly_pdf' ? 'Generating...' : 'Weekly Report (PDF)'}
              </Button>
              <Button 
                className="flex-1" 
                onClick={handleExportProjectSummary} 
                disabled={!selectedProjectId || exporting !== null}
              >
                {exporting === 'summary_pdf' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
                {exporting === 'summary_pdf' ? 'Generating...' : 'Project Summary (PDF)'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* CSV Exports */}
        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader>
            <CardTitle>Raw Data Exports (CSV)</CardTitle>
            <CardDescription>Download raw data across all projects for spreadsheet analysis.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Button variant="outline" onClick={exportProjects} disabled={exporting !== null}>
                <Download className="mr-2 h-4 w-4" />
                {exporting === 'projects' ? 'Exporting...' : 'Projects CSV'}
              </Button>
              <Button variant="outline" onClick={exportIssues} disabled={exporting !== null}>
                <Download className="mr-2 h-4 w-4" />
                {exporting === 'issues' ? 'Exporting...' : 'Issues CSV'}
              </Button>
              <Button variant="outline" onClick={exportDailyLogs} disabled={exporting !== null}>
                <Download className="mr-2 h-4 w-4" />
                {exporting === 'logs' ? 'Exporting...' : 'Daily Logs CSV'}
              </Button>
              <Button variant="outline" onClick={exportBudget} disabled={exporting !== null}>
                <Download className="mr-2 h-4 w-4" />
                {exporting === 'budget' ? 'Exporting...' : 'Budget CSV'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* AI Weekly Progress Report */}
        <Card className="md:col-span-2 lg:col-span-3 border-blue-200">
          <CardHeader className="bg-blue-50/50 rounded-t-xl border-b border-blue-100">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-blue-900">AI Weekly Progress Report</CardTitle>
            </div>
            <CardDescription className="text-blue-700">
              Generate a comprehensive weekly executive summary for a specific project based on the last 7 days of activity.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-end gap-4">
              <div className="space-y-2 flex-1 max-w-sm">
                <label htmlFor="projectSelect" className="text-sm font-medium">Select Project</label>
                <select 
                  id="projectSelect"
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  disabled={projects.length === 0 || generatingReport}
                >
                  {projects.length === 0 ? (
                    <option value="">No projects found</option>
                  ) : (
                    projects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))
                  )}
                </select>
              </div>
              <Button 
                onClick={handleGenerateWeeklyReport} 
                disabled={!selectedProjectId || generatingReport}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {generatingReport ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing Data...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate Report
                  </>
                )}
              </Button>
            </div>

            {aiReport && (
              <div className="mt-6 space-y-4">
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={copyToClipboard}>
                    <Copy className="h-4 w-4 mr-2" />
                    Copy
                  </Button>
                  <Button variant="outline" size="sm" onClick={downloadReport}>
                    <Download className="h-4 w-4 mr-2" />
                    Download MD
                  </Button>
                </div>
                <div className="rounded-md border border-slate-200 bg-white p-6 prose prose-sm max-w-none">
                  <ReactMarkdown>{aiReport}</ReactMarkdown>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
