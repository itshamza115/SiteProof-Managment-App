'use client';

import { toast } from 'sonner';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { addDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrgStore } from '@/store/use-org-store';
import { useAuthStore } from '@/store/use-auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Sparkles, Loader2, AlertTriangle, ShieldAlert, Info, Camera, X, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useIsMobile } from '@/hooks/use-mobile';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';

export default function NewIssuePage() {
  const params = useParams();
  const projectId = params.id as string;
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();
  const isMobile = useIsMobile();

  const [loading, setLoading] = useState(false);
  const [assessingRisk, setAssessingRisk] = useState(false);
  const [aiRiskAssessment, setAiRiskAssessment] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    severity: 'medium',
    issueType: 'Quality',
    locationText: '',
    status: 'open',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.id]: e.target.value });
  };

  const handleSeveritySelect = (severity: string) => {
    setFormData(prev => ({ ...prev, severity }));
  };

  const handleTypeSelect = (issueType: string) => {
    setFormData(prev => ({ ...prev, issueType }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeOrg || !projectId) return;

    setUploading(true);
    try {
      const filename = `${Date.now()}-${file.name}`;
      const storageRef = ref(storage, `issue-photos/${activeOrg.id}/${projectId}/${filename}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setPhotoUrl(url);
      toast.success('Photo uploaded successfully');
    } catch (error) {
      console.error('Error uploading photo:', error);
      toast.error('Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const handleAssessRisk = async () => {
    if (!formData.title || !formData.description) {
      toast.error('Please provide a title and description before assessing risk.');
      return;
    }

    setAssessingRisk(true);
    try {
      const response = await fetch('/api/ai/risk-assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error('Failed to assess risk');

      const data = await response.json();
      setAiRiskAssessment(data);
      toast.success('Risk assessment complete');
    } catch (error) {
      console.error('Error assessing risk:', error);
      toast.error('AI feature unavailable, please try again');
    } finally {
      setAssessingRisk(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !user || !projectId) return;
    setLoading(true);

    try {
      const issueData = {
        organizationId: activeOrg.id,
        projectId,
        ...formData,
        photoUrl,
        aiRiskAssessment: aiRiskAssessment ? JSON.stringify(aiRiskAssessment) : null,
        reportedBy: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'issues'), issueData);

      // Log timeline event
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId,
        eventType: 'issue_created',
        entityType: 'issue',
        entityId: docRef.id,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Issue Reported',
        summary: `Issue "${formData.title}" was logged with ${formData.severity} severity.`
      });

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
            title: 'New Issue Reported',
            message: `A new ${formData.severity} severity issue "${formData.title}" was reported.`,
            read: false,
            createdAt: new Date().toISOString()
          }));
          
        await Promise.all(notifications);
      } catch (notifError) {
        console.error("Failed to send notifications:", notifError);
      }

      router.push(`/projects/${projectId}`);
    } catch (error) {
      console.error("Error creating issue:", error);
      toast.error("Failed to report issue.");
    } finally {
      setLoading(false);
    }
  };

  const severityOptions = [
    { id: 'low', label: 'Low', color: 'bg-blue-500', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    { id: 'medium', label: 'Medium', color: 'bg-yellow-500', bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
    { id: 'high', label: 'High', color: 'bg-orange-500', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
    { id: 'critical', label: 'Critical', color: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  ];

  const issueTypes = ['Health & Safety', 'Quality', 'Delay', 'Damage', 'Other'];

  if (isMobile) {
    return (
      <div className="flex flex-col min-h-full pb-24">
        <div className="flex items-center gap-3 mb-6">
          <Link href={`/projects/${projectId}`}>
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full bg-white shadow-sm border border-slate-100">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Report Issue</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-bold text-slate-700">Severity Level</Label>
                <div className="grid grid-cols-4 gap-2">
                  {severityOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSeveritySelect(opt.id)}
                      className={`flex flex-col items-center justify-center h-16 rounded-xl border-2 transition-all ${
                        formData.severity === opt.id 
                          ? `${opt.border} ${opt.bg}` 
                          : 'border-slate-100 bg-white'
                      }`}
                    >
                      <div className={`h-3 w-3 rounded-full mb-1 ${opt.color}`} />
                      <span className={`text-[10px] font-bold uppercase ${formData.severity === opt.id ? opt.text : 'text-slate-400'}`}>
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-bold text-slate-700">Issue Type</Label>
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                  {issueTypes.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleTypeSelect(type)}
                      className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border-2 transition-all ${
                        formData.issueType === type 
                          ? 'border-blue-500 bg-blue-50 text-blue-700' 
                          : 'border-slate-100 bg-white text-slate-500'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-sm font-bold text-slate-700">Issue Title</Label>
                <Input 
                  id="title" 
                  value={formData.title} 
                  onChange={handleChange} 
                  required 
                  placeholder="What's the problem?" 
                  className="h-12 rounded-xl text-base"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-bold text-slate-700">Description</Label>
                <textarea 
                  id="description" 
                  className="flex min-h-[100px] w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  value={formData.description} 
                  onChange={handleChange} 
                  required 
                  placeholder="Describe the issue in detail..." 
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="locationText" className="text-sm font-bold text-slate-700">Location on Site</Label>
                <Input 
                  id="locationText" 
                  value={formData.locationText} 
                  onChange={handleChange} 
                  placeholder="e.g. 2nd Floor, Room 204" 
                  className="h-12 rounded-xl text-base"
                />
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <Label className="text-sm font-bold text-slate-700">Evidence / Photo</Label>
              <div className="flex items-center gap-4">
                {photoUrl ? (
                  <div className="relative h-24 w-24 rounded-xl overflow-hidden border-2 border-blue-500">
                    <img src={photoUrl} alt="Evidence" className="h-full w-full object-cover" />
                    <button 
                      type="button"
                      onClick={() => setPhotoUrl(null)}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-24 w-24 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer">
                    <Camera className="h-8 w-8 text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-500 mt-1 uppercase">Take Photo</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      capture="environment" 
                      className="hidden" 
                      onChange={handlePhotoUpload}
                      disabled={uploading}
                    />
                  </label>
                )}
                {uploading && (
                  <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading...
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sticky Submit Button */}
          <div className="fixed bottom-20 left-0 right-0 p-4 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent z-20">
            <Button 
              type="submit" 
              disabled={loading || uploading} 
              className={`w-full h-14 rounded-2xl text-lg font-bold shadow-lg ${
                formData.severity === 'critical' 
                  ? 'bg-red-600 hover:bg-red-700 shadow-red-200' 
                  : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Issue'
              )}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${projectId}`}>
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Report Issue</h1>
          <p className="text-slate-500">Log damage, defects, delays, or safety concerns.</p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit}>
          <CardHeader>
            <CardTitle>Issue Details</CardTitle>
            <CardDescription>Provide clear information to help resolve the problem quickly.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Issue Title</Label>
              <Input id="title" value={formData.title} onChange={handleChange} required placeholder="e.g. Water leak in main lobby" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <textarea 
                id="description" 
                className="flex min-h-[100px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={formData.description} 
                onChange={handleChange} 
                required 
                placeholder="Describe what happened, what is damaged, or what the delay is..." 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="severity">Severity</Label>
                <select 
                  id="severity" 
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                  value={formData.severity}
                  onChange={handleChange}
                >
                  <option value="low">Low - Minor issue</option>
                  <option value="medium">Medium - Needs attention</option>
                  <option value="high">High - Blocking work</option>
                  <option value="critical">Critical - Safety risk / Stop work</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="locationText">Location on Site</Label>
                <Input id="locationText" value={formData.locationText} onChange={handleChange} placeholder="e.g. 2nd Floor, Room 204" />
              </div>
            </div>

            <div className="space-y-4 border-t pt-6">
              <div className="flex justify-between items-center">
                <Label className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-orange-500" />
                  AI Risk Assessment
                </Label>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm" 
                  onClick={handleAssessRisk}
                  disabled={assessingRisk || !formData.title || !formData.description}
                  className="h-8 text-xs"
                >
                  {assessingRisk ? (
                    <>
                      <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                      Assessing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3 mr-2" />
                      Assess Risk
                    </>
                  )}
                </Button>
              </div>

              {aiRiskAssessment ? (
                <div className="rounded-md border border-orange-200 bg-orange-50 p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-semibold text-orange-900">
                        Risk Level: {aiRiskAssessment.riskLevel}
                      </h4>
                      <p className="text-xs text-orange-800 mt-1">
                        {aiRiskAssessment.riddorNote}
                      </p>
                    </div>
                  </div>
                  
                  <div className="pt-2 border-t border-orange-200">
                    <h5 className="text-xs font-semibold text-orange-900 mb-2">Immediate Actions Recommended:</h5>
                    <ul className="list-disc pl-5 space-y-1">
                      {aiRiskAssessment.immediateActions?.map((action: string, i: number) => (
                        <li key={i} className="text-xs text-orange-800">{action}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-4 flex items-center gap-3 text-slate-500 text-sm">
                  <Info className="h-4 w-4" />
                  <p>Click &apos;Assess Risk&apos; to get an AI evaluation of this issue based on UK CDM 2015 regulations.</p>
                </div>
              )}
            </div>

          </CardContent>
          <CardFooter className="flex justify-end border-t p-6">
            <Button type="submit" disabled={loading} variant={formData.severity === 'critical' ? 'destructive' : 'default'}>
              {loading ? 'Submitting...' : 'Submit Issue'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
