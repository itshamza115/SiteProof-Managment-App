'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, MapPin, Trash2, Info, AlertTriangle, CheckSquare } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

export default function BlueprintMarkupPage() {
  const { id: projectId, blueprintId } = useParams() as { id: string, blueprintId: string };
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user, profile } = useAuthStore();
  
  const [blueprint, setBlueprint] = useState<any>(null);
  const [pins, setPins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isAddingPin, setIsAddingPin] = useState(false);
  const [newPinCoords, setNewPinCoords] = useState({ x: 0, y: 0 });
  const [newPinData, setNewPinData] = useState({ title: '', type: 'info' });
  
  const [selectedPin, setSelectedPin] = useState<any>(null);
  
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!activeOrg || !projectId || !blueprintId) return;

    const fetchData = async () => {
      try {
        // Fetch blueprint
        const bpDoc = await getDoc(doc(db, 'blueprints', blueprintId));
        if (bpDoc.exists()) {
          setBlueprint({ id: bpDoc.id, ...bpDoc.data() });
        } else {
          toast.error("Blueprint not found");
          router.push(`/projects/${projectId}/blueprints`);
          return;
        }

        // Fetch pins
        const q = query(collection(db, 'blueprint_pins'), where('blueprintId', '==', blueprintId));
        const snap = await getDocs(q);
        setPins(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (error) {
        console.error("Error fetching data:", error);
        toast.error("Failed to load blueprint data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeOrg, projectId, blueprintId, router]);

  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (activeOrg?.role === 'client') return; // Clients can't add pins
    if (!imageRef.current) return;

    const rect = imageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    setNewPinCoords({ x, y });
    setIsAddingPin(true);
    setSelectedPin(null);
  };

  const handleSavePin = async () => {
    if (!newPinData.title) {
      toast.error("Please enter a title for the pin");
      return;
    }

    try {
      const docData = {
        organizationId: activeOrg?.id,
        projectId,
        blueprintId,
        x: newPinCoords.x,
        y: newPinCoords.y,
        title: newPinData.title,
        type: newPinData.type,
        createdBy: user?.uid,
        creatorName: profile?.fullName || user?.email,
        createdAt: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, 'blueprint_pins'), docData);
      setPins([...pins, { id: docRef.id, ...docData }]);
      setIsAddingPin(false);
      setNewPinData({ title: '', type: 'info' });
      toast.success("Pin added");
    } catch (error) {
      console.error("Error adding pin:", error);
      toast.error("Failed to add pin");
    }
  };

  const handleDeletePin = async (id: string) => {
    if (!confirm("Delete this pin?")) return;
    try {
      await deleteDoc(doc(db, 'blueprint_pins', id));
      setPins(pins.filter(p => p.id !== id));
      setSelectedPin(null);
      toast.success("Pin deleted");
    } catch (error) {
      console.error("Error deleting pin:", error);
      toast.error("Failed to delete pin");
    }
  };

  const getPinIcon = (type: string) => {
    switch (type) {
      case 'issue': return <AlertTriangle className="h-5 w-5 text-red-500 fill-red-100" />;
      case 'task': return <CheckSquare className="h-5 w-5 text-blue-500 fill-blue-100" />;
      default: return <Info className="h-5 w-5 text-amber-500 fill-amber-100" />;
    }
  };

  if (loading) return <div className="p-8 text-center">Loading blueprint...</div>;
  if (!blueprint) return null;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${projectId}`}>
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{blueprint.name}</h1>
          <p className="text-slate-500">Click on the blueprint to drop a pin.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          <Card className="overflow-hidden">
            <div className="relative bg-slate-100 border-b overflow-auto" style={{ minHeight: '60vh' }}>
              <div className="relative inline-block min-w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  ref={imageRef}
                  src={blueprint.imageUrl} 
                  alt={blueprint.name} 
                  className="max-w-none w-full h-auto cursor-crosshair"
                  onClick={handleImageClick}
                />
                
                {/* Render existing pins */}
                {pins.map(pin => (
                  <div 
                    key={pin.id}
                    className="absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer hover:scale-110 transition-transform z-10"
                    style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPin(pin);
                      setIsAddingPin(false);
                    }}
                  >
                    {getPinIcon(pin.type)}
                  </div>
                ))}

                {/* Render new pin being added */}
                {isAddingPin && (
                  <div 
                    className="absolute transform -translate-x-1/2 -translate-y-1/2 z-20 animate-bounce"
                    style={{ left: `${newPinCoords.x}%`, top: `${newPinCoords.y}%` }}
                  >
                    <MapPin className="h-6 w-6 text-indigo-600 fill-indigo-100" />
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {isAddingPin && (
            <Card>
              <CardHeader>
                <CardTitle>Add New Pin</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input 
                    placeholder="e.g. Broken pipe" 
                    value={newPinData.title} 
                    onChange={(e) => setNewPinData({...newPinData, title: e.target.value})} 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={newPinData.type} onValueChange={(val) => setNewPinData({...newPinData, type: val})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">Information</SelectItem>
                      <SelectItem value="issue">Issue</SelectItem>
                      <SelectItem value="task">Task</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-2 pt-2">
                  <Button onClick={handleSavePin} className="flex-1">Save Pin</Button>
                  <Button variant="outline" onClick={() => setIsAddingPin(false)}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {selectedPin && !isAddingPin && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  {getPinIcon(selectedPin.type)}
                  <CardTitle className="capitalize">{selectedPin.type}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="font-semibold text-lg">{selectedPin.title}</h3>
                  <p className="text-sm text-slate-500">Added by {selectedPin.creatorName}</p>
                </div>
                
                {activeOrg?.role !== 'client' && (
                  <div className="pt-4 border-t flex gap-2">
                    <Button variant="destructive" size="sm" onClick={() => handleDeletePin(selectedPin.id)} className="w-full">
                      <Trash2 className="mr-2 h-4 w-4" /> Delete Pin
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {!isAddingPin && !selectedPin && (
            <Card>
              <CardContent className="p-6 text-center text-slate-500">
                <MapPin className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                <p>Click on the blueprint to add a pin, or click an existing pin to view details.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
