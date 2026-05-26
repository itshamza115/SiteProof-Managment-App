'use client';

import { toast } from 'sonner';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function NewDeliveryPage() {
  const params = useParams();
  const projectId = params.id as string;
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    supplierName: '',
    itemSummary: '',
    quantityText: '',
    condition: 'good',
    notes: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.id]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !user || !projectId) return;
    setLoading(true);

    try {
      const deliveryData = {
        organizationId: activeOrg.id,
        projectId,
        ...formData,
        deliveryTime: new Date().toISOString(),
        receivedBy: user.uid,
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'deliveries'), deliveryData);

      // Log timeline event
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId,
        eventType: 'delivery_created',
        entityType: 'delivery',
        entityId: docRef.id,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Delivery Received',
        summary: `Received ${formData.quantityText} of ${formData.itemSummary} from ${formData.supplierName}.`
      });

      router.push(`/projects/${projectId}`);
    } catch (error) {
      console.error("Error logging delivery:", error);
      toast.error("Failed to log delivery.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${projectId}`}>
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Log Delivery</h1>
          <p className="text-slate-500">Record materials and equipment arriving on site.</p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit}>
          <CardHeader>
            <CardTitle>Delivery Details</CardTitle>
            <CardDescription>Document what arrived and its condition.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="supplierName">Supplier Name</Label>
                <Input id="supplierName" value={formData.supplierName} onChange={handleChange} required placeholder="e.g. BuildBase" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="condition">Condition on Arrival</Label>
                <select 
                  id="condition" 
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                  value={formData.condition}
                  onChange={handleChange}
                >
                  <option value="good">Good / Undamaged</option>
                  <option value="damaged">Damaged</option>
                  <option value="incomplete">Incomplete / Missing Items</option>
                  <option value="delayed">Delayed</option>
                  <option value="wrong_item">Wrong Item Delivered</option>
                  <option value="not_delivered">Not Delivered</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="itemSummary">Item Summary</Label>
              <Input id="itemSummary" value={formData.itemSummary} onChange={handleChange} required placeholder="e.g. Plasterboard, Screws, Timber" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="quantityText">Quantity</Label>
              <Input id="quantityText" value={formData.quantityText} onChange={handleChange} required placeholder="e.g. 50 sheets, 2 boxes" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes / Discrepancies</Label>
              <textarea 
                id="notes" 
                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={formData.notes} 
                onChange={handleChange} 
                placeholder="Any issues with the delivery?" 
              />
            </div>

          </CardContent>
          <CardFooter className="flex justify-end border-t p-6">
            <Button type="submit" disabled={loading} variant={formData.condition !== 'good' ? 'destructive' : 'default'}>
              {loading ? 'Logging...' : 'Log Delivery'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
