'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Clock, Plus, Trash2, Download } from 'lucide-react';
import { toast } from 'sonner';

export default function TimesheetsPage() {
  const { activeOrg } = useOrgStore();
  const { user, profile } = useAuthStore();
  
  const [timesheets, setTimesheets] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isAdding, setIsAdding] = useState(false);
  const [newEntry, setNewEntry] = useState({
    projectId: '',
    date: new Date().toISOString().split('T')[0],
    hours: '',
    description: ''
  });

  useEffect(() => {
    if (!activeOrg || !user) return;

    const fetchData = async () => {
      try {
        // Fetch projects for dropdown
        const pQ = query(collection(db, 'projects'), where('organizationId', '==', activeOrg.id));
        const pSnap = await getDocs(pQ);
        const pData = pSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setProjects(pData);

        // Fetch timesheets
        let tQ;
        if (activeOrg.role === 'admin' || activeOrg.role === 'pm') {
          tQ = query(collection(db, 'timesheets'), where('organizationId', '==', activeOrg.id), orderBy('date', 'desc'));
        } else {
          tQ = query(collection(db, 'timesheets'), where('organizationId', '==', activeOrg.id), where('userId', '==', user.uid), orderBy('date', 'desc'));
        }
        
        const tSnap = await getDocs(tQ);
        setTimesheets(tSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (error) {
        console.error("Error fetching timesheets:", error);
        toast.error("Failed to load timesheets");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeOrg, user]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !user || !profile) return;
    
    if (!newEntry.projectId || !newEntry.date || !newEntry.hours) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      const docData = {
        organizationId: activeOrg.id,
        projectId: newEntry.projectId,
        userId: user.uid,
        userName: profile.fullName || user.email,
        date: newEntry.date,
        hours: parseFloat(newEntry.hours),
        description: newEntry.description,
        createdAt: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, 'timesheets'), docData);
      setTimesheets([{ id: docRef.id, ...docData }, ...timesheets]);
      setIsAdding(false);
      setNewEntry({
        projectId: '',
        date: new Date().toISOString().split('T')[0],
        hours: '',
        description: ''
      });
      toast.success("Timesheet entry added");
    } catch (error) {
      console.error("Error adding timesheet:", error);
      toast.error("Failed to add entry");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this entry?")) return;
    try {
      await deleteDoc(doc(db, 'timesheets', id));
      setTimesheets(timesheets.filter(t => t.id !== id));
      toast.success("Entry deleted");
    } catch (error) {
      console.error("Error deleting timesheet:", error);
      toast.error("Failed to delete entry");
    }
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Worker', 'Project', 'Hours', 'Description'];
    const rows = timesheets.map(t => {
      const proj = projects.find(p => p.id === t.projectId);
      return [
        t.date,
        t.userName,
        proj ? proj.name : 'Unknown Project',
        t.hours,
        `"${(t.description || '').replace(/"/g, '""')}"`
      ];
    });
    
    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n" 
      + rows.map(e => e.join(",")).join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `timesheets_${activeOrg?.name}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading timesheets...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Timesheets</h1>
          <p className="text-slate-500">Track your hours and export for payroll.</p>
        </div>
        <div className="flex gap-2">
          {(activeOrg?.role === 'admin' || activeOrg?.role === 'pm') && (
            <Button variant="outline" onClick={exportToCSV}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
          )}
          <Button onClick={() => setIsAdding(!isAdding)}>
            {isAdding ? 'Cancel' : <><Plus className="mr-2 h-4 w-4" /> Log Hours</>}
          </Button>
        </div>
      </div>

      {isAdding && (
        <Card>
          <CardHeader>
            <CardTitle>Log Hours</CardTitle>
            <CardDescription>Enter the hours worked for a specific project.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddEntry} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Project *</Label>
                  <Select value={newEntry.projectId} onValueChange={(val) => setNewEntry({...newEntry, projectId: val})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Date *</Label>
                  <Input 
                    type="date" 
                    value={newEntry.date} 
                    onChange={(e) => setNewEntry({...newEntry, date: e.target.value})} 
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Hours Worked *</Label>
                  <Input 
                    type="number" 
                    step="0.5" 
                    min="0.5" 
                    max="24"
                    value={newEntry.hours} 
                    onChange={(e) => setNewEntry({...newEntry, hours: e.target.value})} 
                    placeholder="e.g. 8"
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description (Optional)</Label>
                  <Input 
                    type="text" 
                    value={newEntry.description} 
                    onChange={(e) => setNewEntry({...newEntry, description: e.target.value})} 
                    placeholder="What did you work on?"
                  />
                </div>
              </div>
              <Button type="submit">Save Entry</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recent Entries</CardTitle>
        </CardHeader>
        <CardContent>
          {timesheets.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Clock className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <p>No timesheet entries found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase bg-slate-50">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Worker</th>
                    <th className="px-4 py-3">Project</th>
                    <th className="px-4 py-3">Hours</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {timesheets.map((t) => {
                    const proj = projects.find(p => p.id === t.projectId);
                    const canDelete = activeOrg?.role === 'admin' || t.userId === user?.uid;
                    
                    return (
                      <tr key={t.id} className="border-b last:border-0 hover:bg-slate-50">
                        <td className="px-4 py-3 whitespace-nowrap">{t.date}</td>
                        <td className="px-4 py-3 font-medium">{t.userName}</td>
                        <td className="px-4 py-3">{proj ? proj.name : 'Unknown'}</td>
                        <td className="px-4 py-3 font-semibold">{t.hours}</td>
                        <td className="px-4 py-3 text-slate-500 truncate max-w-[200px]">{t.description || '-'}</td>
                        <td className="px-4 py-3 text-right">
                          {canDelete && (
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(t.id)} className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
