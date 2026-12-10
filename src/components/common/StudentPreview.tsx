// "Esikatsele": a theme or a project being edited as the student will see it, with the changes
// not saved yet. The texts go through the same conversion as when saved (HTML to Markdown),
// so the preview shows what the student's page will show. The buttons in it lead nowhere.
import { useState } from 'react';
import TurndownService from 'turndown';
import { Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { keepLinkTargets } from '@/lib/turndown-links';
import ThemeView, { type ThemeViewData } from '@/components/Routes/studentDashboard/ThemeView';
import ProjectView, { type ProjectViewData } from '@/components/Routes/studentDashboard/ProjectView';

/** The editor's HTML as it is stored. */
const asStored = (html: string) => (html ? keepLinkTargets(new TurndownService()).turndown(html) : '');

type PreviewProps =
  | { kind: 'theme'; data: ThemeViewData }
  | { kind: 'project'; data: ProjectViewData };

export default function StudentPreviewButton(props: PreviewProps) {
  const [open, setOpen] = useState(false);
  const noun = props.kind === 'theme' ? 'teeman' : 'projektin';
  const stored = { description: asStored(props.data.description ?? ''), materials: asStored(props.data.materials ?? '') || null };

  return (
    <>
      <Button type="button" variant="outline" size="lg" onClick={() => setOpen(true)}>
        <Eye className="mr-2 h-4 w-4" />
        Esikatsele
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader className="rounded-md border border-dashed bg-muted/50 px-3 py-2">
            <DialogTitle className="text-sm font-semibold">Esikatselu: näin opiskelija näkee {noun}</DialogTitle>
            <DialogDescription className="text-xs">
              Mukana ovat myös tallentamattomat muutokset. Muutokset näkyvät opiskelijoille vasta, kun tallennat.
            </DialogDescription>
          </DialogHeader>
          {props.kind === 'theme'
            ? <ThemeView theme={{ ...props.data, ...stored }} preview />
            : <ProjectView project={{ ...props.data, ...stored }} preview />}
        </DialogContent>
      </Dialog>
    </>
  );
}
