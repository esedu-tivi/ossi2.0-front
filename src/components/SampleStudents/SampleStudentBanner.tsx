// Shown at the top of a mallioppilas's view, so that it is never mistaken for a real student's.
import { Eye, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { endSampleSession, sampleSession } from './session';

export default function SampleStudentBanner() {
  const sample = sampleSession();
  if (!sample) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-50">
      <Eye className="size-4 shrink-0" aria-hidden />
      <span className="font-semibold">Mallioppilaan näkymä: {sample.firstName} {sample.lastName}.</span>
      <span>Näin opiskelija näkee OSSIn. Muutokset tallentuvat mallioppilaalle.</span>
      <Button variant="outline" size="sm" className="ml-auto h-7" onClick={endSampleSession}><X /> Sulje näkymä</Button>
    </div>
  );
}
