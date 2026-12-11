// The student's own etenemissuunnitelma (Omat opinnot), when a teacher has saved one: the table,
// and the PDF.

import { useMemo } from 'react';
import { useQuery } from '@apollo/client';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAlerts } from '@/context/use-alerts';
import { useSchoolHolidays } from '@/hooks/useSchoolHolidays';
import { GET_MY_STUDY_SCHEDULE } from '@/graphql/StudySchedule';
import { computeSchedule, fiDate, type ScheduleDraft } from '@/lib/study-schedule';
import { downloadSchedulePdf, type ScheduleStudent } from '@/lib/study-schedule-pdf';
import ScheduleTable from './ScheduleTable';

const helsinkiDay = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });

const MyStudySchedule = ({ student }: { student: ScheduleStudent & { id: string | number } }) => {
  const { addAlert } = useAlerts();
  const { data } = useQuery(GET_MY_STUDY_SCHEDULE, { variables: { studentId: String(student.id) }, fetchPolicy: 'cache-and-network' });
  const { holidays } = useSchoolHolidays();
  const saved = data?.studySchedule?.schedule as (ScheduleDraft & { updatedAt: string }) | null | undefined;
  const computed = useMemo(() => (saved ? computeSchedule(saved, holidays) : null), [saved, holidays]);
  if (!saved || !computed) return null;

  const pdf = async () => {
    try {
      await downloadSchedulePdf({ ...saved, notes: saved.notes ?? '' }, holidays, student, helsinkiDay(saved.updatedAt));
    } catch (e) {
      addAlert(`PDF:n teko epäonnistui: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  };

  return (
    <Card className="overflow-hidden pt-0">
      <CardHeader className="gap-1 border-b bg-muted py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-xl">{saved.title}</CardTitle>
            <p className="text-sm text-muted-foreground">
              Etenemissuunnitelma{computed.end && <> · arvioitu valmistuminen {fiDate(computed.end)}</>} · päivitetty {fiDate(helsinkiDay(saved.updatedAt))}
            </p>
          </div>
          <Button type="button" variant="outline" onClick={pdf}><FileDown className="size-4" /> Lataa PDF</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-4">
        <ScheduleTable computed={computed} />
        {saved.notes?.trim() && <p className="whitespace-pre-line text-sm">{saved.notes}</p>}
        <p className="text-xs text-muted-foreground">Kesto koulupäivinä. Päivät ovat arvioita; suunnitelmaa päivitetään yhdessä opettajan kanssa.</p>
      </CardContent>
    </Card>
  );
};

export default MyStudySchedule;
