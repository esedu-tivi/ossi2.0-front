import { useQuery } from '@apollo/client';
import { GET_STUDENT_STUDY_PLAN } from '@/graphql/GetStudyPlan';
import StudyPlan from './StudyPlan';
import CompletionChange from './CompletionChange';
import TitleChange, { type EditableStudent } from './TitleChange';

// A student's study plan for a teacher (StudentInfo > HOKS), with the button for changing the
// student's path beside the tutkintonimike and how the student completes the qualification.
const StudentStudyPlan = ({ studentId }: { studentId: string }) => {
  const { data, loading, error } = useQuery(GET_STUDENT_STUDY_PLAN, {
    variables: { studentId },
    fetchPolicy: 'cache-and-network',
  });

  if (loading && !data) return <p className="p-4">Ladataan opintosuunnitelmaa...</p>;
  if (error) return <p className="p-4 text-destructive">Opintosuunnitelman haku epäonnistui: {error.message}</p>;

  const student = data?.student?.student as EditableStudent | undefined;
  if (!student) return <p className="p-4">Opiskelijaa ei löytynyt.</p>;

  return (
    // Units are added and removed in the study plan, once the student has a peruste.
    <StudyPlan
      student={student}
      canAcknowledge
      unitOptions={student.studyingQualification ? student.studyingQualification.units ?? [] : undefined}
      titleAction={<TitleChange student={student} />}
      completionAction={<CompletionChange student={student} />}
    />
  );
};

export default StudentStudyPlan;
