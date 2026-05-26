'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { collection, addDoc, doc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ArrowLeft, Plus, Trash2, Sparkles, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { COMPLIANCE_TEMPLATES, ChecklistItemTemplate, ChecklistCategory } from '@/lib/compliance-templates';

export default function NewChecklistPage() {
  const params = useParams();
  const projectId = params.id as string;
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [items, setItems] = useState<ChecklistItemTemplate[]>([]);
  
  const [aiWorkDescription, setAiWorkDescription] = useState('');
  const [generatingAiChecklist, setGeneratingAiChecklist] = useState(false);

  const handleGenerateAiChecklist = async () => {
    if (!aiWorkDescription.trim()) {
      toast.error('Please describe the work activity first.');
      return;
    }

    setGeneratingAiChecklist(true);
    try {
      const response = await fetch('/api/ai/generate-checklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workDescription: aiWorkDescription }),
      });

      if (!response.ok) throw new Error('Failed to generate checklist');

      const data = await response.json();
      
      if (data.items && Array.isArray(data.items)) {
        setItems(prev => [...prev, ...data.items]);
        if (!title) {
          setTitle(`Safety Checklist: ${aiWorkDescription}`);
        }
        toast.success('AI checklist generated successfully!');
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error('Error generating AI checklist:', error);
      toast.error('AI feature unavailable, please try again');
    } finally {
      setGeneratingAiChecklist(false);
    }
  };

  const handleTemplateSelect = (templateId: string) => {
    if (templateId === 'blank') {
      setTitle('');
      setItems([]);
      return;
    }
    
    const template = COMPLIANCE_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      setTitle(template.title);
      setItems([...template.items]);
    }
  };

  const addItem = () => {
    setItems([...items, { question: '', required: true, category: 'Safety' }]);
  };

  const removeItem = (index: number) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const updateItem = (index: number, field: keyof ChecklistItemTemplate, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !user || !projectId) return;
    if (!title.trim()) {
      toast.error('Please provide a checklist title.');
      return;
    }
    if (items.length === 0) {
      toast.error('Please add at least one item to the checklist.');
      return;
    }
    
    // Validate items
    for (const item of items) {
      if (!item.question.trim()) {
        toast.error('All items must have a question.');
        return;
      }
    }

    setLoading(true);

    try {
      // 1. Create the checklist document
      const checklistData = {
        organizationId: activeOrg.id,
        projectId,
        title,
        status: 'pending',
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
      };

      const checklistRef = await addDoc(collection(db, 'compliance_checklists'), checklistData);

      // 2. Use a batch to write all items to the subcollection
      const batch = writeBatch(db);
      
      items.forEach((item) => {
        const itemRef = doc(collection(db, `compliance_checklists/${checklistRef.id}/items`));
        batch.set(itemRef, {
          question: item.question,
          required: item.required,
          category: item.category,
          response: null,
          notes: ''
        });
      });

      await batch.commit();

      // 3. Log timeline event
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId,
        eventType: 'compliance_created',
        entityType: 'compliance_checklist',
        entityId: checklistRef.id,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Checklist Created',
        summary: `Compliance checklist "${title}" was created with ${items.length} items.`
      });

      toast.success('Checklist created successfully.');
      router.push(`/projects/${projectId}`);
    } catch (error) {
      console.error("Error creating checklist:", error);
      toast.error("Failed to create checklist.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${projectId}`}>
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Checklist</h1>
          <p className="text-slate-500">Create a new compliance or safety checklist.</p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit}>
          <CardHeader>
            <CardTitle>Checklist Details</CardTitle>
            <CardDescription>Start from a template or build a custom checklist.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Template</Label>
              <Select onValueChange={handleTemplateSelect} defaultValue="blank">
                <SelectTrigger>
                  <SelectValue placeholder="Select a template" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blank">Blank Checklist</SelectItem>
                  {COMPLIANCE_TEMPLATES.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Checklist Title</Label>
              <Input 
                id="title" 
                value={title} 
                onChange={(e) => setTitle(e.target.value)} 
                placeholder="e.g. Weekly Scaffold Inspection" 
                required 
              />
            </div>

            <div className="rounded-md border border-blue-200 bg-blue-50/50 p-4 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-blue-900">AI Checklist Generator</h3>
              </div>
              <p className="text-xs text-blue-700">
                Describe the work activity and let AI generate a CDM 2015 compliant safety checklist for you.
              </p>
              <div className="flex gap-2">
                <Input 
                  value={aiWorkDescription}
                  onChange={(e) => setAiWorkDescription(e.target.value)}
                  placeholder="e.g. Installing steel beams on the 3rd floor"
                  className="bg-white"
                  disabled={generatingAiChecklist}
                />
                <Button 
                  type="button" 
                  onClick={handleGenerateAiChecklist}
                  disabled={generatingAiChecklist || !aiWorkDescription.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
                >
                  {generatingAiChecklist ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="pt-4 border-t space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Checklist Items ({items.length})</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <Plus className="h-4 w-4 mr-2" /> Add Item
                </Button>
              </div>

              {items.length === 0 ? (
                <div className="text-center py-8 text-slate-500 border rounded-md border-dashed bg-slate-50">
                  <p>No items added yet. Select a template or add items manually.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item, index) => (
                    <div key={index} className="flex gap-3 items-start p-4 border rounded-md bg-white">
                      <div className="flex-1 space-y-4">
                        <div className="space-y-2">
                          <Label>Question</Label>
                          <Input 
                            value={item.question} 
                            onChange={(e) => updateItem(index, 'question', e.target.value)} 
                            placeholder="What needs to be checked?" 
                            required
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-4">
                          <div className="space-y-2 flex-1">
                            <Label>Category</Label>
                            <Select 
                              value={item.category} 
                              onValueChange={(val) => updateItem(index, 'category', val as ChecklistCategory)}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Safety">Safety</SelectItem>
                                <SelectItem value="Environment">Environment</SelectItem>
                                <SelectItem value="Equipment">Equipment</SelectItem>
                                <SelectItem value="Documentation">Documentation</SelectItem>
                                <SelectItem value="Personnel">Personnel</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex items-center space-x-2 pt-8">
                            <Switch 
                              id={`required-${index}`} 
                              checked={item.required} 
                              onCheckedChange={(checked) => updateItem(index, 'required', checked)} 
                            />
                            <Label htmlFor={`required-${index}`}>Required</Label>
                          </div>
                        </div>
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="text-red-500 hover:text-red-700 hover:bg-red-50" onClick={() => removeItem(index)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-2 border-t pt-6">
            <Link href={`/projects/${projectId}`}>
              <Button type="button" variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" disabled={loading || items.length === 0}>
              {loading ? 'Saving...' : 'Create Checklist'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
