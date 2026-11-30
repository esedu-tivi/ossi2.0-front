// One ePerusteet peruste: tutkintonimikkeet, tutkinnon osat and their osaamiset
// (ammattitaitovaatimukset), with the OSSI themes of each unit.

import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Search } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { GET_QUALIFICATION } from '@/graphql/GetQualifications';
import { SET_QUALIFICATION_UNIT_ACTIVE } from '@/graphql/QualificationMutations';
import {
  ePerusteetUrl,
  formatDate,
  qualificationStatus,
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  validityText,
} from './qualification-status';

interface Requirement { id: number; description: string }
interface Group { id: number; title: string; requirements: Requirement[] }
interface Unit {
  id: number;
  name: string;
  scope: number | null;
  isMandatory: boolean | null;
  isActive: boolean | null;
  competenceRequirementGroups: Group[];
  parts: { id: number; name: string }[];
}
interface Title { id: number; name: string | null; mandatoryUnits: { id: number }[] }
interface Qualification {
  id: number;
  name: string | null;
  diaarinumero: string | null;
  educationCode: string | null;
  validFrom: string | null;
  validUntil: string | null;
  transitionEndsAt: string | null;
  syncedAt: string | null;
  titles: Title[];
  units: Unit[];
}

const normalize = (text: string | null | undefined) => (text ?? '').toLocaleLowerCase('fi');

