// All internships for teachers (/internships): how many are going on, which student is at
// which workplace and who supervises them, and how the work diary goes. Each row opens the
// internship's page; the student, workplace and job supervisor link to their pages.
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQuery } from "@apollo/client"
import { ChevronRight } from "lucide-react"
import DataTable, { type TableHeaderCell } from "@/components/common/data-table"
import RowActions, { WIDE_ONLY } from "@/components/common/row-actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { TableBody, TableCell, TableRow } from "@/components/ui/table"
import { useTeacherRole } from "@/hooks/useTeacherRole"
import { useRememberedState } from "@/hooks/useRememberedState"
import { internshipPath } from "@/components/Internship/internship-form"
import { ALL_INTERNSHIPS } from "@/graphql/AllInternships"

type Status = "CURRENT" | "UPCOMING" | "ENDED"
type Filter = Status | "ALL"
type Person = { id: string; firstName: string; lastName: string }

interface InternshipOverview {
  id: string
  startDate: string | null
  endDate: string | null
  status: Status
  student: (Person & { groupName: string | null }) | null
  workplace: { id: string; name: string } | null
  jobSupervisor: (Person & { email: string | null; phoneNumber: string | null }) | null
  teacher: Person | null
  qualificationUnit: { id: string; name: string } | null
  workdayCount: number
  unreviewedCount: number
  lastEntryAt: string | null
}

/** A row with the names to sort and search by. */
type Row = InternshipOverview & { studentName: string; supervisorName: string; workplaceName: string; unitName: string }

const FILTERS: { value: Filter; label: string }[] = [
  { value: "CURRENT", label: "Käynnissä" },
  { value: "UPCOMING", label: "Alkamassa" },
  { value: "ENDED", label: "Päättyneet" },
  { value: "ALL", label: "Kaikki" },
]

const headerCells: readonly TableHeaderCell[] = [
  { id: "student", label: "Opiskelija", type: "sort", sortPath: "studentName" },
  { id: "workplace", label: "Työpaikka", type: "sort", sortPath: "workplaceName" },
  { id: "supervisor", label: "Työpaikkaohjaaja", type: "sort", sortPath: "supervisorName", className: WIDE_ONLY },
  { id: "unit", label: "Tutkinnon osa", type: "sort", sortPath: "unitName", className: WIDE_ONLY },
  { id: "time", label: "Aika", type: "sort", sortPath: "startDate", className: WIDE_ONLY },
  { id: "diary", label: "Työpäiväkirja", type: "sort", sortPath: "workdayCount", className: WIDE_ONLY },
  { id: "search", type: "search", searchPath: ["studentName", "student.groupName", "workplaceName", "supervisorName", "unitName"], placeholder: "Hae opiskelija, työpaikka tai ohjaaja" },
]

