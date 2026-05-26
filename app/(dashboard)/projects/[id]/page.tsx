'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc, collection, query, where, getDocs, orderBy, updateDoc, addDoc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MapPin, Calendar, HardHat, FileText, AlertTriangle, Package, Camera, Clock, Plus, FolderKanban, MoreVertical, Trash2, Download, Edit2, X, Check, Loader2, ChevronRight, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import Link from 'next/link';
import Image from 'next/image';
import { ConfirmModal } from '@/components/ConfirmModal';
import { PromptModal } from '@/components/PromptModal';
import { WeatherWidget } from '@/components/WeatherWidget';
import { GanttChart } from '@/components/GanttChart';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { exportWeeklyProjectReport, exportProjectSummaryReport, exportDailyLogReport } from '@/lib/pdf-generator';
import { useIsMobile } from '@/hooks/use-mobile';

export default function ProjectDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();
  const isMobile = useIsMobile();
  
  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportMenuOpen, setReportMenuOpen] = useState(false);
  const [exportingReport, setExportingReport] = useState<string | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; type: 'project' | 'log' | 'issue' | 'delivery' | 'timeline' | 'document' | 'cost_item' | 'milestone' | null; id: string | null }>({ isOpen: false, type: null, id: null });
  const [taskPrompt, setTaskPrompt] = useState({ isOpen: false });
  const [checklistPrompt, setChecklistPrompt] = useState({ isOpen: false });

  // Data states
  const [timeline, setTimeline] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [photos, setPhotos] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [checklists, setChecklists] = useState<any[]>([]);
  const [budget, setBudget] = useState<any>(null);
  const [budgetItems, setBudgetItems] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [milestoneForm, setMilestoneForm] = useState({
    title: '',
    description: '',
    category: 'Planning',
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd'),
    status: 'not_started',
    assignedTo: '',
    dependsOn: [] as string[],
    completionPercent: 0
  });
  
  const [budgetSetupAmount, setBudgetSetupAmount] = useState('');
  const [isAddingCostItem, setIsAddingCostItem] = useState(false);
  const [editingCostItemId, setEditingCostItemId] = useState<string | null>(null);
  const [costItemForm, setCostItemForm] = useState({
    category: 'Materials',
    description: '',
    supplier: '',
    budgetedAmount: '',
    actualAmount: '',
    status: 'planned',
    notes: ''
  });
  
  const [isEditingProject, setIsEditingProject] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    code: '',
    clientName: '',
    address: '',
    description: ''
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!activeOrg || !projectId || !user) return;

    const fetchProjectData = async () => {
      try {
        // Fetch project
        try {
          const docRef = doc(db, 'projects', projectId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists() && docSnap.data().organizationId === activeOrg.id) {
            const data = docSnap.data();
            const projectData = { id: docSnap.id, ...data };
            setProject(projectData);
            setEditForm({
              name: data.name || '',
              code: data.code || '',
              clientName: data.clientName || '',
              address: data.address || '',
              description: data.description || ''
            });
          }
        } catch (e) {
          console.error("Error fetching project doc:", e);
          throw e;
        }

        // Fetch timeline
        try {
          const tQ = query(collection(db, 'timeline_events'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('eventTime', 'desc'));
          const tSnap = await getDocs(tQ);
          setTimeline(tSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching timeline:", e);
          throw e;
        }

        // Fetch logs
        try {
          const lQ = query(collection(db, 'daily_logs'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('logDate', 'desc'));
          const lSnap = await getDocs(lQ);
          setLogs(lSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching logs:", e);
          throw e;
        }

        // Fetch issues
        try {
          const iQ = query(collection(db, 'issues'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('createdAt', 'desc'));
          const iSnap = await getDocs(iQ);
          setIssues(iSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching issues:", e);
          throw e;
        }

        // Fetch deliveries
        try {
          const dQ = query(collection(db, 'deliveries'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('deliveryTime', 'desc'));
          const dSnap = await getDocs(dQ);
          setDeliveries(dSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching deliveries:", e);
          throw e;
        }

        // Fetch photos
        try {
          const pQ = query(collection(db, 'photos'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('createdAt', 'desc'));
          const pSnap = await getDocs(pQ);
          setPhotos(pSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching photos:", e);
          throw e;
        }

        // Fetch documents
        try {
          const docQ = query(collection(db, 'documents'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('createdAt', 'desc'));
          const docSnap = await getDocs(docQ);
          setDocuments(docSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching documents:", e);
          throw e;
        }

        // Fetch tasks
        try {
          const taskQ = query(collection(db, 'tasks'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('createdAt', 'desc'));
          const taskSnap = await getDocs(taskQ);
          setTasks(taskSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching tasks:", e);
          throw e;
        }

        // Fetch checklists
        try {
          const chkQ = query(collection(db, 'compliance_checklists'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('createdAt', 'desc'));
          const chkSnap = await getDocs(chkQ);
          setChecklists(chkSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching checklists:", e);
          throw e;
        }

        // Fetch budget
        try {
          const bQ = query(collection(db, 'project_budgets'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId));
          const bSnap = await getDocs(bQ);
          if (!bSnap.empty) {
            setBudget({ id: bSnap.docs[0].id, ...bSnap.docs[0].data() });
          }
        } catch (e) {
          console.error("Error fetching budget:", e);
        }

        // Fetch budget items
        try {
          const biQ = query(collection(db, 'budget_items'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('createdAt', 'desc'));
          const biSnap = await getDocs(biQ);
          setBudgetItems(biSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching budget items:", e);
        }

        // Fetch milestones
        try {
          const mQ = query(collection(db, 'project_milestones'), where('organizationId', '==', activeOrg.id), where('projectId', '==', projectId), orderBy('startDate', 'asc'));
          const mSnap = await getDocs(mQ);
          setMilestones(mSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
          console.error("Error fetching milestones:", e);
        }

      } catch (error) {
        console.error("Error fetching project details:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProjectData();
  }, [activeOrg, projectId, user]);

  const handleUpdateProject = async () => {
    try {
      await updateDoc(doc(db, 'projects', projectId), editForm);
      setProject({ ...project, ...editForm });
      setIsEditingProject(false);
    } catch (error) {
      console.error(error);
      toast.error('Failed to update project');
    }
  };

  const handleSetBudget = async () => {
    if (!budgetSetupAmount || !activeOrg || !user) return;
    try {
      const amountInPence = Math.round(parseFloat(budgetSetupAmount) * 100);
      const budgetData = {
        organizationId: activeOrg.id,
        projectId,
        totalBudget: amountInPence,
        currency: 'GBP',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: user.uid
      };
      const docRef = await addDoc(collection(db, 'project_budgets'), budgetData);
      setBudget({ id: docRef.id, ...budgetData });
      toast.success("Budget set successfully");
    } catch (error) {
      console.error("Error setting budget:", error);
      toast.error("Failed to set budget");
    }
  };

  const handleSaveCostItem = async () => {
    if (!budget || !activeOrg || !user || !costItemForm.description || !costItemForm.budgetedAmount) {
      toast.error("Please fill in required fields");
      return;
    }

    try {
      const budgetedPence = Math.round(parseFloat(costItemForm.budgetedAmount) * 100);
      const actualPence = costItemForm.actualAmount ? Math.round(parseFloat(costItemForm.actualAmount) * 100) : 0;

      const itemData = {
        organizationId: activeOrg.id,
        projectId,
        budgetId: budget.id,
        category: costItemForm.category,
        description: costItemForm.description,
        supplier: costItemForm.supplier,
        budgetedAmount: budgetedPence,
        actualAmount: actualPence,
        status: costItemForm.status,
        notes: costItemForm.notes,
        updatedAt: new Date().toISOString(),
      };

      if (editingCostItemId) {
        await updateDoc(doc(db, 'budget_items', editingCostItemId), itemData);
        setBudgetItems(budgetItems.map(item => item.id === editingCostItemId ? { ...item, ...itemData } : item));
        toast.success("Cost item updated");
      } else {
        const newItemData = {
          ...itemData,
          createdAt: new Date().toISOString(),
          createdBy: user.uid
        };
        const docRef = await addDoc(collection(db, 'budget_items'), newItemData);
        setBudgetItems([{ id: docRef.id, ...newItemData }, ...budgetItems]);
        toast.success("Cost item added");
      }

      await updateDoc(doc(db, 'project_budgets', budget.id), { updatedAt: new Date().toISOString() });

      setIsAddingCostItem(false);
      setEditingCostItemId(null);
      setCostItemForm({
        category: 'Materials',
        description: '',
        supplier: '',
        budgetedAmount: '',
        actualAmount: '',
        status: 'planned',
        notes: ''
      });
    } catch (error) {
      console.error("Error saving cost item:", error);
      toast.error("Failed to save cost item");
    }
  };

  const handleEditCostItem = (item: any) => {
    setCostItemForm({
      category: item.category,
      description: item.description,
      supplier: item.supplier || '',
      budgetedAmount: (item.budgetedAmount / 100).toString(),
      actualAmount: (item.actualAmount / 100).toString(),
      status: item.status,
      notes: item.notes || ''
    });
    setEditingCostItemId(item.id);
    setIsAddingCostItem(true);
  };

  const handleDeleteCostItem = (e: React.MouseEvent, itemId: string) => {
    e.stopPropagation();
    setDeleteModal({ isOpen: true, type: 'cost_item' as any, id: itemId });
  };

  const handleSaveMilestone = async () => {
    if (!activeOrg || !user || !milestoneForm.title || !milestoneForm.startDate || !milestoneForm.endDate) {
      toast.error("Please fill in required fields");
      return;
    }

    if (new Date(milestoneForm.endDate) < new Date(milestoneForm.startDate)) {
      toast.error("End date must be after start date");
      return;
    }

    try {
      const itemData = {
        organizationId: activeOrg.id,
        projectId,
        title: milestoneForm.title,
        description: milestoneForm.description,
        category: milestoneForm.category,
        startDate: milestoneForm.startDate,
        endDate: milestoneForm.endDate,
        status: milestoneForm.status,
        assignedTo: milestoneForm.assignedTo,
        dependsOn: milestoneForm.dependsOn,
        completionPercent: milestoneForm.completionPercent,
      };

      if (editingMilestoneId) {
        await updateDoc(doc(db, 'project_milestones', editingMilestoneId), itemData);
        setMilestones(milestones.map(item => item.id === editingMilestoneId ? { ...item, ...itemData } : item));
        toast.success("Milestone updated");
        
        await addDoc(collection(db, 'timeline_events'), {
          organizationId: activeOrg.id,
          projectId,
          eventType: 'milestone_updated',
          entityType: 'milestone',
          entityId: editingMilestoneId,
          eventTime: new Date().toISOString(),
          actorId: user.uid,
          title: 'Milestone Updated',
          summary: `Milestone "${itemData.title}" was updated.`
        });
      } else {
        const newItemData = {
          ...itemData,
          createdAt: new Date().toISOString(),
          createdBy: user.uid
        };
        const docRef = await addDoc(collection(db, 'project_milestones'), newItemData);
        setMilestones([...milestones, { id: docRef.id, ...newItemData }].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()));
        toast.success("Milestone added");
        
        await addDoc(collection(db, 'timeline_events'), {
          organizationId: activeOrg.id,
          projectId,
          eventType: 'milestone_created',
          entityType: 'milestone',
          entityId: docRef.id,
          eventTime: new Date().toISOString(),
          actorId: user.uid,
          title: 'Milestone Created',
          summary: `Milestone "${itemData.title}" was created.`
        });
      }

      setIsAddingMilestone(false);
      setEditingMilestoneId(null);
      setMilestoneForm({
        title: '',
        description: '',
        category: 'Planning',
        startDate: format(new Date(), 'yyyy-MM-dd'),
        endDate: format(new Date(), 'yyyy-MM-dd'),
        status: 'not_started',
        assignedTo: '',
        dependsOn: [],
        completionPercent: 0
      });
    } catch (error) {
      console.error("Error saving milestone:", error);
      toast.error("Failed to save milestone");
    }
  };

  const handleEditMilestone = (id: string) => {
    const item = milestones.find(m => m.id === id);
    if (!item) return;
    setMilestoneForm({
      title: item.title,
      description: item.description || '',
      category: item.category,
      startDate: item.startDate,
      endDate: item.endDate,
      status: item.status,
      assignedTo: item.assignedTo || '',
      dependsOn: item.dependsOn || [],
      completionPercent: item.completionPercent || 0
    });
    setEditingMilestoneId(item.id);
    setIsAddingMilestone(true);
  };

  const handleDeleteMilestone = (id: string) => {
    setDeleteModal({ isOpen: true, type: 'milestone' as any, id });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeOrg || !user) return;

    setUploadingPhoto(true);
    try {
      const storageRef = ref(storage, `organizations/${activeOrg.id}/projects/${projectId}/photos/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      const photoData = {
        organizationId: activeOrg.id,
        projectId,
        imageUrl: downloadURL,
        uploadedBy: user.uid,
        createdAt: new Date().toISOString(),
      };
      const docRef = await addDoc(collection(db, 'photos'), photoData);
      setPhotos([{ id: docRef.id, ...photoData }, ...photos]);
      
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId,
        eventType: 'photo_uploaded',
        entityType: 'photo',
        entityId: docRef.id,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Photo Uploaded',
        summary: `A new site photo was uploaded.`
      });
      
      setUploadingPhoto(false);
    } catch (error) {
      console.error("Error uploading photo:", error);
      toast.error("Failed to upload photo.");
      setUploadingPhoto(false);
    }
  };

  const handleDeleteDocument = (docId: string) => {
    setDeleteModal({ isOpen: true, type: 'document', id: docId });
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeOrg || !user) return;

    setUploadingDoc(true);
    try {
      const storageRef = ref(storage, `organizations/${activeOrg.id}/projects/${projectId}/documents/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      const docData = {
        organizationId: activeOrg.id,
        projectId,
        name: file.name,
        fileType: file.type,
        fileData: downloadURL,
        uploadedBy: user.uid,
        createdAt: new Date().toISOString(),
      };
      const docRef = await addDoc(collection(db, 'documents'), docData);
      setDocuments([{ id: docRef.id, ...docData }, ...documents]);
      
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId,
        eventType: 'document_uploaded',
        entityType: 'document',
        entityId: docRef.id,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Document Uploaded',
        summary: `Document "${file.name}" was uploaded.`
      });
      
      setUploadingDoc(false);
    } catch (error) {
      console.error("Error uploading document:", error);
      toast.error("Failed to upload document.");
      setUploadingDoc(false);
    }
  };

  const handleNewTask = async (title: string) => {
    if (!title || !activeOrg || !user) return;

    try {
      const taskData = {
        organizationId: activeOrg.id,
        projectId,
        title,
        status: 'todo',
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
      };
      const docRef = await addDoc(collection(db, 'tasks'), taskData);
      setTasks([{ id: docRef.id, ...taskData }, ...tasks]);
      setTaskPrompt({ isOpen: false });

      // Send notifications to admins and PMs
      try {
        const membersQ = query(collection(db, 'organization_members'), where('organizationId', '==', activeOrg.id));
        const membersSnap = await getDocs(membersQ);
        
        const notifications = membersSnap.docs
          .map(d => d.data())
          .filter(m => m.role === 'admin' || m.role === 'pm')
          .filter(m => m.userId !== user.uid) // Don't notify the creator
          .map(m => addDoc(collection(db, 'notifications'), {
            organizationId: activeOrg.id,
            userId: m.userId,
            title: 'New Task Created',
            message: `A new task "${title}" was added to the project.`,
            read: false,
            createdAt: new Date().toISOString()
          }));
          
        await Promise.all(notifications);
      } catch (notifError) {
        console.error("Failed to send notifications:", notifError);
      }
    } catch (error) {
      console.error("Error creating task:", error);
      toast.error("Failed to create task.");
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'tasks', taskId), { status: newStatus });
      setTasks(tasks.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
    } catch (error) {
      console.error("Error updating task:", error);
    }
  };



  const confirmDelete = async () => {
    if (!deleteModal.id || !deleteModal.type) return;
    
    try {
      switch (deleteModal.type) {
        case 'project':
          await deleteDoc(doc(db, 'projects', deleteModal.id));
          router.push('/projects');
          break;
        case 'log':
          await deleteDoc(doc(db, 'daily_logs', deleteModal.id));
          setLogs(logs.filter(l => l.id !== deleteModal.id));
          break;
        case 'issue':
          await deleteDoc(doc(db, 'issues', deleteModal.id));
          setIssues(issues.filter(i => i.id !== deleteModal.id));
          break;
        case 'delivery':
          await deleteDoc(doc(db, 'deliveries', deleteModal.id));
          setDeliveries(deliveries.filter(d => d.id !== deleteModal.id));
          break;
        case 'timeline':
          await deleteDoc(doc(db, 'timeline_events', deleteModal.id));
          setTimeline(timeline.filter(t => t.id !== deleteModal.id));
          break;
        case 'document':
          await deleteDoc(doc(db, 'documents', deleteModal.id));
          setDocuments(documents.filter(d => d.id !== deleteModal.id));
          break;
        case 'cost_item':
          await deleteDoc(doc(db, 'budget_items', deleteModal.id));
          setBudgetItems(budgetItems.filter(i => i.id !== deleteModal.id));
          break;
        case 'milestone':
          await deleteDoc(doc(db, 'project_milestones', deleteModal.id));
          setMilestones(milestones.filter(i => i.id !== deleteModal.id));
          break;
      }
      setDeleteModal({ isOpen: false, type: null, id: null });
      toast.success(`${deleteModal.type} deleted successfully`);
    } catch (error) {
      console.error(`Error deleting ${deleteModal.type}:`, error);
      toast.error(`Failed to delete ${deleteModal.type}.`);
    }
  };

  const handleDeleteProject = () => {
    setDeleteModal({ isOpen: true, type: 'project', id: projectId });
  };

  const handleDeleteLog = (e: React.MouseEvent, logId: string) => {
    e.stopPropagation();
    setDeleteModal({ isOpen: true, type: 'log', id: logId });
  };

  const handleDeleteIssue = (e: React.MouseEvent, issueId: string) => {
    e.stopPropagation();
    setDeleteModal({ isOpen: true, type: 'issue', id: issueId });
  };

  const handleDeleteDelivery = (e: React.MouseEvent, deliveryId: string) => {
    e.stopPropagation();
    setDeleteModal({ isOpen: true, type: 'delivery', id: deliveryId });
  };

  const handleDeleteTimelineEvent = (e: React.MouseEvent, eventId: string) => {
    e.stopPropagation();
    setDeleteModal({ isOpen: true, type: 'timeline', id: eventId });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportWeeklyReport = async () => {
    if (!activeOrg || !project) return;
    setExportingReport('weekly');
    try {
      await exportWeeklyProjectReport(projectId, activeOrg.id, activeOrg.name, project.name);
      toast.success('Weekly project report generated successfully!');
    } catch (error) {
      console.error('Error generating weekly project report:', error);
      toast.error('Failed to generate weekly project report.');
    } finally {
      setExportingReport(null);
    }
  };

  const handleExportProjectSummary = async () => {
    if (!activeOrg || !project) return;
    setExportingReport('summary');
    try {
      await exportProjectSummaryReport(projectId, activeOrg.id, activeOrg.name, project.name);
      toast.success('Project summary report generated successfully!');
    } catch (error) {
      console.error('Error generating project summary report:', error);
      toast.error('Failed to generate project summary report.');
    } finally {
      setExportingReport(null);
    }
  };

  const handleExportDailyLog = async (log: any) => {
    if (!activeOrg || !project) return;
    try {
      await exportDailyLogReport(log, activeOrg.name, project.name);
      toast.success('Daily log report generated successfully!');
    } catch (error) {
      console.error('Error generating daily log report:', error);
      toast.error('Failed to generate daily log report.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <div className="h-10 w-64 bg-slate-200 rounded animate-pulse" />
        <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" />
        <div className="grid grid-cols-2 gap-4 mt-6">
          <div className="h-32 bg-slate-100 rounded-3xl animate-pulse" />
          <div className="h-32 bg-slate-100 rounded-3xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-6">
        <div className="h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center mb-4">
          <FolderKanban className="h-10 w-10 text-slate-300" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Project not found</h2>
        <p className="text-slate-500 mt-2">The project you are looking for does not exist or you don&apos;t have access.</p>
        <Button variant="outline" className="mt-6 rounded-full" onClick={() => router.push('/projects')}>
          Back to Projects
        </Button>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div className="space-y-6 pb-24">
        {/* Mobile Header */}
        <div className="flex flex-col gap-2 px-1">
          <button 
            onClick={() => router.push('/projects')}
            className="flex items-center text-blue-600 font-bold text-sm mb-2 active:opacity-50"
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Projects
          </button>
          
          <div className="flex items-center gap-2">
            <Badge variant={project.status === 'active' ? 'success' : 'secondary'} className="rounded-full px-3 py-0.5 text-[10px] uppercase font-black tracking-widest">
              {project.status}
            </Badge>
            <span className="text-xs font-black text-slate-400 tracking-widest">{project.code}</span>
          </div>
          
          <h1 className="text-2xl font-black text-slate-900 leading-tight">{project.name}</h1>
          <div className="flex items-center text-slate-500 text-sm font-medium">
            <MapPin className="mr-1.5 h-4 w-4 shrink-0" />
            <span className="truncate">{project.address}</span>
          </div>
        </div>

        <Tabs defaultValue="overview" className="w-full" onValueChange={setActiveTab}>
          <div className="sticky top-0 bg-slate-50/80 backdrop-blur-md z-10 -mx-4 px-4 py-1.5 overflow-x-auto no-scrollbar border-b border-slate-100">
            <TabsList className="bg-transparent h-auto p-0 gap-4 flex justify-start min-w-max">
              {['overview', 'logs', 'issues', 'deliveries', 'photos', 'docs', 'schedule', 'budget'].map((tab) => (
                <TabsTrigger 
                  key={tab}
                  value={tab} 
                  className="bg-transparent border-0 p-0 text-[13px] font-bold text-slate-400 data-[state=active]:text-blue-600 data-[state=active]:shadow-none rounded-none relative h-8"
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  {activeTab === tab && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="mt-6">
            <TabsContent value="overview" className="space-y-5 px-1">
              {/* Quick Stats Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100">
                  <div className="h-9 w-9 rounded-2xl bg-blue-50 flex items-center justify-center mb-2.5">
                    <FileText className="h-4.5 w-4.5 text-blue-600" />
                  </div>
                  <div className="text-xl font-black text-slate-900">{logs.length}</div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Daily Logs</div>
                </div>
                <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100">
                  <div className="h-9 w-9 rounded-2xl bg-amber-50 flex items-center justify-center mb-2.5">
                    <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />
                  </div>
                  <div className="text-xl font-black text-slate-900">{issues.filter(i => i.status !== 'resolved').length}</div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Open Issues</div>
                </div>
              </div>

              {/* Progress Card */}
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                <div className="flex justify-between items-end mb-4">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Project Progress</h3>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">Overall schedule completion</p>
                  </div>
                  <div className="text-2xl font-black text-blue-600">
                    {milestones.length > 0 
                      ? Math.round(milestones.reduce((acc, m) => acc + (m.completionPercent || 0), 0) / milestones.length) 
                      : 0}%
                  </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-3">
                  <div 
                    className="bg-blue-600 h-3 rounded-full transition-all duration-500" 
                    style={{ width: `${milestones.length > 0 ? Math.round(milestones.reduce((acc, m) => acc + (m.completionPercent || 0), 0) / milestones.length) : 0}%` }}
                  />
                </div>
              </div>

              {/* Recent Activity */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Recent Activity</h3>
                  <button className="text-xs font-bold text-blue-600">View All</button>
                </div>
                <div className="space-y-3">
                  {timeline.slice(0, 5).map((event) => (
                    <div key={event.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex gap-3">
                      <div className="h-8 w-8 rounded-xl bg-slate-50 flex items-center justify-center shrink-0">
                        {event.eventType === 'issue_created' ? <AlertTriangle className="h-4 w-4 text-amber-600" /> :
                         event.eventType === 'log_created' ? <FileText className="h-4 w-4 text-blue-600" /> :
                         <Clock className="h-4 w-4 text-slate-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{event.title}</p>
                        <p className="text-xs text-slate-500 truncate">{event.summary}</p>
                      </div>
                      <div className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
                        {format(new Date(event.eventTime), 'HH:mm')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="logs" className="space-y-4 px-1">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Daily Logs</h3>
                <Button 
                  size="sm" 
                  className="rounded-full h-8 px-4 text-xs font-bold"
                  onClick={() => router.push(`/projects/${projectId}/logs/new`)}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> New Log
                </Button>
              </div>
              <div className="space-y-3">
                {logs.map((log) => (
                  <button
                    key={log.id}
                    onClick={() => router.push(`/projects/${projectId}/logs/${log.id}`)}
                    className="w-full bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4 active:bg-slate-50 transition-colors text-left"
                  >
                    <div className="h-12 w-12 rounded-2xl bg-blue-50 flex items-center justify-center shrink-0">
                      <Calendar className="h-6 w-6 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-bold text-slate-900">
                        {format(new Date(log.logDate), 'EEEE, MMM d')}
                      </h3>
                      <p className="text-xs font-medium text-slate-500 truncate">{log.workCompleted}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-300" />
                  </button>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="issues" className="space-y-4 px-1">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Issues</h3>
                <Button 
                  size="sm" 
                  className="rounded-full h-8 px-4 text-xs font-bold"
                  onClick={() => router.push(`/projects/${projectId}/issues/new`)}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Report Issue
                </Button>
              </div>
              <div className="space-y-3">
                {issues.map((issue) => (
                  <button
                    key={issue.id}
                    onClick={() => router.push(`/projects/${projectId}/issues/${issue.id}`)}
                    className="w-full bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4 active:bg-slate-50 transition-colors text-left"
                  >
                    <div className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      issue.severity === 'critical' ? 'bg-red-50 text-red-600' :
                      issue.severity === 'high' ? 'bg-orange-50 text-orange-600' :
                      issue.severity === 'medium' ? 'bg-amber-50 text-amber-600' :
                      'bg-blue-50 text-blue-600'
                    }`}>
                      <AlertTriangle className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-[10px] font-black uppercase tracking-widest ${
                          issue.severity === 'critical' ? 'text-red-600' :
                          issue.severity === 'high' ? 'text-orange-600' :
                          issue.severity === 'medium' ? 'text-amber-600' :
                          'text-blue-600'
                        }`}>{issue.severity}</span>
                        <Badge variant={issue.status === 'resolved' ? 'success' : 'secondary'} className="h-4 px-1.5 text-[8px] uppercase font-black">
                          {issue.status}
                        </Badge>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 truncate">{issue.title}</h3>
                      <p className="text-xs font-medium text-slate-500 truncate">{issue.description}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-300" />
                  </button>
                ))}
              </div>
            </TabsContent>

            {/* Other tabs can be simplified or kept as is if they are already usable */}
            <TabsContent value="deliveries" className="px-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Deliveries</h3>
                <Button size="sm" className="rounded-full h-8 px-4 text-xs font-bold">
                  <Plus className="mr-1 h-3.5 w-3.5" /> Record Delivery
                </Button>
              </div>
              <div className="space-y-3">
                {deliveries.map((d) => (
                  <div key={d.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0">
                      <Package className="h-5 w-5 text-slate-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 truncate">{d.supplier}</h4>
                      <p className="text-xs text-slate-500 truncate">{d.material}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-slate-900">{d.quantity}</p>
                      <p className="text-[10px] font-bold text-slate-400">{format(new Date(d.deliveryTime), 'HH:mm')}</p>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="photos" className="px-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Photos</h3>
                <Button 
                  size="sm" 
                  className="rounded-full h-8 px-4 text-xs font-bold"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="mr-1 h-3.5 w-3.5" /> Add Photo
                </Button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  capture="environment"
                  onChange={handlePhotoUpload} 
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {photos.map((photo) => (
                  <div key={photo.id} className="aspect-square relative rounded-2xl overflow-hidden shadow-sm border border-slate-100">
                    <Image 
                      src={photo.imageUrl} 
                      alt="Site photo" 
                      fill 
                      className="object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ))}
              </div>
            </TabsContent>
          </div>
        </Tabs>

        <ConfirmModal
          isOpen={deleteModal.isOpen}
          title={`Delete ${deleteModal.type}`}
          description={`Are you sure you want to delete this ${deleteModal.type}? This action cannot be undone.`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteModal({ isOpen: false, type: null, id: null })}
          confirmText="Delete"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <Badge variant={project.status === 'active' ? 'success' : 'secondary'}>
              {project.status.toUpperCase()}
            </Badge>
            <span className="text-sm font-mono text-slate-500">{project.code}</span>
          </div>
          {isEditingProject ? (
            <div className="space-y-4 max-w-md mt-4">
              <Input value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} placeholder="Project Name" />
              <Input value={editForm.code} onChange={e => setEditForm({...editForm, code: e.target.value})} placeholder="Project Code" />
              <Input value={editForm.clientName} onChange={e => setEditForm({...editForm, clientName: e.target.value})} placeholder="Client Name" />
              <Input value={editForm.address} onChange={e => setEditForm({...editForm, address: e.target.value})} placeholder="Address" />
              <textarea 
                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={editForm.description} 
                onChange={e => setEditForm({...editForm, description: e.target.value})} 
                placeholder="Description" 
              />
              <div className="flex gap-2">
                <Button onClick={handleUpdateProject}>Save</Button>
                <Button variant="outline" onClick={() => setIsEditingProject(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
                {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm') && (
                  <Button variant="ghost" size="sm" onClick={() => setIsEditingProject(true)}>Edit</Button>
                )}
                {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm') && (
                  <div className="relative">
                    <Button variant="ghost" size="icon" onClick={() => setMenuOpen(!menuOpen)}>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                    {menuOpen && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)}></div>
                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-slate-200 z-20">
                          <div className="py-1">
                            <button
                              onClick={() => {
                                setMenuOpen(false);
                                handleDeleteProject();
                              }}
                              className="flex w-full items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete Project
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-500">
                <div className="flex items-center"><MapPin className="mr-1 h-4 w-4" /> {project.address}</div>
                <div className="flex items-center"><HardHat className="mr-1 h-4 w-4" /> {project.clientName}</div>
                <div className="flex items-center"><Calendar className="mr-1 h-4 w-4" /> Started {format(new Date(project.createdAt), 'MMM d, yyyy')}</div>
              </div>
            </>
          )}
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Button variant="outline" onClick={() => setReportMenuOpen(!reportMenuOpen)} disabled={exportingReport !== null}>
              {exportingReport ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              {exportingReport ? 'Generating...' : 'Download Report'}
            </Button>
            {reportMenuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setReportMenuOpen(false)}></div>
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-md shadow-lg border border-slate-200 z-20">
                  <div className="py-1">
                    <button
                      onClick={() => {
                        setReportMenuOpen(false);
                        handleExportWeeklyReport();
                      }}
                      className="flex w-full items-center px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <FileText className="mr-2 h-4 w-4" />
                      Weekly Report (PDF)
                    </button>
                    <button
                      onClick={() => {
                        setReportMenuOpen(false);
                        handleExportProjectSummary();
                      }}
                      className="flex w-full items-center px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <FileText className="mr-2 h-4 w-4" />
                      Full Project Summary (PDF)
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
          {activeOrg?.userRole !== 'client' && (
            <>
              <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handlePhotoUpload} />
              <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploadingPhoto}>
                <Camera className="mr-2 h-4 w-4" /> {uploadingPhoto ? 'Uploading...' : 'Add Photo'}
              </Button>
            </>
          )}
          {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm' || activeOrg?.userRole === 'supervisor') && (
            <Link href={`/projects/${projectId}/logs/new`}>
              <Button><FileText className="mr-2 h-4 w-4" /> New Log</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div id="project-report-content">
        <Tabs className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto border-b rounded-none bg-transparent p-0 h-auto">
          {['overview', 'schedule', 'timeline', 'tasks', 'logs', 'photos', 'issues', 'deliveries', 'compliance', 'budget', 'documents', 'blueprints']
            .filter(tab => activeOrg.role !== 'client' || ['overview', 'timeline', 'photos', 'documents', 'blueprints'].includes(tab))
            .map((tab) => (
            <TabsTrigger 
              key={tab} 
              value={tab} 
              onClick={() => setActiveTab(tab)}
              data-state={activeTab === tab ? 'active' : 'inactive'}
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-slate-900 data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 py-3 capitalize"
            >
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="mt-6">
          {activeTab === 'overview' && (
            <div className="grid gap-6 md:grid-cols-3">
              <div className="md:col-span-2 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Project Summary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-slate-600">{project.description || 'No description provided.'}</p>
                  </CardContent>
                </Card>
                
                {/* Schedule Summary Card */}
                {activeOrg.role !== 'client' && (
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-lg font-semibold">Schedule Summary</CardTitle>
                      <Button variant="outline" size="sm" onClick={() => setActiveTab('schedule')}>View Gantt</Button>
                    </CardHeader>
                    <CardContent>
                      {milestones.length === 0 ? (
                        <p className="text-sm text-slate-500">No milestones set for this project.</p>
                      ) : (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-slate-50 p-3 rounded-lg">
                              <p className="text-xs text-slate-500 uppercase font-medium">Total</p>
                              <p className="text-2xl font-bold">{milestones.length}</p>
                            </div>
                            <div className="bg-green-50 p-3 rounded-lg">
                              <p className="text-xs text-green-600 uppercase font-medium">Completed</p>
                              <p className="text-2xl font-bold text-green-700">{milestones.filter(m => m.status === 'completed').length}</p>
                            </div>
                            <div className="bg-blue-50 p-3 rounded-lg">
                              <p className="text-xs text-blue-600 uppercase font-medium">In Progress</p>
                              <p className="text-2xl font-bold text-blue-700">{milestones.filter(m => m.status === 'in_progress').length}</p>
                            </div>
                            <div className="bg-red-50 p-3 rounded-lg">
                              <p className="text-xs text-red-600 uppercase font-medium">Delayed</p>
                              <p className="text-2xl font-bold text-red-700">{milestones.filter(m => m.status === 'delayed').length}</p>
                            </div>
                          </div>
                          
                          <div className="mt-4">
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-sm font-medium">Overall Progress</span>
                              <span className="text-sm font-medium">
                                {Math.round(milestones.reduce((acc, m) => acc + (m.completionPercent || 0), 0) / milestones.length)}%
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2.5">
                              <div 
                                className="bg-slate-900 h-2.5 rounded-full" 
                                style={{ width: `${Math.round(milestones.reduce((acc, m) => acc + (m.completionPercent || 0), 0) / milestones.length)}%` }}
                              ></div>
                            </div>
                          </div>
                          
                          {milestones.filter(m => m.status !== 'completed').length > 0 && (
                            <div className="mt-4 pt-4 border-t">
                              <p className="text-sm font-medium mb-2">Next Upcoming Milestone</p>
                              {(() => {
                                const next = [...milestones]
                                  .filter(m => m.status !== 'completed')
                                  .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())[0];
                                return (
                                  <div className="flex justify-between items-center bg-slate-50 p-3 rounded-md">
                                    <span className="font-medium">{next.title}</span>
                                    <span className="text-sm text-slate-500">{format(new Date(next.startDate), 'MMM d, yyyy')}</span>
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
              <div className="space-y-6">
                {activeOrg.role !== 'client' && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider">Quick Stats</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center text-slate-700"><FileText className="mr-2 h-4 w-4" /> Daily Logs</div>
                        <span className="font-semibold">{logs.length}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center text-slate-700"><AlertTriangle className="mr-2 h-4 w-4" /> Open Issues</div>
                        <span className="font-semibold">{issues.filter(i => i.status === 'open').length}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center text-slate-700"><Package className="mr-2 h-4 w-4" /> Deliveries</div>
                        <span className="font-semibold">{deliveries.length}</span>
                      </div>
                    </CardContent>
                  </Card>
                )}
                {project.address && (
                  <WeatherWidget address={project.address} />
                )}
              </div>
            </div>
          )}

          {activeTab === 'schedule' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">Project Schedule</h2>
                  <p className="text-muted-foreground">Manage project milestones and timeline.</p>
                </div>
                {activeOrg.role !== 'client' && (
                  <Button onClick={() => setIsAddingMilestone(true)}>
                    <Plus className="mr-2 h-4 w-4" /> Add Milestone
                  </Button>
                )}
              </div>
              
              <Card>
                <CardContent className="p-0">
                  <GanttChart 
                    milestones={milestones} 
                    onEdit={handleEditMilestone}
                    onDelete={handleDeleteMilestone}
                  />
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'timeline' && (
            <Card>
              <CardHeader>
                <CardTitle>Project Timeline</CardTitle>
                <CardDescription>A chronological record of all site activity.</CardDescription>
              </CardHeader>
              <CardContent>
                {timeline.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">No timeline events yet.</div>
                ) : (
                  <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                    {timeline.map((event, i) => (
                      <div key={event.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                        <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-slate-100 text-slate-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                          {event.eventType === 'project_created' && <FolderKanban className="h-4 w-4" />}
                          {event.eventType === 'log_created' && <FileText className="h-4 w-4" />}
                          {event.eventType === 'issue_created' && <AlertTriangle className="h-4 w-4" />}
                          {event.eventType === 'delivery_created' && <Package className="h-4 w-4" />}
                        </div>
                        <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-slate-200 bg-white shadow-sm group-hover:border-slate-300 transition-colors relative">
                          <div className="flex items-center justify-between space-x-2 mb-1">
                            <div className="font-bold text-slate-900">{event.title}</div>
                            <div className="flex items-center gap-2">
                              <time className="font-mono text-xs text-slate-500">{format(new Date(event.eventTime), 'MMM d, HH:mm')}</time>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-700 hover:bg-red-50"
                                onClick={(e) => handleDeleteTimelineEvent(e, event.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          <div className="text-sm text-slate-600">{event.summary}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'logs' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Daily Site Logs</CardTitle>
                  <CardDescription>Record of daily work and conditions.</CardDescription>
                </div>
                <Button size="sm"><Plus className="mr-2 h-4 w-4" /> Add Log</Button>
              </CardHeader>
              <CardContent>
                {logs.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">No logs recorded yet.</div>
                ) : (
                  <div className="space-y-4">
                    {logs.map(log => (
                      <div key={log.id} className="p-4 border rounded-lg hover:bg-slate-50 transition-colors cursor-pointer group">
                        <div className="flex justify-between items-start mb-2">
                          <div className="font-semibold text-lg">{format(new Date(log.logDate), 'EEEE, MMMM d, yyyy')}</div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{log.workforceCount || 0} workers</Badge>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleExportDailyLog(log);
                              }}
                              title="Download PDF Report"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-700 hover:bg-red-50"
                              onClick={(e) => handleDeleteLog(e, log.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-slate-600 line-clamp-2">{log.workCompleted}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'issues' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Issues & Incidents</CardTitle>
                  <CardDescription>Track problems, damage, and delays.</CardDescription>
                </div>
                {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm' || activeOrg?.userRole === 'supervisor') && (
                  <Link href={`/projects/${projectId}/issues/new`}>
                    <Button size="sm" variant="destructive"><AlertTriangle className="mr-2 h-4 w-4" /> Report Issue</Button>
                  </Link>
                )}
              </CardHeader>
              <CardContent>
                {issues.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">No issues reported.</div>
                ) : (
                  <div className="space-y-4">
                    {issues.map(issue => (
                      <div key={issue.id} className="p-4 border rounded-lg hover:bg-slate-50 transition-colors cursor-pointer flex justify-between items-center group">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant={issue.severity === 'critical' ? 'destructive' : issue.severity === 'high' ? 'warning' : 'secondary'}>
                              {issue.severity.toUpperCase()}
                            </Badge>
                            <span className="font-semibold">{issue.title}</span>
                          </div>
                          <p className="text-sm text-slate-500">{issue.locationText}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{issue.status}</Badge>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-700 hover:bg-red-50"
                            onClick={(e) => handleDeleteIssue(e, issue.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'deliveries' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Deliveries</CardTitle>
                  <CardDescription>Track materials arriving on site.</CardDescription>
                </div>
                {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm' || activeOrg?.userRole === 'supervisor') && (
                  <Link href={`/projects/${projectId}/deliveries/new`}>
                    <Button size="sm"><Package className="mr-2 h-4 w-4" /> Log Delivery</Button>
                  </Link>
                )}
              </CardHeader>
              <CardContent>
                {deliveries.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">No deliveries logged.</div>
                ) : (
                  <div className="space-y-4">
                    {deliveries.map(delivery => (
                      <div key={delivery.id} className="p-4 border rounded-lg hover:bg-slate-50 transition-colors cursor-pointer flex justify-between items-center group">
                        <div>
                          <div className="font-semibold">{delivery.supplierName}</div>
                          <p className="text-sm text-slate-600">{delivery.itemSummary} ({delivery.quantityText})</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <Badge variant={delivery.condition === 'good' ? 'success' : 'destructive'} className="mb-1">
                              {delivery.condition.toUpperCase()}
                            </Badge>
                            <div className="text-xs text-slate-500">{format(new Date(delivery.deliveryTime), 'MMM d, HH:mm')}</div>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-700 hover:bg-red-50"
                            onClick={(e) => handleDeleteDelivery(e, delivery.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'photos' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Site Photos</CardTitle>
                  <CardDescription>Visual evidence of progress and issues.</CardDescription>
                </div>
                <div>
                  <Button size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploadingPhoto}>
                    <Camera className="mr-2 h-4 w-4" /> 
                    {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {photos.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 border-2 border-dashed rounded-lg">
                    <Camera className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                    <p>No photos uploaded yet.</p>
                    <p className="text-sm">Click &quot;Upload Photo&quot; to add evidence.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {photos.map(photo => (
                      <div key={photo.id} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200">
                        <Image src={photo.imageUrl} alt="Site Photo" fill className="object-cover" referrerPolicy="no-referrer" />
                        <div className="absolute bottom-0 left-0 right-0 bg-slate-900/60 text-white text-xs p-1 truncate">
                          {format(new Date(photo.createdAt), 'MMM d, HH:mm')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'tasks' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Tasks</CardTitle>
                  <CardDescription>Manage project tasks and to-dos.</CardDescription>
                </div>
                {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm' || activeOrg?.userRole === 'supervisor') && (
                  <Button size="sm" onClick={() => setTaskPrompt({ isOpen: true })}>Add Task</Button>
                )}
              </CardHeader>
              <CardContent>
                {tasks.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 border-2 border-dashed rounded-lg">
                    <p>No tasks created yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {tasks.map(task => (
                      <div key={task.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-slate-50">
                        <div>
                          <p className="font-semibold">{task.title}</p>
                          <p className="text-sm text-slate-500">Created {format(new Date(task.createdAt), 'MMM d, yyyy')}</p>
                        </div>
                        <select 
                          className="border rounded p-1 text-sm bg-white"
                          value={task.status}
                          onChange={(e) => handleUpdateTaskStatus(task.id, e.target.value)}
                          disabled={activeOrg?.userRole === 'client'}
                        >
                          <option value="todo">To Do</option>
                          <option value="in-progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'compliance' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Safety & Compliance</CardTitle>
                  <CardDescription>Daily checks and safety records.</CardDescription>
                  <div className="mt-2 text-sm font-medium text-slate-500">
                    {checklists.filter(c => c.status === 'passed').length} / {checklists.length} passed
                  </div>
                </div>
                {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm' || activeOrg?.userRole === 'supervisor') && (
                  <Link href={`/projects/${projectId}/compliance/new`}>
                    <Button size="sm">New Checklist</Button>
                  </Link>
                )}
              </CardHeader>
              <CardContent>
                {checklists.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 border-2 border-dashed rounded-lg">
                    <p>No checklists created yet.</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {checklists.map(chk => (
                      <div key={chk.id} className="flex flex-col sm:flex-row sm:items-center justify-between py-4 hover:bg-slate-50 px-2 -mx-2 rounded-md transition-colors">
                        <div className="space-y-1">
                          <div className="font-medium">{chk.title}</div>
                          <div className="text-sm text-slate-500">
                            {format(new Date(chk.createdAt), 'MMM d, yyyy')}
                          </div>
                        </div>
                        <div className="flex items-center gap-4 mt-2 sm:mt-0">
                          <Badge variant={
                            chk.status === 'passed' ? 'default' : 
                            chk.status === 'failed' ? 'destructive' : 'secondary'
                          } className={
                            chk.status === 'passed' ? 'bg-green-500' : 
                            chk.status === 'pending' ? 'bg-yellow-500 text-white' : ''
                          }>
                            {chk.status.toUpperCase()}
                          </Badge>
                          <Link href={`/projects/${projectId}/compliance/${chk.id}`}>
                            <Button variant="outline" size="sm">
                              {chk.status === 'pending' ? 'Fill In' : 'View'}
                            </Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'budget' && (
            <div className="space-y-6">
              {!budget ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Set Project Budget</CardTitle>
                    <CardDescription>Initialize the budget for this project to start tracking costs.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-end gap-4 max-w-sm">
                      <div className="space-y-2 flex-1">
                        <Label htmlFor="budgetAmount">Total Budget (£)</Label>
                        <Input 
                          id="budgetAmount" 
                          type="number" 
                          placeholder="e.g. 50000" 
                          value={budgetSetupAmount} 
                          onChange={(e) => setBudgetSetupAmount(e.target.value)} 
                        />
                      </div>
                      <Button onClick={handleSetBudget}>Save Budget</Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Budget Overview Cards */}
                  <div className="grid gap-4 md:grid-cols-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider">Total Budget</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">£{(budget.totalBudget / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider">Total Spent (Actual)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">£{(budgetItems.reduce((sum, item) => sum + item.actualAmount, 0) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider">Remaining</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">£{((budget.totalBudget - budgetItems.reduce((sum, item) => sum + item.actualAmount, 0)) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider">Budget Used %</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          {budget.totalBudget > 0 ? ((budgetItems.reduce((sum, item) => sum + item.actualAmount, 0) / budget.totalBudget) * 100).toFixed(1) : 0}%
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2.5 mt-2">
                          <div 
                            className={`h-2.5 rounded-full ${((budgetItems.reduce((sum, item) => sum + item.actualAmount, 0) / budget.totalBudget) * 100) >= 90 ? 'bg-red-600' : ((budgetItems.reduce((sum, item) => sum + item.actualAmount, 0) / budget.totalBudget) * 100) >= 75 ? 'bg-yellow-400' : 'bg-blue-600'}`} 
                            style={{ width: `${Math.min(((budgetItems.reduce((sum, item) => sum + item.actualAmount, 0) / budget.totalBudget) * 100), 100)}%` }}
                          ></div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Recharts BarChart */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Budget vs Actual by Category</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={['Labour', 'Materials', 'Equipment', 'Subcontractors', 'Permits', 'Overhead', 'Contingency', 'Other'].map(cat => ({
                              name: cat,
                              Budgeted: budgetItems.filter(i => i.category === cat).reduce((sum, i) => sum + i.budgetedAmount, 0) / 100,
                              Actual: budgetItems.filter(i => i.category === cat).reduce((sum, i) => sum + i.actualAmount, 0) / 100
                            }))}
                            margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
                            <YAxis />
                            <Tooltip formatter={(value) => `£${Number(value).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
                            <Legend />
                            <Bar dataKey="Budgeted" fill="#3b82f6" />
                            <Bar dataKey="Actual" fill="#f97316" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Budget Items Table */}
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div>
                        <CardTitle>Budget Items</CardTitle>
                        <CardDescription>Detailed breakdown of project costs.</CardDescription>
                      </div>
                      <Button onClick={() => { setIsAddingCostItem(!isAddingCostItem); setEditingCostItemId(null); setCostItemForm({ category: 'Materials', description: '', supplier: '', budgetedAmount: '', actualAmount: '', status: 'planned', notes: '' }); }}>
                        {isAddingCostItem ? 'Cancel' : <><Plus className="mr-2 h-4 w-4" /> Add Cost Item</>}
                      </Button>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b">
                            <tr>
                              <th className="px-4 py-3">Category</th>
                              <th className="px-4 py-3">Description</th>
                              <th className="px-4 py-3">Supplier</th>
                              <th className="px-4 py-3 text-right">Budgeted</th>
                              <th className="px-4 py-3 text-right">Actual</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {isAddingCostItem && (
                              <tr className="border-b bg-slate-50">
                                <td className="px-4 py-3">
                                  <Select value={costItemForm.category} onValueChange={(val) => setCostItemForm({...costItemForm, category: val})}>
                                    <SelectTrigger className="w-[140px]"><SelectValue placeholder="Category" /></SelectTrigger>
                                    <SelectContent>
                                      {['Labour', 'Materials', 'Equipment', 'Subcontractors', 'Permits', 'Overhead', 'Contingency', 'Other'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </td>
                                <td className="px-4 py-3"><Input placeholder="Description" value={costItemForm.description} onChange={(e) => setCostItemForm({...costItemForm, description: e.target.value})} /></td>
                                <td className="px-4 py-3"><Input placeholder="Supplier (opt)" value={costItemForm.supplier} onChange={(e) => setCostItemForm({...costItemForm, supplier: e.target.value})} /></td>
                                <td className="px-4 py-3"><Input type="number" placeholder="£" value={costItemForm.budgetedAmount} onChange={(e) => setCostItemForm({...costItemForm, budgetedAmount: e.target.value})} /></td>
                                <td className="px-4 py-3"><Input type="number" placeholder="£" value={costItemForm.actualAmount} onChange={(e) => setCostItemForm({...costItemForm, actualAmount: e.target.value})} /></td>
                                <td className="px-4 py-3">
                                  <Select value={costItemForm.status} onValueChange={(val) => setCostItemForm({...costItemForm, status: val})}>
                                    <SelectTrigger className="w-[120px]"><SelectValue placeholder="Status" /></SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="planned">Planned</SelectItem>
                                      <SelectItem value="committed">Committed</SelectItem>
                                      <SelectItem value="invoiced">Invoiced</SelectItem>
                                      <SelectItem value="paid">Paid</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="flex justify-end gap-2">
                                    <Button size="sm" onClick={handleSaveCostItem}><Check className="h-4 w-4" /></Button>
                                    <Button size="sm" variant="outline" onClick={() => setIsAddingCostItem(false)}><X className="h-4 w-4" /></Button>
                                  </div>
                                </td>
                              </tr>
                            )}
                            {budgetItems.length === 0 && !isAddingCostItem ? (
                              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No budget items added yet.</td></tr>
                            ) : (
                              budgetItems.map((item) => (
                                <tr key={item.id} className="border-b hover:bg-slate-50">
                                  <td className="px-4 py-3 font-medium">{item.category}</td>
                                  <td className="px-4 py-3">{item.description}</td>
                                  <td className="px-4 py-3">{item.supplier || '-'}</td>
                                  <td className="px-4 py-3 text-right">£{(item.budgetedAmount / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                  <td className="px-4 py-3 text-right">£{(item.actualAmount / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                  <td className="px-4 py-3">
                                    <Badge variant="outline" className={
                                      item.status === 'planned' ? 'bg-slate-100 text-slate-700' :
                                      item.status === 'committed' ? 'bg-blue-100 text-blue-700' :
                                      item.status === 'invoiced' ? 'bg-yellow-100 text-yellow-700' :
                                      'bg-green-100 text-green-700'
                                    }>
                                      {item.status.toUpperCase()}
                                    </Badge>
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <div className="flex justify-end gap-2">
                                      <Button variant="ghost" size="icon" onClick={() => handleEditCostItem(item)}><Edit2 className="h-4 w-4" /></Button>
                                      <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-700" onClick={(e) => handleDeleteCostItem(e, item.id)}><Trash2 className="h-4 w-4" /></Button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          )}

          {activeTab === 'documents' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Documents</CardTitle>
                  <CardDescription>Plans, permits, and reports.</CardDescription>
                </div>
                {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm' || activeOrg?.userRole === 'supervisor' || activeOrg?.userRole === 'worker') && (
                  <div>
                    <input type="file" className="hidden" ref={docInputRef} onChange={handleDocumentUpload} />
                    <Button size="sm" onClick={() => docInputRef.current?.click()} disabled={uploadingDoc}>
                      {uploadingDoc ? 'Uploading...' : 'Upload Document'}
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent>
                {documents.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 border-2 border-dashed rounded-lg">
                    <FileText className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                    <p>No documents uploaded yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {documents.map(doc => (
                      <div key={doc.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-slate-50">
                        <div className="flex items-center gap-3">
                          <FileText className="h-8 w-8 text-blue-500" />
                          <div>
                            <p className="font-semibold text-blue-600 hover:underline cursor-pointer">
                              <a href={doc.fileData} download={doc.name}>{doc.name}</a>
                            </p>
                            <p className="text-xs text-slate-500">Uploaded {format(new Date(doc.createdAt), 'MMM d, yyyy')}</p>
                          </div>
                        </div>
                        {((activeOrg?.userRole === 'admin' || activeOrg?.ownerId === user?.uid) || activeOrg?.userRole === 'pm' || activeOrg?.userRole === 'supervisor') && (
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteDocument(doc.id)} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                            Delete
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {activeTab === 'blueprints' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Project Blueprints</CardTitle>
                  <CardDescription>Upload and view site plans and blueprints.</CardDescription>
                </div>
                {activeOrg?.role !== 'client' && (
                  <Link href={`/projects/${projectId}/blueprints/new`}>
                    <Button size="sm"><Plus className="mr-2 h-4 w-4" /> Upload Blueprint</Button>
                  </Link>
                )}
              </CardHeader>
              <CardContent>
                <div className="text-center py-12 text-slate-500 border-2 border-dashed rounded-lg">
                  <FileText className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                  <p>Blueprints will appear here.</p>
                  <Link href={`/projects/${projectId}/blueprints`} className="text-blue-500 hover:underline mt-2 inline-block">
                    View All Blueprints
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </Tabs>
      </div>

      <ConfirmModal
        isOpen={deleteModal.isOpen}
        title={`Delete ${deleteModal.type === 'timeline' ? 'activity event' : deleteModal.type}`}
        description={`Are you sure you want to delete this ${deleteModal.type === 'timeline' ? 'activity event' : deleteModal.type}? This action cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteModal({ isOpen: false, type: null, id: null })}
        confirmText="Delete"
      />

      <PromptModal
        isOpen={taskPrompt.isOpen}
        title="New Task"
        label="Task Title"
        placeholder="Enter task title"
        onConfirm={handleNewTask}
        onCancel={() => setTaskPrompt({ isOpen: false })}
      />

      <Dialog open={isAddingMilestone} onOpenChange={setIsAddingMilestone}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{editingMilestoneId ? 'Edit Milestone' : 'Add Milestone'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="title" className="text-right">
                Title *
              </Label>
              <Input
                id="title"
                value={milestoneForm.title}
                onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="category" className="text-right">
                Category
              </Label>
              <Select
                value={milestoneForm.category}
                onValueChange={(value) => setMilestoneForm({ ...milestoneForm, category: value })}
              >
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {["Planning", "Foundation", "Structure", "Mechanical", "Electrical", "Finishing", "Inspection", "Handover", "Other"].map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="startDate" className="text-right">
                Start Date *
              </Label>
              <Input
                id="startDate"
                type="date"
                value={milestoneForm.startDate}
                onChange={(e) => setMilestoneForm({ ...milestoneForm, startDate: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="endDate" className="text-right">
                End Date *
              </Label>
              <Input
                id="endDate"
                type="date"
                value={milestoneForm.endDate}
                onChange={(e) => setMilestoneForm({ ...milestoneForm, endDate: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="status" className="text-right">
                Status
              </Label>
              <Select
                value={milestoneForm.status}
                onValueChange={(value) => setMilestoneForm({ ...milestoneForm, status: value })}
              >
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="not_started">Not Started</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="delayed">Delayed</SelectItem>
                  <SelectItem value="blocked">Blocked</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="completionPercent" className="text-right">
                Progress (%)
              </Label>
              <Input
                id="completionPercent"
                type="number"
                min="0"
                max="100"
                value={milestoneForm.completionPercent}
                onChange={(e) => setMilestoneForm({ ...milestoneForm, completionPercent: parseInt(e.target.value) || 0 })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="description" className="text-right">
                Description
              </Label>
              <Input
                id="description"
                value={milestoneForm.description}
                onChange={(e) => setMilestoneForm({ ...milestoneForm, description: e.target.value })}
                className="col-span-3"
              />
            </div>
            {/* Simple multi-select for dependencies */}
            <div className="grid grid-cols-4 items-start gap-4">
              <Label className="text-right mt-2">
                Dependencies
              </Label>
              <div className="col-span-3 border rounded-md p-2 max-h-32 overflow-y-auto">
                {milestones.filter(m => m.id !== editingMilestoneId).length === 0 ? (
                  <p className="text-sm text-slate-500">No other milestones available.</p>
                ) : (
                  milestones.filter(m => m.id !== editingMilestoneId).map(m => (
                    <div key={m.id} className="flex items-center space-x-2 mb-2">
                      <input 
                        type="checkbox" 
                        id={`dep-${m.id}`}
                        checked={milestoneForm.dependsOn.includes(m.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setMilestoneForm({ ...milestoneForm, dependsOn: [...milestoneForm.dependsOn, m.id] });
                          } else {
                            setMilestoneForm({ ...milestoneForm, dependsOn: milestoneForm.dependsOn.filter(id => id !== m.id) });
                          }
                        }}
                        className="rounded border-gray-300 text-slate-900 focus:ring-slate-900"
                      />
                      <label htmlFor={`dep-${m.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                        {m.title}
                      </label>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddingMilestone(false)}>Cancel</Button>
            <Button onClick={handleSaveMilestone}>Save Milestone</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
