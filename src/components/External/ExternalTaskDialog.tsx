// A student's external task (#80): it is done as the description tells, and another system
// checks it and sends the result to OSSI; there is no report or return here.
import { CheckCircle2, Clock, PlugZap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import RichText from '@/components/common/RichText';
import { storedTextToHtml } from '@/lib/rich-text';
import { ProjectStatus } from '@/types';
import { useLogView } from '@/hooks/useLogView';

export interface ExternalProject { id: number | string; name: string; description?: string | null; materials?: string | null; status?: ProjectStatus | null }

export default function ExternalTaskDialog({ project, onClose }: { project: ExternalProject | null; onClose: () => void }) {
  const accepted = project?.status === ProjectStatus.Accepted;
  useLogView(project ? { action: 'PROJECT_VIEW', projectId: project.id } : null);
  return (
    <Dialog open={project !== null} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><PlugZap className="size-5" /> {project?.name}</DialogTitle>
          <DialogDescription>Ulkoinen tehtävä: tee tehtävä ohjeen mukaan. Tarkistus tapahtuu toisessa järjestelmässä, ja tulos päivittyy OSSIin itsestään.</DialogDescription>
        </DialogHeader>
        <div role="status" className={accepted
          ? 'flex items-center gap-2 rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-950'
          : 'flex items-center gap-2 rounded-md border bg-muted p-3 text-sm'}>
          {accepted ? <CheckCircle2 className="size-4 shrink-0" /> : <Clock className="size-4 shrink-0" />}
          {accepted ? 'Tehtävä on tarkistettu ja hyväksytty.' : 'Odottaa hyväksyttyä tulosta tarkistuksesta.'}
        </div>
        <div className="space-y-3">
          <RichText text={storedTextToHtml(project?.description)} empty="Ei kuvausta." />
          {project?.materials && <RichText text={storedTextToHtml(project.materials)} />}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Sulje</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
