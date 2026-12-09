// A student's internships for a teacher: the list and adding one. An internship's own page
// (TeacherInternship) has its details, the editing, the link to the job supervisor and the
// work diary.
import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useMutation, useQuery } from "@apollo/client"
import { ChevronRight, Plus } from "lucide-react"
import { useTeacherRole } from "@/hooks/useTeacherRole"
import { useConfirmDialog } from "@/hooks/useConfirmDialog"
import { useAlerts } from "@/context/use-alerts"
import InternshipForm from "../InternshipForm"
import { CREATE_INTERNSHIP } from "../../graphql/CreateInternship"
import { GET_STUDENT_INTERNSHIPS } from "../../graphql/GetStudentInternships"
import DataTable, { type TableHeaderCell } from "@/components/common/data-table"
import { Internship, Student } from "../../types"
import AppDialog from "@/components/common/app-dialog"
import { convertDateToString } from "../../utils/convertDateToString"
import { Button } from "@/components/ui/button"
import { TableBody, TableCell, TableRow } from "@/components/ui/table"
import RowActions, { WIDE_ONLY } from "@/components/common/row-actions"
import {
  buildInternshipVars,
  getInternshipValidationError,
  getMutationErrorMessage,
  initFormData,
  internshipPath,
  supervisorName,
  type InternshipWithoutId,
  type ParsedInternships,
} from "@/components/Internship/internship-form"

const headerCells: readonly TableHeaderCell[] = [
  { id: 1, label: "Työpaikka", type: "sort", sortPath: "workplace.name" },
  { id: 2, label: "Ohjaaja", type: "sort", sortPath: "workplace.jobSupervisor.lastName", className: WIDE_ONLY },
  { id: 3, label: "Tutkinnonosa", type: "sort", sortPath: "qualificationUnit.name", className: WIDE_ONLY },
  { id: 4, label: "Info", type: "sort", sortPath: "info", className: WIDE_ONLY },
  { id: 5, label: "Aloitusaika", type: "sort", sortPath: "startDate", className: WIDE_ONLY },
  { id: 6, label: "Lopetusaika", type: "sort", sortPath: "endDate", className: WIDE_ONLY },
  { id: 7, type: "none", label: "", className: WIDE_ONLY },
  { id: 8, type: "search", searchPath: "workplace.name" },
]

const Internships = ({ student }: { student: Student }) => {
  // A counselor (opo) does not edit workplaces, job supervisors or internships.
  const { canReview } = useTeacherRole()
  const navigate = useNavigate()
  const { addAlert } = useAlerts()
  const { confirm, ConfirmDialog } = useConfirmDialog()
  const [formData, setFormData] = useState<InternshipWithoutId>(initFormData)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedWorkplaceId, setSelectedWorkplaceId] = useState<string | null>(null)

  const [createInternship] = useMutation(CREATE_INTERNSHIP, {
    refetchQueries: [{ query: GET_STUDENT_INTERNSHIPS, variables: { studentId: student.id } }],
    awaitRefetchQueries: true,
  })
  const { data, loading } = useQuery(GET_STUDENT_INTERNSHIPS, {
    variables: { studentId: student.id },
    fetchPolicy: "network-only",
  })
  const internships: ParsedInternships[] = (data?.internships?.internships ?? []).map((internship: Internship) => ({
    ...internship,
    startDate: convertDateToString(internship.startDate),
    endDate: convertDateToString(internship.endDate),
  }))

  useEffect(() => {
    if (!dialogOpen) {
      setFormData(initFormData)
      setSelectedWorkplaceId(null)
    }
  }, [dialogOpen])

  if (loading) {
    return <p className="p-4">Ladataan...</p>
  }

  const handleNewFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    const validationError = getInternshipValidationError(formData)
    if (validationError) {
      addAlert(validationError, "error", true)
      return
    }

    const confirmed = await confirm({
      title: "Lisäys",
      description: "Oletko aivan varma, että haluat lisätä harjoittelujakson?"
    })
    if (!confirmed) return

    try {
      await createInternship({ variables: { internship: buildInternshipVars(formData) } })
      addAlert(`Harjoittelujakson lisäys onnistui opiskelijalle '${student.firstName} ${student.lastName}'`, "success")
      setDialogOpen(false)
    } catch (e) {
      addAlert(`Lisäyksessä tapahtui virhe: ${getMutationErrorMessage(e)}`, "error", true)
    }
  }

  return (
    <>
      <div className="mt-2 mb-4">
        {canReview && (
          <Button onClick={() => { setFormData({ ...initFormData, studentId: String(student.id) }); setDialogOpen(true) }}>
            <Plus className="mr-2 h-4 w-4" />
            Lisää harjoittelujakso
          </Button>
        )}
      </div>

      <DataTable<ParsedInternships>
        headerCells={headerCells}
        data={internships}
      >
        {rows => (
          <TableBody>
            {rows.map(internship => (
              <TableRow key={internship.id}>
                <TableCell>
                  <Link to={internshipPath(student.id, internship.id)} className="font-medium underline-offset-4 hover:underline">
                    {internship.workplace?.name ?? "Harjoittelujakso"}
                  </Link>
                </TableCell>
                <TableCell className={WIDE_ONLY}>{supervisorName(internship)}</TableCell>
                <TableCell className={WIDE_ONLY}>{internship.qualificationUnit?.name || ""}</TableCell>
                <TableCell className={WIDE_ONLY}>{internship.info}</TableCell>
                <TableCell className={WIDE_ONLY}>{internship.startDate}</TableCell>
                <TableCell className={WIDE_ONLY}>{internship.endDate}</TableCell>
                <TableCell className={WIDE_ONLY} />
                <TableCell>
                  <RowActions
                    name={internship.workplace?.name}
                    details={[
                      { label: "Ohjaaja", value: supervisorName(internship) },
                      { label: "Tutkinnonosa", value: internship.qualificationUnit?.name },
                      { label: "Aika", value: [internship.startDate, internship.endDate].filter(Boolean).join(" – ") },
                      { label: "Info", value: internship.info },
                    ]}
                    actions={[
                      { label: "Avaa", icon: <ChevronRight />, onClick: () => navigate(internshipPath(student.id, internship.id)) },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        )}
      </DataTable>

      <AppDialog title="Lisää harjoittelujakso" open={dialogOpen} onClose={setDialogOpen}>
        {dialogOpen && (
          <InternshipForm
            formData={formData}
            setFormData={setFormData}
            student={student}
            formSubmitHandler={handleNewFormSubmit}
            setWorkplaceId={setSelectedWorkplaceId}
            workplaceId={selectedWorkplaceId}
          />
        )}
      </AppDialog>

      <ConfirmDialog />
    </>
  )
}

export default Internships
