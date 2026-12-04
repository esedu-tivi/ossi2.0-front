import { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client';
import { TableBody, TableRow, TableCell } from '@/components/ui/table';
import { Info } from 'lucide-react';
import { GET_STUDENTS } from '@/graphql/GetStudents';
import { Link, useNavigate } from 'react-router-dom';
import RowActions, { WIDE_ONLY } from '@/components/common/row-actions';
import DataTable, { type TableHeaderCell } from '@/components/common/data-table';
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
        label: "Ryhm\u00e4",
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
        id: 4,
        type: "search",
        // The name, the group or the tutkintonimike.
        searchPath: ["fullName", "groupId", "studyingQualificationTitle.name"],
        placeholder: "Hae nimi, ryhmä, nimike..."
    }
]

interface ParsedStudent extends Student {
    fullName: string
}

const StudentList = () => {
    //GraphQL query to fetch student data
    const { loading, error, data } = useQuery(GET_STUDENTS);
    const navigate = useNavigate()

    const [students, setStudents] = useState<ParsedStudent[]>([])

    useEffect(() => {
        if (data && !loading) {
            // Extract student data from the GraphQL data fetch
            const parsedStudents = data.students.students.map((student: Student) => ({
                ...student,
                fullName: `${student.firstName} ${student.lastName}`
            }
            ))
            setStudents(parsedStudents)
        }
    }, [data, loading])

    // Display loading message while fetching data
    // Display error message if fetching data fails
    if (loading) return <p>Loading...</p>;
    if (error) return <p>Error: {error.message}</p>;

    return (
        <DataTable<ParsedStudent> headerCells={headerCells} data={students} searchKey="students">
            {(rows) =>
                <TableBody>
                    {rows.map((student: ParsedStudent) => (
                        <TableRow key={student.id}>
                            <TableCell>
                                <Link to={`/teacherdashboard/students/${student.id}`} className="font-medium underline-offset-4 hover:underline">
                                    {student.fullName}
                                </Link>
                            </TableCell>
                            <TableCell className={WIDE_ONLY}>{student.groupId}</TableCell>
                            <TableCell className={WIDE_ONLY}>{student.studyingQualificationTitle?.name ?? ''}</TableCell>
                            <TableCell>
                                <RowActions
                                    name={student.fullName}
                                    details={[
                                        { label: "Ryhm\u00e4", value: student.groupId },
                                        { label: "Ammattinimike", value: student.studyingQualificationTitle?.name },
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
    );
};

export default StudentList;
