import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@apollo/client";
import { TableBody, TableRow, TableCell } from "@/components/ui/table";
import TruncatedText from "@/components/common/truncated-text";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Pencil, Info, Plus, Trash2, Download, Link2 } from "lucide-react";
import { GET_QUALIFICATION_UNIT_PARTS } from "@/graphql/GetQualificationUnitParts";
import { QualificationUnitPart } from "@/types";
import DataTable, { type TableHeaderCell } from "@/components/common/data-table";
import DeleteThemesDialog, { type ThemeToDelete } from "@/components/common/DeleteThemesDialog";
import LegacyThemesDialog from "@/components/LegacyOssi/LegacyThemesDialog";
import LegacyLinksDialog from "@/components/LegacyOssi/LegacyLinksDialog";
import { useTeacherRole } from "@/hooks/useTeacherRole";
import { GET_LEGACY_OSSI_ENABLED } from "@/graphql/LegacyOssi";
import { useAlerts } from "@/context/use-alerts";

const tableHeaderCells: readonly TableHeaderCell[] = [
  {
    id: 4,
    type: "none",
    label: ""
  },
  {
    id: 0,
    type: "sort",
    label: "ID#",
    sortPath: "id"
  },
  {
    id: 1,
    type: "sort",
    label: "Teeman aihe",
    sortPath: "name"
  },
  {
    id: 2,
    type: "sort",
    label: "Tutkinnonosa",
    sortPath: "parentQualificationUnit.name"
  },
  {
    id: 3,
    type: "search",
    searchPath: "name"
  }
]

const QualificationUnitPartList = () => {
  const { loading, error, data, refetch } = useQuery(GET_QUALIFICATION_UNIT_PARTS);
  const { data: legacyData } = useQuery<{ legacyOssiEnabled: boolean }>(GET_LEGACY_OSSI_ENABLED);
  const [legacyOpen, setLegacyOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const { addAlert } = useAlerts();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [toDelete, setToDelete] = useState<ThemeToDelete[]>([]);
  // Only an admin creates, edits, deletes, imports and reorders themes.
  const { isAdmin } = useTeacherRole();

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error.message}</p>;

  const parts: QualificationUnitPart[] = data?.parts.parts || [];
  // Ignore selections of themes that no longer exist (e.g. after a delete).
  const selectedParts = parts.filter(part => selected.has(String(part.id)));

  const toggle = (id: string, checked: boolean) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (checked) next.add(id); else next.delete(id);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {isAdmin && <div className="flex flex-wrap gap-2 justify-end">
        {selectedParts.length > 0 && (
          <>
            <Button variant="ghost" onClick={() => setSelected(new Set())}>
              Tyhjenn&auml; valinta
            </Button>
            <Button variant="destructive" onClick={() => setToDelete(selectedParts)}>
              <Trash2 />
              Poista valitut ({selectedParts.length})
            </Button>
          </>
        )}
        <Button onClick={() => navigate("/qualificationunitparts/new")}>
          <Plus />
          Lis&auml;&auml; Teema
        </Button>
        {legacyData?.legacyOssiEnabled && (
          <Button variant="outline" onClick={() => setLegacyOpen(true)}>
            <Download />
            Tuo vanhasta OSSIsta
          </Button>
        )}
        {legacyData?.legacyOssiEnabled && (
          <Button variant="outline" onClick={() => setLinksOpen(true)} title="Muuta teemojen ja projektien linkit vanhan OSSIn sivuille OSSI 2:n linkeiksi">
            <Link2 />
            Vanhan OSSIn linkit
          </Button>
        )}
        <Button onClick={() => navigate("/teacherdashboard/reorderparts")}>
          <Plus />
          J&auml;rjestele Teemoja
        </Button>
      </div>}
      <DataTable<QualificationUnitPart> headerCells={tableHeaderCells} data={parts} searchKey="themes">
        {rows =>
          <TableBody>
            {rows.map((part) => (
              <TableRow key={part.id} data-state={selected.has(String(part.id)) ? "selected" : undefined}>
                <TableCell>
                  {isAdmin && <Checkbox
                    checked={selected.has(String(part.id))}
                    onCheckedChange={checked => toggle(String(part.id), checked === true)}
                    aria-label={`Valitse ${part.name}`}
                  />}
                </TableCell>
                <TableCell>{part.id}</TableCell>
                <TableCell><TruncatedText className="max-w-sm" text={part.name} /></TableCell>
                <TableCell><TruncatedText text={part.parentQualificationUnit?.name} /></TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    {isAdmin && <Button
                      aria-label="Muokkaa"
                      title="Muokkaa"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/qualificationunitparts/edit/${part.id}`)}
                    >
                      <Pencil />
                      <span className="hidden 2xl:inline">Muokkaa</span>
                    </Button>}
                    <Button
                      aria-label="Tiedot"
                      title="Tiedot"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/qualificationunitparts/${part.id}`)}
                    >
                      <Info />
                      <span className="hidden 2xl:inline">Tiedot</span>
                    </Button>
                    {isAdmin && <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setToDelete([part])}
                      aria-label={`Poista ${part.name}`}
                      title="Poista teema"
                    >
                      <Trash2 />
                    </Button>}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>}
      </DataTable>

      <DeleteThemesDialog
        themes={toDelete}
        open={toDelete.length > 0}
        onOpenChange={open => { if (!open) setToDelete([]); }}
        onDeleted={() => {
          const deletedIds = new Set(toDelete.map(theme => String(theme.id)));
          setSelected(prev => new Set([...prev].filter(id => !deletedIds.has(id))));
        }}
      />

      <LegacyLinksDialog
        open={linksOpen}
        onClose={() => setLinksOpen(false)}
        onSaved={message => { addAlert(message, "success"); void refetch(); }}
      />

      <LegacyThemesDialog
        open={legacyOpen}
        onClose={() => setLegacyOpen(false)}
        onSaved={message => { addAlert(message, "success"); void refetch(); }}
      />
    </div>
  );
};

export default QualificationUnitPartList;
