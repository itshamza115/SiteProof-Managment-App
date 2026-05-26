'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { collection, doc, getDoc, getDocs, updateDoc, writeBatch, addDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, CheckCircle2, XCircle, AlertTriangle, Info } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

interface ChecklistItem {
  id: string;
  question: string;
  required: boolean;
  category: string;
  response: 'yes' | 'no' | 'na' | null;
  notes: string;
}

interface Checklist {
  id: string;
  projectId: string;
  title: string;
  status: 'passed' | 'failed' | 'pending';
  createdAt: string;
}

export default function FillChecklistPage() {
  const params = useParams();
  const projectId = params.id as string;
  const checklistId = params.checklistId as string;
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [projectName, setProjectName] = useState('');
  const [items, setItems] = useState<ChecklistItem[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      if (!activeOrg || !projectId || !checklistId) return;
      setLoading(true);
      try {
        // Fetch project name
        const projectDoc = await getDoc(doc(db, 'projects', projectId));
        if (projectDoc.exists()) {
          setProjectName(projectDoc.data().name);
        }

        // Fetch checklist
        const checklistDoc = await getDoc(doc(db, 'compliance_checklists', checklistId));
        if (checklistDoc.exists()) {
          setChecklist({ id: checklistDoc.id, ...checklistDoc.data() } as Checklist);
        } else {
          toast.error("Checklist not found.");
          router.push(`/projects/${projectId}`);
          return;
        }

        // Fetch items
        const itemsSnap = await getDocs(collection(db, `compliance_checklists/${checklistId}/items`));
        const itemsData = itemsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as ChecklistItem[];
        
        setItems(itemsData);
      } catch (error) {
        console.error("Error fetching checklist:", error);
        toast.error("Failed to load checklist details.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeOrg, projectId, checklistId, router]);

  const handleResponseChange = (itemId: string, response: 'yes' | 'no' | 'na') => {
    setItems(items.map(item => item.id === itemId ? { ...item, response } : item));
  };

  const handleNotesChange = (itemId: string, notes: string) => {
    setItems(items.map(item => item.id === itemId ? { ...item, notes } : item));
  };

  const handleSubmit = async () => {
    if (!activeOrg || !user || !checklist) return;

    // Validate required items
    const unansweredRequired = items.filter(item => item.required && item.response === null);
    if (unansweredRequired.length > 0) {
      toast.error(`Please answer all required questions (${unansweredRequired.length} remaining).`);
      return;
    }

    setSubmitting(true);

    try {
      // Determine status
      const hasFailedRequired = items.some(item => item.required && item.response === 'no');
      const newStatus = hasFailedRequired ? 'failed' : 'passed';

      // 1. Update checklist status
      await updateDoc(doc(db, 'compliance_checklists', checklistId), {
        status: newStatus,
        updatedAt: new Date().toISOString(),
        updatedBy: user.uid
      });

      // 2. Batch update all items
      const batch = writeBatch(db);
      items.forEach(item => {
        const itemRef = doc(db, `compliance_checklists/${checklistId}/items`, item.id);
        batch.update(itemRef, {
          response: item.response,
          notes: item.notes
        });
      });
      await batch.commit();

      // 3. Log timeline event
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId,
        eventType: 'compliance_submitted',
        entityType: 'compliance_checklist',
        entityId: checklistId,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Checklist Submitted',
        summary: `Compliance checklist "${checklist.title}" was submitted and ${newStatus}.`
      });

      toast.success(`Checklist submitted successfully. Status: ${newStatus.toUpperCase()}`);
      router.push(`/projects/${projectId}`);
    } catch (error) {
      console.error("Error submitting checklist:", error);
      toast.error("Failed to submit checklist.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
      </div>
    );
  }

  if (!checklist) return null;

  const answeredCount = items.filter(item => item.response !== null).length;
  const totalCount = items.length;
  const progressPercentage = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;
  const isCompleted = checklist.status !== 'pending';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${projectId}`}>
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{checklist.title}</h1>
          <p className="text-slate-500">Project: {projectName}</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4 border-b">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle>Checklist Progress</CardTitle>
              <CardDescription>
                Created on {new Date(checklist.createdAt).toLocaleDateString()}
              </CardDescription>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-sm font-medium text-slate-500">
                {answeredCount} of {totalCount} answered
              </div>
              <Badge variant={
                checklist.status === 'passed' ? 'default' : 
                checklist.status === 'failed' ? 'destructive' : 'secondary'
              } className={
                checklist.status === 'passed' ? 'bg-green-500' : 
                checklist.status === 'pending' ? 'bg-yellow-500 text-white' : ''
              }>
                {checklist.status.toUpperCase()}
              </Badge>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full mt-4 overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 ${progressPercentage === 100 ? 'bg-green-500' : 'bg-blue-500'}`} 
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0 divide-y">
          {items.map((item, index) => (
            <div key={item.id} className={`p-6 ${item.response === null && !isCompleted ? 'bg-blue-50/30' : ''}`}>
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex-1 space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="font-medium text-slate-900">{index + 1}.</span>
                    <p className="text-slate-900 font-medium">{item.question}</p>
                  </div>
                  <div className="flex items-center gap-2 pl-6">
                    <Badge variant="outline" className="text-xs text-slate-500">{item.category}</Badge>
                    {item.required && <Badge variant="secondary" className="text-xs bg-red-50 text-red-600 border-red-100">Required</Badge>}
                  </div>
                </div>
                
                <div className="w-full md:w-64 space-y-4 shrink-0">
                  <div className="flex rounded-md shadow-sm" role="group">
                    <button
                      type="button"
                      disabled={isCompleted}
                      onClick={() => handleResponseChange(item.id, 'yes')}
                      className={`flex-1 px-4 py-2 text-sm font-medium border rounded-l-lg focus:z-10 focus:ring-2 focus:ring-slate-500 transition-colors ${
                        item.response === 'yes' 
                          ? 'bg-green-500 text-white border-green-500' 
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 disabled:opacity-50'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      disabled={isCompleted}
                      onClick={() => handleResponseChange(item.id, 'no')}
                      className={`flex-1 px-4 py-2 text-sm font-medium border-t border-b focus:z-10 focus:ring-2 focus:ring-slate-500 transition-colors ${
                        item.response === 'no' 
                          ? 'bg-red-500 text-white border-red-500' 
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 disabled:opacity-50'
                      }`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      disabled={isCompleted}
                      onClick={() => handleResponseChange(item.id, 'na')}
                      className={`flex-1 px-4 py-2 text-sm font-medium border rounded-r-lg focus:z-10 focus:ring-2 focus:ring-slate-500 transition-colors ${
                        item.response === 'na' 
                          ? 'bg-slate-600 text-white border-slate-600' 
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 disabled:opacity-50'
                      }`}
                    >
                      N/A
                    </button>
                  </div>
                  
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-500">Notes (Optional)</Label>
                    <Input 
                      placeholder="Add details..." 
                      value={item.notes || ''} 
                      onChange={(e) => handleNotesChange(item.id, e.target.value)}
                      disabled={isCompleted}
                      className="h-8 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
        {!isCompleted && (
          <CardFooter className="flex justify-between border-t p-6 bg-slate-50 rounded-b-lg">
            <div className="flex items-center text-sm text-slate-500">
              <Info className="h-4 w-4 mr-2" />
              Any required item marked &quot;No&quot; will fail the checklist.
            </div>
            <div className="flex gap-2">
              <Link href={`/projects/${projectId}`}>
                <Button variant="outline">Cancel</Button>
              </Link>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Checklist'}
              </Button>
            </div>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
