import React, { useMemo } from 'react';
import { format, differenceInDays, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isSameDay, isToday } from 'date-fns';
import { Edit2, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface Milestone {
  id: string;
  title: string;
  description?: string;
  category: string;
  startDate: string;
  endDate: string;
  status: string;
  assignedTo?: string;
  dependsOn?: string[];
  completionPercent: number;
}

interface GanttChartProps {
  milestones: Milestone[];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

const statusColors: Record<string, string> = {
  not_started: 'bg-slate-400',
  in_progress: 'bg-blue-500',
  completed: 'bg-green-500',
  delayed: 'bg-red-500',
  blocked: 'bg-orange-500'
};

const statusLabels: Record<string, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  delayed: 'Delayed',
  blocked: 'Blocked'
};

export function GanttChart({ milestones, onEdit, onDelete }: GanttChartProps) {
  const { minDate, maxDate, totalDays, dates } = useMemo(() => {
    if (milestones.length === 0) {
      const today = new Date();
      return { minDate: today, maxDate: today, totalDays: 1, dates: [today] };
    }

    let min = new Date(milestones[0].startDate);
    let max = new Date(milestones[0].endDate);

    milestones.forEach(m => {
      const start = new Date(m.startDate);
      const end = new Date(m.endDate);
      if (start < min) min = start;
      if (end > max) max = end;
    });

    // Add 1 week padding
    min = addDays(min, -7);
    max = addDays(max, 7);

    const days = differenceInDays(max, min) + 1;
    const dateArray = Array.from({ length: days }, (_, i) => addDays(min, i));

    return { minDate: min, maxDate: max, totalDays: days, dates: dateArray };
  }, [milestones]);

  const pixelsPerDay = Math.max(20, 800 / Math.max(1, totalDays));
  const chartWidth = totalDays * pixelsPerDay;

  // Determine if we show weeks or months
  const showMonths = totalDays > 90;

  // Group dates for the header
  const headerGroups = useMemo(() => {
    const groups: { label: string; startDay: number; span: number }[] = [];
    if (dates.length === 0) return groups;

    let currentLabel = '';
    let startDay = 0;
    let span = 0;

    dates.forEach((date, index) => {
      const label = showMonths ? format(date, 'MMM yyyy') : `Week of ${format(startOfWeek(date, { weekStartsOn: 1 }), 'MMM d')}`;
      
      if (label !== currentLabel) {
        if (currentLabel !== '') {
          groups.push({ label: currentLabel, startDay, span });
        }
        currentLabel = label;
        startDay = index;
        span = 1;
      } else {
        span++;
      }
    });
    
    if (currentLabel !== '') {
      groups.push({ label: currentLabel, startDay, span });
    }

    return groups;
  }, [dates, showMonths]);

  if (milestones.length === 0) {
    return <div className="p-8 text-center text-slate-500 border rounded-lg">No milestones to display in the schedule.</div>;
  }

  const todayIndex = dates.findIndex(d => isToday(d));

  return (
    <div className="flex border rounded-lg overflow-hidden bg-white">
      {/* Left Column: Milestone List */}
      <div className="w-64 shrink-0 border-r bg-slate-50 z-10 flex flex-col">
        <div className="h-16 border-b flex items-center px-4 font-semibold text-sm text-slate-600 bg-slate-100">
          Milestones
        </div>
        <div className="flex-1 overflow-y-auto">
          {milestones.map((milestone) => (
            <div key={milestone.id} className="h-12 border-b flex items-center justify-between px-3 group hover:bg-slate-100 transition-colors">
              <div className="truncate pr-2 flex-1">
                <div className="text-sm font-medium truncate" title={milestone.title}>{milestone.title}</div>
                <div className="text-[10px] text-slate-500">{statusLabels[milestone.status]}</div>
              </div>
              <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onEdit(milestone.id)}>
                  <Edit2 className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => onDelete(milestone.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Column: Gantt Chart */}
      <div className="flex-1 overflow-x-auto relative">
        <div style={{ width: `${chartWidth}px`, minWidth: '100%' }} className="relative">
          {/* Header Axis */}
          <div className="h-16 border-b bg-slate-50 flex flex-col sticky top-0 z-0">
            {/* Top row: Months/Weeks */}
            <div className="flex h-8 border-b">
              {headerGroups.map((group, i) => (
                <div 
                  key={i} 
                  className="border-r px-2 flex items-center text-xs font-medium text-slate-600 truncate"
                  style={{ width: `${group.span * pixelsPerDay}px` }}
                >
                  {group.label}
                </div>
              ))}
            </div>
            {/* Bottom row: Days (only if not showing months, or if pixelsPerDay is large enough) */}
            <div className="flex h-8 relative">
              {dates.map((date, i) => (
                <div 
                  key={i} 
                  className="border-r flex items-center justify-center text-[10px] text-slate-400"
                  style={{ width: `${pixelsPerDay}px` }}
                >
                  {pixelsPerDay > 25 ? format(date, 'd') : ''}
                </div>
              ))}
            </div>
          </div>

          {/* Chart Body */}
          <div className="relative">
            {/* Background Grid */}
            <div className="absolute inset-0 flex pointer-events-none">
              {dates.map((_, i) => (
                <div key={i} className="border-r border-slate-100 h-full" style={{ width: `${pixelsPerDay}px` }} />
              ))}
            </div>

            {/* Today Line */}
            {todayIndex >= 0 && (
              <div 
                className="absolute top-0 bottom-0 border-l-2 border-red-500 border-dashed z-0 pointer-events-none"
                style={{ left: `${(todayIndex + 0.5) * pixelsPerDay}px` }}
              />
            )}

            {/* Milestone Bars */}
            <div className="relative z-10">
              {milestones.map((milestone) => {
                const start = new Date(milestone.startDate);
                const end = new Date(milestone.endDate);
                
                // Ensure end is not before start
                const validEnd = end < start ? start : end;

                const startOffsetDays = differenceInDays(start, minDate);
                const durationDays = differenceInDays(validEnd, start) + 1;

                const leftPos = startOffsetDays * pixelsPerDay;
                const width = durationDays * pixelsPerDay;
                const colorClass = statusColors[milestone.status] || 'bg-slate-400';

                return (
                  <div key={milestone.id} className="h-12 border-b relative flex items-center group">
                    <div 
                      className={`absolute h-6 rounded-md shadow-sm flex items-center overflow-hidden cursor-pointer hover:ring-2 hover:ring-slate-400 transition-all ${colorClass}`}
                      style={{ left: `${leftPos}px`, width: `${width}px` }}
                      title={`${milestone.title} (${milestone.completionPercent}%)\n${format(start, 'MMM d')} - ${format(validEnd, 'MMM d')}`}
                    >
                      {/* Progress Fill */}
                      <div 
                        className="absolute top-0 bottom-0 left-0 bg-black/20" 
                        style={{ width: `${milestone.completionPercent}%` }}
                      />
                      
                      {/* Label if wide enough */}
                      {width > 60 && (
                        <span className="relative z-10 text-[10px] font-medium text-white px-2 truncate">
                          {milestone.completionPercent}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
