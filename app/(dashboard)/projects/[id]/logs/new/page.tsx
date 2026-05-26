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
import { Mic, ArrowLeft, CloudRain, Sparkles, Loader2, Sun, Cloud, CloudLightning, CloudFog, Snowflake, Plus, Minus } from 'lucide-react';
import Link from 'next/link';
import { useIsMobile } from '@/hooks/use-mobile';

export default function NewDailyLogPage() {
  const params = useParams();
  const projectId = params.id as string;
  const router = useRouter();
  const { activeOrg } = useOrgStore();
  const { user } = useAuthStore();
  const isMobile = useIsMobile();

  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [fetchingWeather, setFetchingWeather] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);

  const [formData, setFormData] = useState({
    logDate: new Date().toISOString().split('T')[0],
    weather: '',
    workforceCount: 0,
    workCompleted: '',
    issuesEncountered: '',
    materialsUsed: '',
    delays: '',
    safetyNotes: '',
    nextSteps: '',
    aiSummary: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.id === 'workforceCount' ? parseInt(e.target.value) || 0 : e.target.value;
    setFormData({ ...formData, [e.target.id]: value });
  };

  const handleWeatherSelect = (weather: string) => {
    setFormData(prev => ({ ...prev, weather }));
  };

  const handleWorkforceChange = (delta: number) => {
    setFormData(prev => ({ 
      ...prev, 
      workforceCount: Math.max(0, prev.workforceCount + delta) 
    }));
  };

  const handleFetchWeather = async () => {
    setFetchingWeather(true);
    // Simulate fetching weather based on project location
    setTimeout(() => {
      const weathers = ['Sunny', 'Cloudy', 'Rainy', 'Stormy', 'Foggy', 'Snowing'];
      const randomWeather = weathers[Math.floor(Math.random() * weathers.length)];
      setFormData(prev => ({ ...prev, weather: randomWeather }));
      setFetchingWeather(false);
    }, 1500);
  };

  const handleVoiceToText = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      toast.error('Speech recognition is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsRecording(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setFormData(prev => ({
        ...prev,
        workCompleted: prev.workCompleted + (prev.workCompleted ? ' ' : '') + transcript
      }));
      toast.info('Voice input - review before saving');
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsRecording(false);
      toast.error('Speech recognition failed.');
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.start();
  };

  const handleGenerateSummary = async () => {
    if (!formData.workCompleted) {
      toast.error('Please enter work completed before generating a summary.');
      return;
    }

    setGeneratingSummary(true);
    try {
      const response = await fetch('/api/ai/log-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error('Failed to generate summary');

      const data = await response.json();
      setFormData(prev => ({ ...prev, aiSummary: data.summary }));
      toast.success('AI summary generated successfully!');
    } catch (error) {
      console.error('Error generating summary:', error);
      toast.error('AI feature unavailable, please try again');
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !user || !projectId) return;
    setLoading(true);

    try {
      const logData = {
        organizationId: activeOrg.id,
        projectId,
        ...formData,
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'daily_logs'), logData);

      // Log timeline event
      await addDoc(collection(db, 'timeline_events'), {
        organizationId: activeOrg.id,
        projectId,
        eventType: 'log_created',
        entityType: 'daily_log',
        entityId: docRef.id,
        eventTime: new Date().toISOString(),
        actorId: user.uid,
        title: 'Daily Log Submitted',
        summary: `Log submitted for ${formData.logDate}.`
      });

      router.push(`/projects/${projectId}`);
    } catch (error) {
      console.error("Error creating log:", error);
      toast.error("Failed to create log.");
    } finally {
      setLoading(false);
    }
  };

  const weatherOptions = [
    { name: 'Sunny', icon: Sun, color: 'text-yellow-500', bg: 'bg-yellow-50' },
    { name: 'Cloudy', icon: Cloud, color: 'text-slate-500', bg: 'bg-slate-50' },
    { name: 'Rainy', icon: CloudRain, color: 'text-blue-500', bg: 'bg-blue-50' },
    { name: 'Stormy', icon: CloudLightning, color: 'text-purple-500', bg: 'bg-purple-50' },
    { name: 'Foggy', icon: CloudFog, color: 'text-slate-400', bg: 'bg-slate-100' },
    { name: 'Snowing', icon: Snowflake, color: 'text-cyan-400', bg: 'bg-cyan-50' },
  ];

  if (isMobile) {
    return (
      <div className="flex flex-col min-h-full pb-24">
        <div className="flex items-center gap-3 mb-6">
          <Link href={`/projects/${projectId}`}>
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full bg-white shadow-sm border border-slate-100">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold text-slate-900">New Daily Log</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="logDate" className="text-sm font-bold text-slate-700">Date</Label>
                <Input 
                  id="logDate" 
                  type="date" 
                  value={formData.logDate} 
                  onChange={handleChange} 
                  required 
                  className="h-12 rounded-xl text-base"
                />
              </div>

              <div className="space-y-3">
                <Label className="text-sm font-bold text-slate-700">Quick Weather</Label>
                <div className="flex justify-between gap-2 overflow-x-auto pb-2 no-scrollbar">
                  {weatherOptions.map((option) => (
                    <button
                      key={option.name}
                      type="button"
                      onClick={() => handleWeatherSelect(option.name)}
                      className={`flex flex-col items-center justify-center min-w-[60px] h-16 rounded-xl border-2 transition-all ${
                        formData.weather === option.name 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-slate-100 bg-white'
                      }`}
                    >
                      <option.icon className={`h-6 w-6 ${option.color}`} />
                      <span className="text-[10px] font-bold mt-1 uppercase tracking-tighter">{option.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-sm font-bold text-slate-700">Workforce Count</Label>
                <div className="flex items-center justify-between bg-slate-50 p-2 rounded-2xl border border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleWorkforceChange(-1)}
                    className="h-12 w-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-slate-200 active:scale-90 transition-transform"
                  >
                    <Minus className="h-6 w-6 text-slate-600" />
                  </button>
                  <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-slate-900 leading-none">{formData.workforceCount}</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Workers</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleWorkforceChange(1)}
                    className="h-12 w-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-slate-200 active:scale-90 transition-transform"
                  >
                    <Plus className="h-6 w-6 text-slate-600" />
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="workCompleted" className="text-sm font-bold text-slate-700">Work Completed</Label>
                  <button
                    type="button"
                    onClick={handleVoiceToText}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                      isRecording 
                        ? 'bg-red-500 text-white animate-pulse' 
                        : 'bg-blue-50 text-blue-600 border border-blue-100'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    {isRecording ? 'Recording...' : 'Voice Note'}
                  </button>
                </div>
                <textarea 
                  id="workCompleted" 
                  className="flex min-h-[120px] w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  value={formData.workCompleted} 
                  onChange={handleChange} 
                  required 
                  placeholder="Describe what was done today..." 
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="issuesEncountered" className="text-sm font-bold text-slate-700">Issues or Delays</Label>
                <textarea 
                  id="issuesEncountered" 
                  className="flex min-h-[80px] w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  value={formData.issuesEncountered} 
                  onChange={handleChange} 
                  placeholder="Any problems or blockers?" 
                />
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nextSteps" className="text-sm font-bold text-slate-700">Plan for Tomorrow</Label>
                <textarea 
                  id="nextSteps" 
                  className="flex min-h-[80px] w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  value={formData.nextSteps} 
                  onChange={handleChange} 
                  placeholder="What's the goal for tomorrow?" 
                />
              </div>
            </div>
          </div>

          {/* Sticky Save Button */}
          <div className="fixed bottom-20 left-0 right-0 p-4 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent z-20">
            <Button 
              type="submit" 
              disabled={loading} 
              className="w-full h-14 rounded-2xl text-lg font-bold shadow-lg shadow-blue-200 bg-blue-600 hover:bg-blue-700"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Saving Log...
                </>
              ) : (
                'Save Daily Log'
              )}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${projectId}`}>
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Daily Log</h1>
          <p className="text-slate-500">Record today&apos;s site activity and progress.</p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit}>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Log Details</CardTitle>
                <CardDescription>Fill out manually or use voice-to-text.</CardDescription>
              </div>
              <Button 
                type="button" 
                variant={isRecording ? "destructive" : "secondary"} 
                onClick={handleVoiceToText}
                disabled={isRecording}
                className="gap-2"
              >
                <Mic className="h-4 w-4" />
                {isRecording ? 'Listening...' : 'Dictate Log'}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="logDate">Date</Label>
                <Input id="logDate" type="date" value={formData.logDate} onChange={handleChange} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="workforceCount">Workforce Count</Label>
                <Input id="workforceCount" type="number" min="0" value={formData.workforceCount} onChange={handleChange} placeholder="e.g. 5" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label htmlFor="weather">Weather Conditions</Label>
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleFetchWeather}
                  disabled={fetchingWeather}
                  className="h-6 px-2 text-xs"
                >
                  <CloudRain className="h-3 w-3 mr-1" />
                  {fetchingWeather ? 'Fetching...' : 'Auto-fill'}
                </Button>
              </div>
              <Input id="weather" value={formData.weather} onChange={handleChange} placeholder="e.g. Sunny, 22°C" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="workCompleted">Work Completed Today</Label>
              <textarea 
                id="workCompleted" 
                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={formData.workCompleted} 
                onChange={handleChange} 
                required 
                placeholder="What was done today?" 
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="issuesEncountered">Issues Encountered</Label>
                <textarea 
                  id="issuesEncountered" 
                  className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                  value={formData.issuesEncountered} 
                  onChange={handleChange} 
                  placeholder="Any damage, defects, or problems?" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="delays">Delays or Blockers</Label>
                <textarea 
                  id="delays" 
                  className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                  value={formData.delays} 
                  onChange={handleChange} 
                  placeholder="What slowed you down?" 
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="materialsUsed">Materials Used</Label>
                <textarea 
                  id="materialsUsed" 
                  className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                  value={formData.materialsUsed} 
                  onChange={handleChange} 
                  placeholder="Key materials consumed today" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="safetyNotes">Safety Notes</Label>
                <textarea 
                  id="safetyNotes" 
                  className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                  value={formData.safetyNotes} 
                  onChange={handleChange} 
                  placeholder="Safety checks, incidents, or hazards" 
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="nextSteps">Plan for Tomorrow</Label>
              <textarea 
                id="nextSteps" 
                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={formData.nextSteps} 
                onChange={handleChange} 
                placeholder="What's next?" 
              />
            </div>

            <div className="space-y-2 border-t pt-6">
              <div className="flex justify-between items-center">
                <Label htmlFor="aiSummary" className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-500" />
                  AI Executive Summary
                </Label>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm" 
                  onClick={handleGenerateSummary}
                  disabled={generatingSummary || !formData.workCompleted}
                  className="h-8 text-xs"
                >
                  {generatingSummary ? (
                    <>
                      <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3 mr-2" />
                      Generate Summary
                    </>
                  )}
                </Button>
              </div>
              <textarea 
                id="aiSummary" 
                className="flex min-h-[120px] w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
                value={formData.aiSummary} 
                onChange={handleChange} 
                placeholder="Click 'Generate Summary' to create an AI-powered executive summary based on the log details above. You can edit the result here." 
              />
            </div>

          </CardContent>
          <CardFooter className="flex justify-end border-t p-6">
            <Button type="submit" disabled={loading}>
              {loading ? 'Saving...' : 'Save Daily Log'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
