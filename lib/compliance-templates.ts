export type ChecklistCategory = 'Safety' | 'Environment' | 'Equipment' | 'Documentation' | 'Personnel';

export interface ChecklistItemTemplate {
  question: string;
  required: boolean;
  category: ChecklistCategory;
}

export interface ChecklistTemplate {
  id: string;
  title: string;
  items: ChecklistItemTemplate[];
}

export const COMPLIANCE_TEMPLATES: ChecklistTemplate[] = [
  {
    id: 'pre-work-safety',
    title: 'Pre-Work Safety Check (CDM Compliant)',
    items: [
      { question: 'Are all workers wearing required PPE (hard hats, hi-vis, steel-toe boots)?', required: true, category: 'Personnel' },
      { question: 'Has the daily site briefing/toolbox talk been completed?', required: true, category: 'Documentation' },
      { question: 'Are all emergency exits and escape routes clear of obstructions?', required: true, category: 'Safety' },
      { question: 'Is the site perimeter secure and signage clearly visible to the public?', required: true, category: 'Safety' },
      { question: 'Have all relevant Risk Assessments and Method Statements (RAMS) been reviewed?', required: true, category: 'Documentation' },
      { question: 'Are first aid kits fully stocked and accessible?', required: true, category: 'Safety' },
      { question: 'Is the weather suitable for planned high-risk activities (e.g., lifting, working at height)?', required: true, category: 'Environment' },
      { question: 'Are all plant and machinery pre-use checks completed?', required: true, category: 'Equipment' },
      { question: 'Are welfare facilities (toilets, washing, resting) clean and stocked?', required: true, category: 'Personnel' },
      { question: 'Is the site traffic management plan in place and being followed?', required: true, category: 'Safety' },
    ]
  },
  {
    id: 'daily-site-inspection',
    title: 'Daily Site Inspection',
    items: [
      { question: 'Are excavations adequately supported and fenced off?', required: true, category: 'Safety' },
      { question: 'Is scaffolding tagged, inspected within the last 7 days, and safe for use?', required: true, category: 'Equipment' },
      { question: 'Are hazardous substances (COSHH) stored correctly and securely?', required: true, category: 'Environment' },
      { question: 'Is housekeeping maintained to a good standard (no trip hazards)?', required: true, category: 'Safety' },
      { question: 'Are electrical cables routed safely and PAT tested?', required: true, category: 'Equipment' },
      { question: 'Is fire fighting equipment accessible and in date?', required: true, category: 'Safety' },
      { question: 'Are noise and dust control measures effective?', required: false, category: 'Environment' },
      { question: 'Are lifting operations properly planned and supervised?', required: true, category: 'Safety' },
      { question: 'Is waste being segregated and disposed of correctly?', required: false, category: 'Environment' },
      { question: 'Are all workers following the site rules and safe systems of work?', required: true, category: 'Personnel' },
    ]
  },
  {
    id: 'end-of-day-closedown',
    title: 'End of Day Closedown',
    items: [
      { question: 'Is all plant and equipment turned off, keys removed, and secured?', required: true, category: 'Equipment' },
      { question: 'Are all materials stored safely and secured against wind/weather?', required: true, category: 'Environment' },
      { question: 'Have all hot works been completed at least 1 hour before closedown and checked?', required: true, category: 'Safety' },
      { question: 'Is the site perimeter fencing intact and all gates locked?', required: true, category: 'Safety' },
      { question: 'Have all waste bins been emptied or secured?', required: false, category: 'Environment' },
      { question: 'Are all welfare facilities locked and secured?', required: true, category: 'Personnel' },
      { question: 'Have all workers signed out and left the site?', required: true, category: 'Personnel' },
      { question: 'Are warning lights/signage active for the night?', required: true, category: 'Safety' },
    ]
  }
];
