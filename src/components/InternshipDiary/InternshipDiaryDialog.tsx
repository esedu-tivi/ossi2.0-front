// A teacher reads a student's internship diary (työpäiväkirja) with the job supervisor's
// comments. The teacher does not change it.
import { useQuery } from '@apollo/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { GET_WORKTIME_ENTRIES } from '@/graphql/Worktime';
import DiaryWorkdays, { DiarySummary } from './DiaryWorkdays';
import type { DiaryWorkday } from './diary-types';

interface InternshipDiaryDialogProps {
  studentId: string | number;
  internship: { id: string | number; workplace?: { name: string } | null } | null;
  onClose: () => void;
}

export default function InternshipDiaryDialog({ studentId, internship, onClose }: InternshipDiaryDialogProps) {
  const { data, loading, error } = useQuery<{ worktimeEntries: { success: boolean; message: string | null; entries: DiaryWorkday[] | null } | null }>(
    GET_WORKTIME_ENTRIES,
    { variables: { studentId, internshipId: internship?.id }, skip: !internship, fetchPolicy: 'cache-and-network' },
  );
  const workdays = data?.worktimeEntries?.entries ?? [];
  const failed = error || data?.worktimeEntries?.success === false;

  return (
    <Dialog open={internship !== null} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Työpäiväkirja: {internship?.workplace?.name ?? 'Harjoittelu'}</DialogTitle>
          <DialogDescription>Opiskelijan kirjaamat työpäivät ja työpaikkaohjaajan kommentit.</DialogDescription>
        </DialogHeader>
        {failed
          ? <p role="alert" className="text-sm text-destructive">Työpäiväkirjaa ei voitu ladata.</p>
          : loading && workdays.length === 0
            ? <p className="text-sm text-muted-foreground">Ladataan...</p>
            : (
              <div className="space-y-3">
                <DiarySummary workdays={workdays} />
                <DiaryWorkdays workdays={workdays} emptyText="Opiskelija ei ole vielä kirjannut työpäiviä." />
              </div>
            )}
      </DialogContent>
    </Dialog>
  );
}
