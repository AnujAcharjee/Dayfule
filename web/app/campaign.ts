export type ResolutionId = 'read' | 'walk' | 'practice';

export interface ResolutionOption {
  id: ResolutionId;
  title: string;
  note: string;
  priority: 'low' | 'normal' | 'high';
}

export const CAMPAIGN = {
  year: 2027,
  demoDate: '2027-01-08',
  demoDateDisplay: 'Friday, January 8, 2027',
  monthLabel: 'January 2027',
  alarmTime: '06:30',
  alarmNumA: 24781,
  alarmNumB: 13409,
  alarmAnswer: 24781 + 13409,
  apkUrl: 'https://expo.dev/artifacts/eas/_Aig6OMzrIOI6uVw5FdYQoXdhUenI5K9RClmHEqWoi0.apk',
  githubUrl: 'https://github.com/AnujAcharjee/Dayfule',
  releasesUrl: 'https://github.com/AnujAcharjee/Dayfule/releases',
} as const;

export const RESOLUTION_OPTIONS: ResolutionOption[] = [
  {
    id: 'read',
    title: 'Read 10 pages',
    note: '',
    priority: 'normal',
  },
  {
    id: 'walk',
    title: 'Walk for 20 minutes',
    note: '',
    priority: 'normal',
  },
  {
    id: 'practice',
    title: 'Practice a language for 15 minutes',
    note: '',
    priority: 'normal',
  },
];

export const PRIORITY_WEIGHTS = {
  low: 0.5,
  normal: 1,
  high: 1.5,
} as const;
