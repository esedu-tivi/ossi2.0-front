import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client';
import { TableBody, TableRow, TableCell } from '@/components/ui/table';
import { AlertTriangle, Info } from 'lucide-react';
import { GET_STUDENTS } from '@/graphql/GetStudents';
import { Link, useNavigate } from 'react-router-dom';
import RowActions, { WIDE_ONLY } from '@/components/common/row-actions';
import DataTable, { type TableHeaderCell } from '@/components/common/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Student } from '@/types';

const headerCells: readonly TableHeaderCell[] = [
    {
        id: 1,
        type: "sort",
        label: "Nimi",
        sortPath: "fullName"
    },
    {
        id: 2,
        type: "sort",
        label: "Ryhmä",
        sortPath: "groupId",
        className: WIDE_ONLY
    },
    {
        id: 3,
        type: "sort",
        label: "Ammattinimike",
        sortPath: "studyingQualificationTitle.name",
        className: WIDE_ONLY
    },
    {
        id: 5,
        type: "sort",
        label: "Vastuuohjaaja",
        // Those without one first when sorted ascending.
        sortPath: "advisorName",
        className: WIDE_ONLY
    },
    {
        id: 4,
        type: "search",
        // The name, the group, the tutkintonimike or the vastuuohjaaja.
        searchPath: ["fullName", "groupId", "studyingQualificationTitle.name", "advisorName"],
        placeholder: "Hae nimi, ryhmä, nimike, ohjaaja..."
    }
]

interface ParsedStudent extends Student {
    fullName: string
    /** The vastuuohjaaja's name, '' without one. */
    advisorName: string
}

/** Every student should have a vastuuohjaaja: one without is marked. */
const NoAdvisor = ({ className }: { className?: string }) => (
    <Badge variant="outline" className={`gap-1 border-amber-500/60 text-amber-700 dark:text-amber-400 ${className ?? ''}`}>
        <AlertTriangle className="size-3" aria-hidden />Ei vastuuohjaajaa
    </Badge>
);

const StudentList = () => {
    const { loading, error, data } = useQuery(GET_STUDENTS);
    const navigate = useNavigate()
    const [onlyWithoutAdvisor, setOnlyWithoutAdvisor] = useState(false)

    const students = useMemo<ParsedStudent[]>(() => (data?.students?.students ?? []).map((student: Student) => ({
        ...student,
        fullName: `${student.firstName} ${student.lastName}`,
        advisorName: student.advisor ? `${student.advisor.firstName} ${student.advisor.lastName}` : '',
    })), [data])
    // A mallioppilas needs no vastuuohjaaja.
    const needsAdvisor = (s: ParsedStudent) => !s.advisor && !s.isSample
    const withoutAdvisor = students.filter(needsAdvisor).length
    const shown = onlyWithoutAdvisor ? students.filter(needsAdvisor) : students

    if (loading) return <p>Loading...</p>;
    if (error) return <p>Error: {error.message}</p>;

    return (
        <div className="space-y-2">
            {withoutAdvisor > 0 && (
                <div role="status" className="flex flex-wrap items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                    <AlertTriangle className="size-4 text-amber-600" aria-hidden />
                    <span className="flex-1">
                        {withoutAdvisor === 1 ? '1 opiskelijalla' : `${withoutAdvisor} opiskelijalla`} ei ole vastuuohjaajaa.
                    </span>
                    <Button size="sm" variant="outline" onClick={() => setOnlyWithoutAdvisor(v => !v)} aria-pressed={onlyWithoutAdvisor}>
                        {onlyWithoutAdvisor ? 'Näytä kaikki' : 'Näytä vain nämä'}
                    </Button>
                    <Button size="sm" variant="ghost" asChild>
                        <Link to="/teacherdashboard/advisees">Aseta ryhmälle</Link>
                    </Button>
                </div>
            )}
            <DataTable<ParsedStudent> headerCells={headerCells} data={shown} searchKey="students">
                {(rows) =>
                    <TableBody>
                        {rows.map((student: ParsedStudent) => (
                            <TableRow key={student.id}>
                                <TableCell>
                                    <Link to={`/teacherdashboard/students/${student.id}`} className="font-medium underline-offset-4 hover:underline">
                                        {student.fullName}
                                    </Link>
                                    {student.isSample && <Badge variant="secondary" className="ml-2" title="Mallioppilas: näytä OSSIa opiskelijan näkökulmasta">Malli</Badge>}
                                    {/* On a narrow screen the column is hidden: the mark is beside the name. */}
                                    {needsAdvisor(student) && <NoAdvisor className="ml-2 md:hidden" />}
                                </TableCell>
                                <TableCell className={WIDE_ONLY}>{student.groupId}</TableCell>
                                <TableCell className={WIDE_ONLY}>{student.studyingQualificationTitle?.name ?? ''}</TableCell>
                                <TableCell className={WIDE_ONLY}>{student.advisor ? student.advisorName : needsAdvisor(student) ? <NoAdvisor /> : ''}</TableCell>
                                <TableCell>
                                    <RowActions
                                        name={student.fullName}
                                        details={[
                                            { label: "Ryhmä", value: student.groupId },
                                            { label: "Ammattinimike", value: student.studyingQualificationTitle?.name },
                                            { label: "Vastuuohjaaja", value: student.advisorName || 'Ei vastuuohjaajaa' },
                                        ]}
                                        actions={[
                                            { label: "Tiedot", icon: <Info />, onClick: () => navigate(`/teacherdashboard/students/${student.id}`) },
                                        ]}
                                    />
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>}
            </DataTable>
        </div>
    );
};

export default StudentList;
