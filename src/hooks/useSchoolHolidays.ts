// The school's holidays as breaks of the etenemissuunnitelma (set by admins in Ylläpito > Lomat).
import { useMemo } from 'react';
import { useQuery } from '@apollo/client';
import { GET_SCHOOL_HOLIDAYS } from '@/graphql/SchoolHolidays';
import type { ScheduleBreak } from '@/lib/study-schedule';

export interface SchoolHoliday {
  id: string;
  label: string;
  start: string;
  end: string;
  updatedAt: string;
  updatedBy: { id: string; firstName: string; lastName: string } | null;
}

export function useSchoolHolidays() {
  const { data, loading, error } = useQuery<{ schoolHolidays: { success: boolean; message?: string | null; holidays: SchoolHoliday[] | null } }>(
    GET_SCHOOL_HOLIDAYS, { fetchPolicy: 'cache-and-network' });
  const list = data?.schoolHolidays?.holidays;
  const holidays = useMemo<ScheduleBreak[]>(
    () => (list ?? []).map(h => ({ key: `h${h.id}`, label: h.label, start: h.start, end: h.end })),
    [list],
  );
  return { holidays, list: list ?? [], loaded: Boolean(data) || Boolean(error), loading, error };
}