const name = (person: Person | null) => (person ? `${person.lastName} ${person.firstName}` : "")
const date = (value: string | null) => (value ? new Date(value).toLocaleDateString("fi-FI") : "")
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const AllInternships = () => {
  const navigate = useNavigate()
  const { userId } = useTeacherRole()
  const [filter, setFilter] = useRememberedState<Filter>("internships.filter", "CURRENT")
  const [onlyOwn, setOnlyOwn] = useState(false)
  const { data, loading, error } = useQuery<{ allInternships: { success: boolean; message: string | null; internships: InternshipOverview[] | null } | null }>(
    ALL_INTERNSHIPS, { fetchPolicy: "cache-and-network" })

  if (loading && !data) return <p className="p-4">Ladataan...</p>
  if (error || !data?.allInternships?.success) return <p role="alert" className="p-4">Harjoittelujaksoja ei voitu ladata.</p>

  const all: Row[] = (data.allInternships.internships ?? [])
    .filter(internship => !onlyOwn || (userId !== null && internship.teacher?.id === userId))
    .map(internship => ({
      ...internship,
      studentName: name(internship.student),
      supervisorName: name(internship.jobSupervisor),
      workplaceName: internship.workplace?.name ?? "",
      unitName: internship.qualificationUnit?.name ?? "",
    }))
  const count = (value: Filter) => value === "ALL" ? all.length : all.filter(row => row.status === value).length
  const rows = filter === "ALL" ? all : all.filter(row => row.status === filter)
  const current = all.filter(row => row.status === "CURRENT")
  const currentWorkplaces = new Set(current.map(row => row.workplace?.id).filter(Boolean)).size
  const unreviewed = current.reduce((sum, row) => sum + row.unreviewedCount, 0)

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Harjoittelujaksot</h1>
        <p className="text-sm text-muted-foreground">
          Käynnissä <strong className="text-foreground">{plural(current.length, "harjoittelujakso", "harjoittelujaksoa")}</strong>
          {" "}<strong className="text-foreground">{currentWorkplaces} työpaikassa</strong>
          {unreviewed > 0 && <> · Ohjaajan hyväksyntää odottaa <strong className="text-foreground">{plural(unreviewed, "työpäivä", "työpäivää")}</strong></>}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Näytä harjoittelujaksot">
          {FILTERS.map(option => (
            <Button
              key={option.value}
              size="sm"
              variant={filter === option.value ? "default" : "outline"}
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label} ({count(option.value)})
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="only-own-internships" checked={onlyOwn} onCheckedChange={checked => setOnlyOwn(checked === true)} />
          <Label htmlFor="only-own-internships" className="font-normal">Vain ne, joissa olen opettajana</Label>
        </div>
      </div>

      <DataTable<Row> headerCells={headerCells} data={rows} searchKey="internships">
        {tableRows => (
          <TableBody>
            {tableRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground">Ei harjoittelujaksoja.</TableCell>
              </TableRow>
            )}
            {tableRows.map(row => (
              <TableRow key={row.id}>
                <TableCell>
                  {row.student
                    ? <Link to={`/teacherdashboard/students/${row.student.id}`} className="font-medium underline-offset-4 hover:underline">{row.studentName}</Link>
                    : "–"}
                  {row.student?.groupName && <span className="block text-xs text-muted-foreground">{row.student.groupName}</span>}
                </TableCell>
                <TableCell>
                  {row.workplace
                    ? <Link to={`/workplaces/${row.workplace.id}`} className="underline-offset-4 hover:underline">{row.workplace.name}</Link>
                    : "–"}
                </TableCell>
                <TableCell className={WIDE_ONLY}>
                  {row.jobSupervisor
                    ? (
                      <>
                        <Link to={`/jobsupervisors/${row.jobSupervisor.id}`} className="underline-offset-4 hover:underline">{row.supervisorName}</Link>
                        {row.jobSupervisor.phoneNumber && <a href={`tel:${row.jobSupervisor.phoneNumber}`} className="block text-xs text-muted-foreground">{row.jobSupervisor.phoneNumber}</a>}
                      </>
                    )
                    : "–"}
                </TableCell>
                <TableCell className={WIDE_ONLY}>{row.unitName || "–"}</TableCell>
                <TableCell className={`${WIDE_ONLY} whitespace-nowrap tabular-nums`}>{date(row.startDate)}–{date(row.endDate)}</TableCell>
                <TableCell className={WIDE_ONLY}>
                  {plural(row.workdayCount, "työpäivä", "työpäivää")}
                  {row.unreviewedCount > 0 && <span className="block text-xs text-amber-800">{row.unreviewedCount} odottaa hyväksyntää</span>}
                  {row.lastEntryAt && <span className="block text-xs text-muted-foreground">Viimeisin {date(row.lastEntryAt)}</span>}
                </TableCell>
                <TableCell>
                  <RowActions
                    name={row.studentName}
                    details={[
                      { label: "Työpaikkaohjaaja", value: row.supervisorName },
                      { label: "Tutkinnon osa", value: row.unitName },
                      { label: "Aika", value: `${date(row.startDate)}–${date(row.endDate)}` },
                      { label: "Työpäiväkirja", value: plural(row.workdayCount, "työpäivä", "työpäivää") },
                    ]}
                    actions={[
                      row.student && { label: "Avaa", icon: <ChevronRight />, onClick: () => navigate(internshipPath(row.student!.id, row.id)) },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        )}
      </DataTable>
    </div>
  )
}

export default AllInternships
