'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

export default function BlueprintsPage() {
  const { id: projectId } = useParams() as { id: string };
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user, profile } = useAuthStore();
  
  const [blueprints, setBlueprints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!activeOrg || !projectId) return;

    const fetchBlueprints = async () => {
      try {
        const q = query(collection(db, 'blueprints'), where('projectId', '==', projectId));
        const snap = await getDocs(q);
        setBlueprints(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (error) {
        console.error("Error fetching blueprints:", error);
        toast.error("Failed to load blueprints");
      } finally {
        setLoading(false);
      }
    };

    fetchBlueprints();
  }, [activeOrg, projectId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeOrg || !user || !profile || !newName) {
      if (!newName) toast.error("Please enter a name for the blueprint first.");
      return;
    }

    setUploading(true);
    try {
      const storageRef = ref(storage, `organizations/${activeOrg.id}/projects/${projectId}/blueprints/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);

      const docData = {
        organizationId: activeOrg.id,
        projectId,
        name: newName,
        imageUrl: url,
        uploadedBy: user.uid,
        uploaderName: profile.fullName || user.email,
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'blueprints'), docData);
      setBlueprints([{ id: docRef.id, ...docData }, ...blueprints]);
      setIsAdding(false);
      setNewName('');
      toast.success("Blueprint uploaded successfully");
    } catch (error) {
      console.error("Error uploading blueprint:", error);
      toast.error("Failed to upload blueprint");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this blueprint? All associated pins will also be lost.")) return;
    try {
      await deleteDoc(doc(db, 'blueprints', id));
      setBlueprints(blueprints.filter(b => b.id !== id));
      toast.success("Blueprint deleted");
    } catch (error) {
      console.error("Error deleting blueprint:", error);
      toast.error("Failed to delete blueprint");
    }
  };

  if (loading) return <div className="p-8 text-center">Loading blueprints...</div>;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${projectId}`}>
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Blueprints & Site Plans</h1>
          <p className="text-slate-500">View and markup project blueprints.</p>
        </div>
      </div>

      {activeOrg?.role !== 'client' && (
        <div className="flex justify-end">
          <Button onClick={() => setIsAdding(!isAdding)}>
            {isAdding ? 'Cancel' : <><Plus className="mr-2 h-4 w-4" /> Add Blueprint</>}
          </Button>
        </div>
      )}

      {isAdding && (
        <Card>
          <CardHeader>
            <CardTitle>Upload New Blueprint</CardTitle>
            <CardDescription>Upload an image file (PNG, JPG) of the blueprint or site plan.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Blueprint Name</Label>
              <Input 
                placeholder="e.g. Ground Floor Plan" 
                value={newName} 
                onChange={(e) => setNewName(e.target.value)} 
              />
            </div>
            <div className="space-y-2">
              <Label>File</Label>
              <div className="flex items-center gap-4">
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef} 
                  onChange={handleUpload} 
                />
                <Button 
                  variant="outline" 
                  onClick={() => fileInputRef.current?.click()} 
                  disabled={uploading || !newName}
                >
                  <Upload className="mr-2 h-4 w-4" /> {uploading ? 'Uploading...' : 'Select Image'}
                </Button>
                {!newName && <span className="text-sm text-amber-600">Enter a name first</span>}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {blueprints.length === 0 ? (
          <div className="col-span-full text-center py-12 text-slate-500 border-2 border-dashed rounded-lg">
            <ImageIcon className="h-12 w-12 mx-auto text-slate-300 mb-3" />
            <p>No blueprints uploaded yet.</p>
          </div>
        ) : (
          blueprints.map(bp => (
            <Card key={bp.id} className="overflow-hidden group">
              <div className="aspect-video bg-slate-100 relative border-b">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bp.imageUrl} alt={bp.name} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <Link href={`/projects/${projectId}/blueprints/${bp.id}`}>
                    <Button variant="secondary" size="sm">View & Markup</Button>
                  </Link>
                </div>
              </div>
              <CardContent className="p-4 flex justify-between items-center">
                <div>
                  <h3 className="font-semibold truncate" title={bp.name}>{bp.name}</h3>
                  <p className="text-xs text-slate-500">Added by {bp.uploaderName}</p>
                </div>
                {activeOrg?.role !== 'client' && (
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(bp.id)} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
