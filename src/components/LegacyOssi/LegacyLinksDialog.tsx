// Admin: converting the old OSSI's links in themes and projects to OSSI 2 links (issue #77).
// Opens with a dry run: how many links would be converted and which are left as they are,
// with the reason. Can be run again, e.g. after importing the projects the links point to.

import { useEffect, useState } from 'react';
import { useMutation } from '@apollo/client';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CONVERT_LEGACY_LINKS } from '@/graphql/LegacyOssi';

interface UnresolvedLink {
  kind: 'theme' | 'project';
  id: string;
  name: string | null;
  field: 'description' | 'materials';
  href: string;
  text: string | null;
  reason: string;
}

interface Result {
  success: boolean;
  message: string | null;
  convertedLinks: number | null;
  changedTexts: number | null;
  unresolvedLinks: UnresolvedLink[] | null;
}

const editPath = (link: UnresolvedLink) =>
  link.kind === 'theme' ? `/qualificationunitparts/edit/${link.id}` : `/teacherprojects/edit/${link.id}`;

const LegacyLinksDialog = ({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (message: string) => void }) => {
  const [convert, { loading }] = useMutation<{ convertLegacyLinks: Result }>(CONVERT_LEGACY_LINKS);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (dryRun: boolean) => {
    setError(null);
    try {
      const { data } = await convert({ variables: { dryRun } });
      const response = data?.convertLegacyLinks;
      if (!response?.success) return setError(response?.message ?? 'Muunnos epäonnistui.');
      if (dryRun) return setResult(response);
      onSaved(`Vanhan OSSIn linkkejä muunnettiin ${response.convertedLinks ?? 0} (${response.changedTexts ?? 0} tekstiä).`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    if (!open) return;
    setResult(null);
    void run(true);
    // Run the dry run each time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const unresolved = result?.unresolvedLinks ?? [];

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !loading) onClose(); }}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Vanhan OSSIn linkit</DialogTitle>
          <DialogDescription>
            Teemojen ja projektien linkit vanhan OSSIn teemoihin ja projekteihin muutetaan OSSI 2:n linkeiksi nimen perusteella.
            Linkki, jolle ei löydy vastinetta, jää ennalleen. Muunnoksen voi ajaa uudelleen, kun puuttuvat projektit on tuotu.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          {loading && !result && <p className="text-sm text-muted-foreground">Tarkistetaan linkkejä...</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {result && (
            <>
              <p className="font-medium">
                Muunnettavissa {result.convertedLinks ?? 0} linkkiä {result.changedTexts ?? 0} tekstissä. Ennalleen jää {unresolved.length} linkkiä.
              </p>
              {unresolved.length > 0 && (
                <ul className="divide-y rounded-md border text-sm">
                  {unresolved.map((link, index) => (
                    <li key={`${link.kind}-${link.id}-${link.field}-${index}`} className="space-y-0.5 p-2">
                      <p>
                        <Link to={editPath(link)} onClick={onClose} className="font-medium text-primary underline-offset-4 hover:underline">
                          {link.kind === 'theme' ? 'Teema' : 'Projekti'}: {link.name}
                        </Link>
                        <span className="text-muted-foreground"> · {link.field === 'description' ? 'kuvaus' : 'materiaalit'} · linkki "{link.text || link.href}"</span>
                      </p>
                      <p className="text-muted-foreground">{link.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>Sulje</Button>
          <Button onClick={() => run(false)} disabled={loading || !result || (result.convertedLinks ?? 0) === 0}>
            {loading && result ? 'Muunnetaan...' : `Muunna ${result?.convertedLinks ?? 0} linkkiä`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LegacyLinksDialog;
