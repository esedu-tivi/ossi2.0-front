import { useEffect, useRef, useState } from 'react';
import { Routes, Route, useNavigate, useLocation, Outlet, Navigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { useAuth } from './utils/auth-context';
import { USER_SETUP } from './graphql/UserSetup';

import TeacherDashboard from './components/Routes/teacherDashboard';
import StudentDashboard from './components/Routes/studentDashboard';
import StudentInternships from './components/Routes/studentDashboard/StudentInternships';
import StudentStudies from './components/Routes/studentDashboard/StudentStudies';
import StudentInternshipDiary from './components/Routes/studentDashboard/StudentInternshipDiary';
import ProtectedRoute from './ProtectedRoute';
import Login from './components/Login';
import TeacherProjectsView from './components/Routes/TeacherProjectsView';
import CreateProject from './components/Routes/CreateProject';
import AppLayout from './components/layout/app-layout';
import ProjectDetails from './components/Routes/ProjectDetails';
import EditProject from './components/Routes/EditProject';
import QualificationUnitPartList from './components/QualificationUnitPartList';
import QualificationUnitPartDetails from './components/Routes/QualificationUnitPartDetails';
import CreatePart from './components/Routes/CreatePart';
import EditPart from './components/Routes/EditPart';
import ReorderParts from './components/Routes/ReorderParts';
import NewUserLogin from './components/Routes/NewUserLogin';
import Workplaces from './components/Routes/Workplaces';
import TeacherSettings from './components/Routes/TeacherSettings';
import OwnProfile from './components/Routes/OwnProfile';
import UserProfilePage from './components/Routes/UserProfilePage';
import StudentTeachers from './components/Routes/studentDashboard/StudentTeachers';
import ProjectReview from './components/Review/ProjectReview';
import StaffManagement from './components/Staff/StaffManagement';
import SchoolHolidaysPage from './components/Holidays/SchoolHolidaysPage';
import DemosPage from './components/Demos/DemosPage';
import ExternalLaunch from './components/ExternalServices/ExternalLaunch';
import ExternalServicesPage from './components/ExternalServices/ExternalServicesPage';
import SampleStudentsPage from './components/SampleStudents/SampleStudentsPage';
import FeedbackPage from './components/Feedback/FeedbackPage';
import OpenSampleStudent from './components/SampleStudents/OpenSampleStudent';
import { AFTER_LOGIN } from './components/ExternalServices/launch';
import InternalLinkRedirect from './components/Routes/InternalLinkRedirect';
import StudentThemePage from './components/Routes/studentDashboard/StudentThemePage';
import StudentProjectPage from './components/Routes/studentDashboard/StudentProjectPage';
import PendingApproval from './components/Staff/PendingApproval';
import RequireTeacherRole from './components/Staff/RequireTeacherRole';
import { useTeacherRole } from './hooks/useTeacherRole';
import StudentInfo from './components/Routes/StudentInfo';
import MyAdvisees from './components/Routes/MyAdvisees';
import InstructionsPage from './components/Instructions/InstructionsPage';
import CurriculumEditor from './components/Curriculum/CurriculumEditor';
import InstructionPage from './components/Instructions/InstructionPage';
import InstructionEditor from './components/Instructions/InstructionEditor';
import TeacherInternship from './components/Routes/TeacherInternship';
import AllInternships from './components/Routes/AllInternships';
import Workplace from './components/Routes/Workplace';
import JobSupervisor from './components/Routes/JobSupervisor';
import QualificationList from './components/Qualifications/QualificationList';
import QualificationDetails from './components/Qualifications/QualificationDetails';
import AdminActivityLog from './components/ActivityLog/AdminActivityLog';
import SupervisorLayout from './components/JobSupervisorAccess/SupervisorLayout';
import MagicLinkVerify from './components/JobSupervisorAccess/MagicLinkVerify';
import SupervisorLogin from './components/JobSupervisorAccess/SupervisorLogin';
import SupervisorHome from './components/JobSupervisorAccess/SupervisorHome';
import SupervisorInternship from './components/JobSupervisorAccess/SupervisorInternship';
import { SUPERVISOR_HOME, SUPERVISOR_LOGIN } from './components/JobSupervisorAccess/supervisor-paths';

// A teacher who opens another address (e.g. after logging in) is taken to the front page.
// Pages that can be opened from a link, e.g. a notification, must be listed here.
const TEACHER_PATHS = [
    '/teacherdashboard',
    '/teacherprojects',
    '/qualificationunitparts',
    '/qualifications',
    '/workplaces',
    '/jobsupervisors',
    '/review',
    '/settings',
    '/users',
    '/activity',
    '/pending',
    '/themes',
    '/projects',
    '/instructions',
    '/curriculum',
    '/holidays',
    '/demos',
    '/launch/',
    '/external-services',
    '/sample-students',
    '/feedback',
];

// Job supervisor pages (harjoittelujakso) have their own login; a logged-in teacher or
// student who opens one is not taken to their own front page.
const SUPERVISOR_PATHS = [SUPERVISOR_HOME, '/auth/magic-link'];

const App = () => {
    const { isAuthenticated, role } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const hasRedirectedRef = useRef(false);
    const { isPending, role: teacherRole } = useTeacherRole();

    // A teacher waiting for approval sees only the waiting page; once approved, the front page.
    useEffect(() => {
        if (role !== 'teacher' || !teacherRole) return;
        if (isPending && location.pathname !== '/pending') navigate('/pending', { replace: true });
        else if (!isPending && location.pathname === '/pending') navigate('/teacherdashboard', { replace: true });
    }, [role, teacherRole, isPending, location.pathname, navigate]);
    const [postLoginLoading, setPostLoginLoading] = useState(true);

    const { data: studentData, loading: studentLoading, error: studentError } = useQuery(USER_SETUP, {
        skip: !isAuthenticated,
        fetchPolicy: 'network-only',
    });

    useEffect(() => {
        if (!isAuthenticated) return;

        if (!studentLoading && (studentData || studentError)) {
            const timer = setTimeout(() => {
                setPostLoginLoading(false);
            }, 800);

            return () => clearTimeout(timer);
        }
    }, [isAuthenticated, studentLoading, studentData, studentError]);

    useEffect(() => {
        if (hasRedirectedRef.current) return;
        if (!isAuthenticated) return;
        if (SUPERVISOR_PATHS.some(path => location.pathname.startsWith(path))) return;
        if (studentLoading) return;
        if (!studentData || typeof studentData.amISetUp?.amISetUp !== 'boolean') return;

        const isTeacher = role === 'teacher';
        const isStudent = role === 'student';

        const isSetUp = studentData?.amISetUp?.amISetUp;

        // Came from an external service's login button (ProtectedRoute): continue there.
        const afterLogin = sessionStorage.getItem(AFTER_LOGIN);
        if (afterLogin && (isTeacher || isSetUp)) {
            sessionStorage.removeItem(AFTER_LOGIN);
            hasRedirectedRef.current = true;
            if (location.pathname !== afterLogin) navigate(afterLogin, { replace: true });
            return;
        }

        if (isTeacher && !TEACHER_PATHS.some(path => location.pathname.startsWith(path))) {
            navigate('/teacherdashboard');
            hasRedirectedRef.current = true;
        } else if (isStudent && !isSetUp && location.pathname !== '/studentdashboard/newuserlogin') {
            navigate('/studentdashboard/newuserlogin');
            hasRedirectedRef.current = true;
        } else if (isStudent && isSetUp && !['/studentdashboard', '/themes/', '/projects/', '/instructions', '/launch/'].some(path => location.pathname.startsWith(path))) {
            navigate('/studentdashboard');
            hasRedirectedRef.current = true;
        }
    }, [studentLoading, isAuthenticated, role, studentData, location.pathname, navigate]);

    const isSupervisorPage = SUPERVISOR_PATHS.some(path => location.pathname.startsWith(path));
    if (!isSupervisorPage && isAuthenticated && !studentError && (studentLoading || !studentData || postLoginLoading)) {
        return (
            <div className="flex h-screen items-center justify-center flex-col">
                <div className="bounce-spinner">
                    <div></div>
                    <div></div>
                    <div></div>
                </div>
                <p className="mt-4 text-muted-foreground">Ladataan käyttäjän tietoja...</p>
            </div>
        );
    }

    return (
        <Routes>
            <Route path="/" element={<Login />} />

            <Route element={<SupervisorLayout />}>
                <Route path="/auth/magic-link/verify" element={<MagicLinkVerify />} />
                <Route path={SUPERVISOR_HOME} element={<SupervisorHome />} />
                <Route path={`${SUPERVISOR_HOME}/internships/:id`} element={<SupervisorInternship />} />
                <Route path={SUPERVISOR_LOGIN} element={<SupervisorLogin />} />
            </Route>

            <Route
                path="/studentdashboard/newuserlogin"
                element={
                    <ProtectedRoute
                        element={<NewUserLogin />}
                    />
                }
            />

            <Route
                path="/teacherdashboard"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <TeacherDashboard />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/studentdashboard"
                element={
                    <ProtectedRoute
                        element={
                            <AppLayout>
                                <Outlet />
                            </AppLayout>
                        }
                    />
                }
            >
                <Route index element={<StudentDashboard />} />
                <Route path="internships" element={<StudentInternships />} />
                <Route path="internships/:id" element={<StudentInternshipDiary />} />
                <Route path="studies" element={<StudentStudies />} />
                <Route path="teachers" element={<StudentTeachers />} />
                {/* The former Finnish addresses, e.g. in bookmarks */}
                <Route path="harjoittelujaksot" element={<Navigate to="/studentdashboard/internships" replace />} />
                <Route path="opinnot" element={<Navigate to="/studentdashboard/studies" replace />} />
                <Route path="themes/:id" element={<StudentThemePage />} />
                <Route path="projects/:id" element={<StudentProjectPage />} />
            </Route>
            {/* OSSI's own links in themes and projects (issue #60), for teachers and students. */}
            <Route path="/themes/:id" element={<ProtectedRoute element={<InternalLinkRedirect kind="theme" />} />} />
            <Route path="/projects/:id" element={<ProtectedRoute element={<InternalLinkRedirect kind="project" />} />} />
            <Route
                path="/teacherprojects"
                element={
                    <ProtectedRoute
                        element={
                            <AppLayout>
                                <TeacherProjectsView />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/teacherprojects/new"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <RequireTeacherRole allow="admin"><CreateProject /></RequireTeacherRole>
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/teacherprojects/edit/:projectId"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <RequireTeacherRole allow="admin"><EditProject /></RequireTeacherRole>
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/teacherprojects/:projectId"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <ProjectDetails />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/qualifications"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <QualificationList />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/qualifications/:qualificationId"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <QualificationDetails />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/qualificationunitparts"
                element={
                    <ProtectedRoute
                        element={
                            <AppLayout>
                                <QualificationUnitPartList />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/qualificationunitparts/:partId"
                element={
                    <ProtectedRoute
                        element={
                            <AppLayout>
                                <QualificationUnitPartDetails />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/qualificationunitparts/new"
                element={
                    <ProtectedRoute
                        element={
                            <AppLayout>
                                <RequireTeacherRole allow="admin"><CreatePart /></RequireTeacherRole>
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/qualificationunitparts/edit/:partId"
                element={
                    <ProtectedRoute
                        element={
                            <AppLayout>
                                <RequireTeacherRole allow="admin"><EditPart /></RequireTeacherRole>
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/teacherdashboard/reorderparts"
                element={
                    <ProtectedRoute
                        element={
                            <AppLayout>
                                <RequireTeacherRole allow="admin"><ReorderParts /></RequireTeacherRole>
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/teacherdashboard/advisees"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <MyAdvisees />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/teacherdashboard/students/:studentId"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <StudentInfo />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/teacherdashboard/students/:studentId/internships/:internshipId"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <TeacherInternship />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/review/:studentId/:projectId"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <ProjectReview />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/users"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <RequireTeacherRole allow="admin"><StaffManagement /></RequireTeacherRole>
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/activity"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <RequireTeacherRole allow="admin"><AdminActivityLog /></RequireTeacherRole>
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/pending"
                element={<ProtectedRoute allowedRoles={["teacher"]} element={<PendingApproval />} />}
            />
            {/* The user's own profile, and others' profiles, for teachers and students. */}
            <Route path="/profile" element={<ProtectedRoute element={<AppLayout><OwnProfile /></AppLayout>} />} />
            <Route path="/profiles/:userId" element={<ProtectedRoute element={<AppLayout><UserProfilePage /></AppLayout>} />} />
            {/* Sisältöeditori: a qualification's units, themes and projects together, for admins. */}
            <Route path="/launch/:slug" element={<ProtectedRoute allowedRoles={["student", "teacher"]} element={<ExternalLaunch />} />} />
            <Route path="/external-services" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><RequireTeacherRole allow="admin"><ExternalServicesPage /></RequireTeacherRole></AppLayout>} />} />
            <Route path="/demos" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><DemosPage /></AppLayout>} />} />
            {/* Mallioppilaat: staff open a sample student's view in a new tab (OpenSampleStudent). */}
            <Route path="/sample-students" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><SampleStudentsPage /></AppLayout>} />} />
            <Route path="/sample-students/:id/open" element={<ProtectedRoute allowedRoles={["teacher"]} element={<OpenSampleStudent />} />} />
            {/* Ylläpito > Palautteet: admins make GitHub issues of the users' feedback. */}
            <Route path="/feedback" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><RequireTeacherRole allow="admin"><FeedbackPage /></RequireTeacherRole></AppLayout>} />} />
            <Route path="/holidays" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><RequireTeacherRole allow="admin"><SchoolHolidaysPage /></RequireTeacherRole></AppLayout>} />} />
            <Route path="/curriculum" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><RequireTeacherRole allow="admin"><CurriculumEditor /></RequireTeacherRole></AppLayout>} />} />
            {/* Ohjeet, for teachers and students; admins and teachers write them. */}
            <Route path="/instructions" element={<ProtectedRoute element={<AppLayout><InstructionsPage /></AppLayout>} />} />
            <Route path="/instructions/new" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><InstructionEditor /></AppLayout>} />} />
            <Route path="/instructions/:id" element={<ProtectedRoute element={<AppLayout><InstructionPage /></AppLayout>} />} />
            <Route path="/instructions/:id/edit" element={<ProtectedRoute allowedRoles={["teacher"]} element={<AppLayout><InstructionEditor /></AppLayout>} />} />
            <Route
                path="/settings"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <TeacherSettings />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/workplaces"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <Workplaces />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/internships"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <AllInternships />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/workplaces/:id"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <Workplace />
                            </AppLayout>
                        }
                    />
                }
            />
            <Route
                path="/jobsupervisors/:id"
                element={
                    <ProtectedRoute
                        allowedRoles={["teacher"]}
                        element={
                            <AppLayout>
                                <JobSupervisor />
                            </AppLayout>
                        }
                    />
                }
            />

        </Routes>
    );
};

export default App;
