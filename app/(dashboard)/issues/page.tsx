'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle } from 'lucide-react';

export default function IssuesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">All Issues</h1>
        <p className="text-slate-500">View and manage issues across all projects.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Issues</CardTitle>
          <CardDescription>A global view of all reported incidents and issues.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-slate-500">
            <AlertTriangle className="h-10 w-10 mx-auto text-slate-300 mb-2" />
            <p>Select a project to view its specific issues.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
