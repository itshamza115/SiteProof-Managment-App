'use client';

import { toast } from 'sonner';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Plus, MapPin, Calendar, Clock, FolderKanban, MoreVertical, Trash2, ChevronRight, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useIsMobile } from '@/hooks/use-mobile';

interface Project {
  id: string;
  name: string;
  code: string;
  clientName: string;
  status: string;
  address: string;
  createdAt: string;
}

export default function ProjectsPage() {
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();
  const isMobile = useIsMobile();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectMilestones, setProjectMilestones] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [clientName, setClientName] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProjects = projects.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    if (!activeOrg) return;

    const fetchData = async () => {
      try {
        const q = query(collection(db, 'projects'), where('organizationId', '==', activeOrg.id), orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        const fetched = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
        setProjects(fetched);
        
        // Fetch all milestones for the org
        const mQ = query(collection(db, 'project_milestones'), where('organizationId', '==', activeOrg.id));
        const mSnap = await getDocs(mQ);
        const milestonesByProject: Record<string, any[]> = {};
        mSnap.docs.forEach(doc => {
          const data = doc.data();
          if (!milestonesByProject[data.projectId]) {
            milestonesByProject[data.projectId] = [];
          }
          milestonesByProject[data.projectId].push({ id: doc.id, ...data });
        });
        setProjectMilestones(milestonesByProject);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeOrg]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !user) return;
    setSubmitting(true);

    try {
      const newProject = {
        organizationId: activeOrg.id,
        name,
        code,
        clientName,
        address,
        status: 'active',
        description: '',
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'projects'), newProject);
      
      // Log timeline event
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId: docRef.id,
        eventType: 'project_created',
        entityType: 'project',
        entityId: docRef.id,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Project Created',
        summary: `Project ${name} was created.`
      });

      setProjects([{ id: docRef.id, ...newProject }, ...projects]);
      setIsCreating(false);
      // Reset form
      setName(''); setCode(''); setClientName(''); setAddress('');
    } catch (error) {
      console.error("Error creating project:", error);
      toast.error("Failed to create project.");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDeleteProject = async () => {
    if (!projectToDelete) return;
    try {
      await deleteDoc(doc(db, 'projects', projectToDelete));
      setProjects(projects.filter(p => p.id !== projectToDelete));
      setOpenMenuId(null);
      setProjectToDelete(null);
    } catch (error) {
      console.error("Error deleting project:", error);
      toast.error("Failed to delete project.");
    }
  };

  const handleDeleteProject = (e: React.MouseEvent, projectId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setProjectToDelete(projectId);
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-slate-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (isCreating) {
    return (
      <div className={`${isMobile ? 'px-1 pb-24' : 'max-w-2xl mx-auto'} space-y-6`}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`${isMobile ? 'text-xl' : 'text-3xl'} font-bold tracking-tight`}>New Project</h1>
            {!isMobile && <p className="text-slate-500">Create a new site or project workspace.</p>}
          </div>
          <Button variant="outline" onClick={() => setIsCreating(false)} className={isMobile ? 'h-9 rounded-full' : ''}>Cancel</Button>
        </div>

        <Card className={isMobile ? 'border-0 shadow-none bg-transparent' : ''}>
          <form onSubmit={handleCreateProject}>
            <CardContent className={`space-y-4 ${isMobile ? 'px-0 pt-0' : 'pt-6'}`}>
              <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-4`}>
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-bold text-slate-700">Project Name</Label>
                  <Input 
                    id="name" 
                    value={name} 
                    onChange={(e) => setName(e.target.value)} 
                    required 
                    placeholder="e.g. 123 Main St Renovation" 
                    className={isMobile ? 'h-11 rounded-xl text-base' : ''}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code" className="text-sm font-bold text-slate-700">Project Code / Ref</Label>
                  <Input 
                    id="code" 
                    value={code} 
                    onChange={(e) => setCode(e.target.value)} 
                    required 
                    placeholder="e.g. PRJ-001" 
                    className={isMobile ? 'h-11 rounded-xl text-base' : ''}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientName" className="text-sm font-bold text-slate-700">Client Name</Label>
                <Input 
                  id="clientName" 
                  value={clientName} 
                  onChange={(e) => setClientName(e.target.value)} 
                  required 
                  placeholder="e.g. Acme Corp" 
                  className={isMobile ? 'h-11 rounded-xl text-base' : ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address" className="text-sm font-bold text-slate-700">Site Address</Label>
                <Input 
                  id="address" 
                  value={address} 
                  onChange={(e) => setAddress(e.target.value)} 
                  required 
                  placeholder="Full site address" 
                  className={isMobile ? 'h-11 rounded-xl text-base' : ''}
                />
              </div>
            </CardContent>
            {isMobile ? (
              <div className="fixed bottom-20 left-0 right-0 p-4 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent z-20">
                <Button 
                  type="submit" 
                  disabled={submitting} 
                  className="w-full h-12 rounded-2xl text-lg font-bold shadow-lg shadow-blue-200 bg-blue-600 hover:bg-blue-700"
                >
                  {submitting ? 'Creating...' : 'Create Project'}
                </Button>
              </div>
            ) : (
              <CardFooter className="flex justify-end border-t p-6">
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Project'}
                </Button>
              </CardFooter>
            )}
          </form>
        </Card>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div className="space-y-6 px-1">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Projects</h1>
          <p className="text-sm font-medium text-slate-500">Manage your active sites.</p>
        </div>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
          <Input 
            placeholder="Search projects..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-12 pl-12 rounded-2xl bg-white border-slate-100 shadow-sm text-base"
          />
        </div>

        {filteredProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-20 w-20 rounded-3xl bg-slate-100 flex items-center justify-center mb-4">
              <FolderKanban className="h-10 w-10 text-slate-300" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">No projects found</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-[200px] mx-auto">
              {searchQuery ? "Try a different search term." : "Create your first project to get started."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredProjects.map((project) => (
              <button
                key={project.id}
                onClick={() => router.push(`/projects/${project.id}`)}
                className="w-full bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4 active:bg-slate-50 transition-colors text-left"
              >
                <div className="h-12 w-12 rounded-2xl bg-blue-50 flex items-center justify-center shrink-0">
                  <FolderKanban className="h-6 w-6 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">{project.code}</span>
                    <div className={`h-1.5 w-1.5 rounded-full ${project.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 truncate">{project.name}</h3>
                  <p className="text-xs font-medium text-slate-500 truncate">{project.clientName}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-300" />
              </button>
            ))}
          </div>
        )}

        {/* Floating Action Button */}
        {(activeOrg?.userRole === 'admin' || activeOrg?.userRole === 'pm' || activeOrg?.ownerId === user?.uid) && (
          <button
            onClick={() => setIsCreating(true)}
            className="fixed bottom-24 right-6 h-14 w-14 rounded-full bg-blue-600 text-white shadow-xl shadow-blue-200 flex items-center justify-center active:scale-90 transition-transform z-30"
          >
            <Plus className="h-7 w-7" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
          <p className="text-slate-500">Manage your active sites and projects.</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Input 
            placeholder="Search projects..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-64"
          />
          {(activeOrg?.userRole === 'admin' || activeOrg?.userRole === 'pm' || activeOrg?.ownerId === user?.uid) && (
            <Button onClick={() => setIsCreating(true)}>
              <Plus className="mr-2 h-4 w-4" /> New Project
            </Button>
          )}
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <FolderKanban className="h-12 w-12 text-slate-300 mb-4" />
          <CardTitle className="mb-2">No projects yet</CardTitle>
          <CardDescription className="mb-6">
            {searchQuery ? "No projects match your search." : "Create your first project to start logging site activity."}
          </CardDescription>
          {!searchQuery && (activeOrg?.userRole === 'admin' || activeOrg?.userRole === 'pm' || activeOrg?.ownerId === user?.uid) && (
            <Button onClick={() => setIsCreating(true)}>Create Project</Button>
          )}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <div 
              key={project.id} 
              onClick={() => router.push(`/projects/${project.id}`)}
              className="block h-full"
            >
              <Card className="hover:border-slate-300 transition-colors cursor-pointer h-full flex flex-col relative">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <Badge variant={project.status === 'active' ? 'success' : 'secondary'} className="mb-2">
                      {project.status.toUpperCase()}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">{project.code}</span>
                      {(activeOrg?.userRole === 'admin' || activeOrg?.userRole === 'pm' || activeOrg?.ownerId === user?.uid) && (
                        <div className="relative">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setOpenMenuId(openMenuId === project.id ? null : project.id);
                            }}
                          >
                            <MoreVertical className="h-4 w-4 text-slate-400 hover:text-slate-900" />
                          </Button>
                          {openMenuId === project.id && (
                            <>
                              <div className="fixed inset-0 z-10" onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); }}></div>
                              <div className="absolute right-0 mt-1 w-40 bg-white rounded-md shadow-lg border border-slate-200 z-20">
                                <div className="py-1">
                                  <button
                                    onClick={(e) => handleDeleteProject(e, project.id)}
                                    className="flex w-full items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <CardTitle className="text-lg">{project.name}</CardTitle>
                  <CardDescription>{project.clientName}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <div className="flex items-start text-sm text-slate-500 mb-4">
                    <MapPin className="mr-2 h-4 w-4 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{project.address}</span>
                  </div>
                  
                  {/* Milestone Progress */}
                  <div className="mt-auto">
                    {projectMilestones[project.id] && projectMilestones[project.id].length > 0 ? (
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-medium text-slate-500">Schedule Progress</span>
                          <span className="text-xs font-medium text-slate-700">
                            {Math.round(projectMilestones[project.id].reduce((acc, m) => acc + (m.completionPercent || 0), 0) / projectMilestones[project.id].length)}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5">
                          <div 
                            className="bg-blue-600 h-1.5 rounded-full" 
                            style={{ width: `${Math.round(projectMilestones[project.id].reduce((acc, m) => acc + (m.completionPercent || 0), 0) / projectMilestones[project.id].length)}%` }}
                          ></div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 italic">No schedule set</div>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="pt-0 text-xs text-slate-400 border-t p-4 mt-auto flex items-center">
                  <Calendar className="mr-2 h-3 w-3" />
                  Created {format(new Date(project.createdAt), 'MMM d, yyyy')}
                </CardFooter>
              </Card>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={!!projectToDelete}
        title="Delete Project"
        description="Are you sure you want to delete this project? This action cannot be undone."
        onConfirm={confirmDeleteProject}
        onCancel={() => setProjectToDelete(null)}
        confirmText="Delete"
      />
    </div>
  );
}
