import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import Internships from "./Internships";
import StudentStudyPlan from "@/components/StudyPlan/StudentStudyPlan";
import StudentProjectsPath from "./StudentProjectsPath";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@apollo/client";
import { GET_STUDENT } from "../../graphql/GetStudent";
import { Student } from "../../types";
import BackButton from "@/components/common/back-button";
import StudentWorktime from "@/components/Worktime/StudentWorktime";
import ActivityLog from "@/components/ActivityLog/ActivityLog";

const StudentInfo = () => {
  const { studentId } = useParams()
  // A link can open a tab, e.g. ?tab=projektit from the projects to review.
  const [searchParams] = useSearchParams()
  // The HOKS is the student's real study plan; the former "opinnot" tab showed example data.
  const tabs = ["hoks", "projektit", "harjoittelujaksot", "tyoaika", "toimintaloki"]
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
      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="hoks">HOKS</TabsTrigger>
          <TabsTrigger value="projektit">Projektit</TabsTrigger>
          <TabsTrigger value="harjoittelujaksot">Harjoittelujaksot</TabsTrigger>
          <TabsTrigger value="tyoaika">Työaika</TabsTrigger>
          <TabsTrigger value="toimintaloki">Toimintaloki</TabsTrigger>
        </TabsList>
        <TabsContent value="hoks">
          <StudentStudyPlan studentId={String(studentId)} />
        </TabsContent>
        <TabsContent value="projektit">
          <StudentProjectsPath student={student} />
        </TabsContent>
        <TabsContent value="harjoittelujaksot">
          <Internships student={student} />
        </TabsContent>
        <TabsContent value="tyoaika">
          <StudentWorktime studentId={String(studentId)} />
        </TabsContent>
        <TabsContent value="toimintaloki">
          <ActivityLog studentId={String(studentId)} viewer="teacher" />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default StudentInfo
