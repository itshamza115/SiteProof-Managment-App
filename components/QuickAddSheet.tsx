'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOrgStore } from '@/store/use-org-store';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { FileText, AlertTriangle, Package, ClipboardList, X, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface Project {
  id: string;
  name: string;
  status: string;
}

interface QuickAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function QuickAddSheet({ isOpen, onClose }: QuickAddSheetProps) {
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && activeOrg) {
      fetchProjects();
    } else {
      setSelectedProject(null);
    }
  }, [isOpen, activeOrg]);

  const fetchProjects = async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const q = query(
        collection(db, 'projects'),
        where('organizationId', '==', activeOrg.id),
        where('status', '==', 'active')
      );
      const snapshot = await getDocs(q);
      const projectData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Project[];
      setProjects(projectData);
      
      // If only one project, select it automatically
      if (projectData.length === 1) {
        setSelectedProject(projectData[0]);
      }
    } catch (error) {
      console.error('Error fetching projects:', error);
      toast.error('Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = (path: string) => {
    if (!selectedProject) return;
    router.push(`/projects/${selectedProject.id}/${path}`);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300" 
        onClick={onClose}
      />
      
      {/* Sheet */}
      <div 
        className={`relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl transform transition-transform duration-300 ease-out pb-safe-bottom ${
          isOpen ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        {/* Drag Handle */}
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-12 h-1.5 bg-slate-200 rounded-full" />
        </div>

        <div className="px-6 pb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-slate-900">
              {!selectedProject ? 'Select Project' : 'Quick Actions'}
            </h2>
            <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
              <X className="h-5 w-5" />
            </Button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
              <p className="mt-4 text-slate-500 font-medium">Loading projects...</p>
            </div>
          ) : !selectedProject ? (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
              {projects.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-slate-500">No active projects found.</p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => {
                      router.push('/projects/new');
                      onClose();
                    }}
                  >
                    Create a Project
                  </Button>
                </div>
              ) : (
                projects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => setSelectedProject(project)}
                    className="w-full flex items-center justify-between p-5 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-100 transition-colors text-left"
                  >
                    <span className="font-semibold text-slate-800">{project.name}</span>
                    <ChevronRight className="h-5 w-5 text-slate-400" />
                  </button>
                ))
              )}
            </div>
          ) : (
            <div>
              <div className="mb-6 p-3 bg-slate-50 rounded-xl flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Project</span>
                  <span className="font-bold text-slate-900">{selectedProject.name}</span>
                </div>
                {projects.length > 1 && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setSelectedProject(null)}
                    className="text-blue-600 font-semibold"
                  >
                    Change
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleAction('logs/new')}
                  className="flex flex-col items-center justify-center p-4 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-2xl border border-blue-100 transition-all min-h-[100px]"
                >
                  <FileText className="h-7 w-7 mb-2" />
                  <span className="text-xs font-bold text-center leading-tight">Log Today&apos;s Work</span>
                </button>
                
                <button
                  onClick={() => handleAction('issues/new')}
                  className="flex flex-col items-center justify-center p-4 bg-orange-50 hover:bg-orange-100 text-orange-700 rounded-2xl border border-orange-100 transition-all min-h-[100px]"
                >
                  <AlertTriangle className="h-7 w-7 mb-2" />
                  <span className="text-xs font-bold text-center leading-tight">Report Issue</span>
                </button>
                
                <button
                  onClick={() => handleAction('deliveries/new')}
                  className="flex flex-col items-center justify-center p-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-2xl border border-emerald-100 transition-all min-h-[100px]"
                >
                  <Package className="h-7 w-7 mb-2" />
                  <span className="text-xs font-bold text-center leading-tight">Record Delivery</span>
                </button>
                
                <button
                  onClick={() => handleAction('compliance/new')}
                  className="flex flex-col items-center justify-center p-4 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-2xl border border-purple-100 transition-all min-h-[100px]"
                >
                  <ClipboardList className="h-7 w-7 mb-2" />
                  <span className="text-xs font-bold text-center leading-tight">Safety Checklist</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