const QualificationDetails = () => {
  const { qualificationId } = useParams();
  const { data, loading, error } = useQuery<{ qualification: Qualification | null }>(GET_QUALIFICATION, {
    variables: { id: qualificationId },
  });
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  const [toDeactivate, setToDeactivate] = useState<Unit | null>(null);
  const [activeError, setActiveError] = useState<{ unitId: number; message: string } | null>(null);
  // The response carries the unit's id and isActive, so Apollo updates the cached unit.
  const [setUnitActive, { loading: savingActive }] = useMutation(SET_QUALIFICATION_UNIT_ACTIVE);

  const changeActive = async (unit: Unit, isActive: boolean) => {
    setActiveError(null);
    try {
      const { data: result } = await setUnitActive({ variables: { id: String(unit.id), isActive } });
      const response = result?.setQualificationUnitActive;
      if (!response?.success) setActiveError({ unitId: unit.id, message: response?.message ?? 'Tallennus epäonnistui.' });
    } catch (err) {
      setActiveError({ unitId: unit.id, message: err instanceof Error ? err.message : String(err) });
    }
  };

  const q = data?.qualification;
  const term = normalize(search.trim());

  // Units filtered by the search: a unit matches by its name, a group by its title,
  // otherwise only the matching osaamiset are shown.
  const visibleUnits = useMemo(() => (q?.units ?? []).flatMap(unit => {
    if (!term || normalize(unit.name).includes(term)) return [{ unit, groups: unit.competenceRequirementGroups }];
    const groups = unit.competenceRequirementGroups
      .map(group => normalize(group.title).includes(term)
        ? group
        : { ...group, requirements: group.requirements.filter(r => normalize(r.description).includes(term)) })
      .filter(group => group.requirements.length > 0);
    return groups.length ? [{ unit, groups }] : [];
  }), [q, term]);

  if (loading) return <p className="p-4">Ladataan perustetta...</p>;
  if (error) return <p className="p-4 text-destructive">Perusteen haku epäonnistui: {error.message}</p>;
  if (!q) return <p className="p-4">Perustetta ei löytynyt.</p>;

  const status = qualificationStatus(q);
  const titlesByUnit = new Map<number, string[]>();
  for (const title of q.titles) {
    for (const { id } of title.mandatoryUnits) titlesByUnit.set(id, [...(titlesByUnit.get(id) ?? []), title.name ?? '']);
  }
  const unitNames = new Map(q.units.map(unit => [unit.id, unit.name]));

  const sections = [
    { key: 'mandatory', title: 'Kaikille pakolliset tutkinnon osat', units: visibleUnits.filter(v => v.unit.isMandatory) },
    { key: 'title', title: 'Tutkintonimikkeen pakolliset tutkinnon osat', units: visibleUnits.filter(v => !v.unit.isMandatory && titlesByUnit.has(v.unit.id)) },
    { key: 'other', title: 'Muut tutkinnon osat', units: visibleUnits.filter(v => !v.unit.isMandatory && !titlesByUnit.has(v.unit.id)) },
  ].filter(section => section.units.length > 0);

  // While searching, every matching unit is open.
  const openUnits = term ? visibleUnits.map(v => String(v.unit.id)) : open;
  const inactiveCount = q.units.filter(unit => unit.isActive === false).length;
  const competenceCount = q.units.reduce((n, u) => n + u.competenceRequirementGroups.reduce((m, g) => m + g.requirements.length, 0), 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to="/qualifications" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Tutkinnot
      </Link>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{q.name}</h1>
          <Badge className={STATUS_BADGE_CLASS[status]}>{STATUS_LABEL[status]}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {[q.diaarinumero && `Diaarinumero ${q.diaarinumero}`, q.educationCode && `koulutuskoodi ${q.educationCode}`, validityText(q)]
            .filter(Boolean).join(' · ')}
        </p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>
            {q.units.length} tutkinnon osaa · {competenceCount} osaamista
            {inactiveCount > 0 && ` · ${inactiveCount} ei käytössä`}
          </span>
          {q.syncedAt && <span>Tuotu ePerusteista {formatDate(q.syncedAt)}</span>}
          <a href={ePerusteetUrl(q.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-foreground hover:underline">
            Avaa ePerusteissa <ExternalLink className="size-3" />
          </a>
        </p>
      </header>

      {q.titles.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Tutkintonimikkeet</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {q.titles.map(title => (
              <li key={title.id} className="rounded-lg border bg-card p-3">
                <div className="font-medium">{title.name}</div>
                <p className="text-sm text-muted-foreground">
                  {title.mandatoryUnits.length
                    ? `Pakolliset: ${title.mandatoryUnits.map(u => unitNames.get(u.id) ?? u.id).join(', ')}`
                    : 'Ei nimikekohtaisia pakollisia tutkinnon osia'}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Tutkinnon osat ja osaamiset</h2>
          {!term && (
            <Button variant="outline" size="sm" onClick={() => setOpen(open.length ? [] : q.units.map(u => String(u.id)))}>
              {open.length ? 'Sulje kaikki' : 'Avaa kaikki'}
            </Button>
          )}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Hae tutkinnon osaa tai osaamista"
            aria-label="Hae tutkinnon osaa tai osaamista"
            className="pl-9"
          />
        </div>

        {sections.length === 0 && <p className="text-sm text-muted-foreground">Haulla ei löytynyt tutkinnon osia tai osaamisia.</p>}

        {sections.map(section => (
          <div key={section.key} className="space-y-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{section.title}</h3>
            <Accordion
              type="multiple"
              value={openUnits}
              onValueChange={value => { if (!term) setOpen(value); }}
              className="rounded-lg border bg-card"
            >
              {section.units.map(({ unit, groups }) => {
                const count = unit.competenceRequirementGroups.reduce((n, g) => n + g.requirements.length, 0);
                const inactive = unit.isActive === false;
                return (
                  <AccordionItem key={unit.id} value={String(unit.id)} className="px-4">
                    <AccordionTrigger className="hover:no-underline">
                      <div className="flex min-w-0 flex-1 flex-col gap-1 text-left">
                        <span className={inactive ? 'font-medium text-muted-foreground' : 'font-medium'}>{unit.name}</span>
                        <span className="flex flex-wrap items-center gap-2 text-xs font-normal text-muted-foreground">
                          {inactive && <Badge variant="outline">Ei käytössä</Badge>}
                          {unit.scope != null && <span>{unit.scope} osp</span>}
                          <span>{count} osaamista</span>
                          {unit.parts.length > 0 && <span>{unit.parts.length} teemaa OSSIssa</span>}
                          {(titlesByUnit.get(unit.id) ?? []).map(name => <Badge key={name} variant="secondary">{name}</Badge>)}
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
                        <span className="text-muted-foreground">
                          {unit.isMandatory
                            ? 'Kaikille pakollinen tutkinnon osa, aina käytössä.'
                            : inactive
                              ? 'Ei käytössä: tutkinnon osaa ei tarjota valittavaksi HOKSiin, teemoihin eikä harjoittelujaksoihin.'
                              : 'Käytössä.'}
                        </span>
                        {!unit.isMandatory && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={savingActive}
                            onClick={() => inactive ? void changeActive(unit, true) : setToDeactivate(unit)}
                          >
                            {inactive ? 'Ota käyttöön' : 'Poista käytöstä'}
                          </Button>
                        )}
                      </div>
                      {activeError?.unitId === unit.id && <p className="text-sm text-destructive">{activeError.message}</p>}
                      {groups.length === 0 && (
                        <p className="text-sm text-muted-foreground">Tutkinnon osalla ei ole ePerusteissa jäsenneltyjä ammattitaitovaatimuksia.</p>
                      )}
                      {groups.map(group => (
                        <div key={group.id}>
                          <h4 className="font-medium">{group.title}</h4>
                          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                            {group.requirements.map(r => <li key={r.id}>{r.description}</li>)}
                          </ul>
                        </div>
                      ))}
                      {unit.parts.length > 0 && (
                        <div>
                          <h4 className="font-medium">Teemat OSSIssa</h4>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {unit.parts.map(part => (
                              <Link key={part.id} to={`/qualificationunitparts/${part.id}`}>
                                <Badge variant="outline" className="hover:bg-accent">{part.name}</Badge>
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </div>
        ))}
      </section>

      <ConfirmDialog
        open={toDeactivate !== null}
        title={`Poistetaanko ${toDeactivate?.name ?? ''} käytöstä?`}
        description={'Tutkinnon osaa ei enää tarjota valittavaksi opiskelijoiden HOKSiin, teemoihin eikä harjoittelujaksoihin. ' +
          'Opiskelijoilla jo olevat tutkinnon osat, teemat ja projektit säilyvät. Merkintä koskee tutkinnon osaa kaikissa perusteen ' +
          'versioissa, ja sen voi perua valitsemalla "Ota käyttöön".'}
        confirmText="Poista käytöstä"
        onCancel={() => setToDeactivate(null)}
        onConfirm={() => {
          const unit = toDeactivate;
          setToDeactivate(null);
          if (unit) void changeActive(unit, false);
        }}
      />
    </div>
  );
};

export default QualificationDetails;
