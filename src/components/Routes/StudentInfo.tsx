import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import Internships from "./Internships";
import StudentStudyPlan from "@/components/StudyPlan/StudentStudyPlan";
import StudentProjectsPath from "./StudentProjectsPath";
import TeacherStudentBoard from "./TeacherStudentBoard";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@apollo/client";
import { GET_STUDENT } from "../../graphql/GetStudent";
import { Student } from "../../types";
import BackButton from "@/components/common/back-button";
import StudentWorktime from "@/components/Worktime/StudentWorktime";
import ActivityLog from "@/components/ActivityLog/ActivityLog";
import StudentProfileSummary from "@/components/Profile/StudentProfileSummary";
import StudentAdvisingCard from "@/components/Advising/StudentAdvisingCard";
import StudyScheduleTab from "@/components/StudySchedule/StudyScheduleTab";

const StudentInfo = () => {
  const { studentId } = useParams()
  // A link can open a tab, e.g. ?tab=projects from the projects to review.
  const [searchParams] = useSearchParams()
  // The HOKS is the student's real study plan; the former "studies" tab showed example data.
  const tabs = ["hoks", "schedule", "board", "projects", "internships", "worktime", "activity"]
  const initialTab = tabs.includes(searchParams.get("tab") ?? "") ? searchParams.get("tab")! : "hoks"

  const { data, loading, error } = useQuery(GET_STUDENT, { variables: { studentId } })

  if (loading) {
    return <p className="p-4">Loading...</p>
  }
  if (error) {
    return <p className="p-4">Error: {error.message}</p>
  }

  const student: Student = data.student?.student

  return (
    <div>
      <BackButton />
      <StudentProfileSummary studentId={String(studentId)} />
      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="hoks">HOKS</TabsTrigger>
          <TabsTrigger value="schedule">Etenemissuunnitelma</TabsTrigger>
          <TabsTrigger value="board">Seinä</TabsTrigger>
          <TabsTrigger value="projects">Projektit</TabsTrigger>
          <TabsTrigger value="internships">Harjoittelujaksot</TabsTrigger>
          <TabsTrigger value="worktime">Työaika</TabsTrigger>
          <TabsTrigger value="activity">Toimintaloki</TabsTrigger>
        </TabsList>
        <TabsContent value="hoks" className="space-y-4">
          {/* The vastuuohjaaja and HOKS discussions, then the study plan. */}
          <StudentAdvisingCard studentId={String(studentId)} />
          <StudentStudyPlan studentId={String(studentId)} />
        </TabsContent>
        {/* Kept mounted, so that unsaved changes are not lost when another tab is opened. */}
        <TabsContent value="schedule" forceMount className="data-[state=inactive]:hidden">
          <StudyScheduleTab studentId={String(studentId)} />
        </TabsContent>
        <TabsContent value="board">
          <TeacherStudentBoard studentId={String(studentId)} />
        </TabsContent>
        <TabsContent value="projects">
          <StudentProjectsPath student={student} />
        </TabsContent>
        <TabsContent value="internships">
          <Internships student={student} />
        </TabsContent>
        <TabsContent value="worktime">
          <StudentWorktime studentId={String(studentId)} />
        </TabsContent>
        <TabsContent value="activity">
          <ActivityLog studentId={String(studentId)} viewer="teacher" />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default StudentInfo
