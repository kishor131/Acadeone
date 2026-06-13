import { Routes, Route, Navigate } from "react-router-dom";

/* Auth */
import StudentLogin from "./components/Login";
import StudentRegister from "./components/Register";

/* Layouts */
import DashboardLayout from "./components/layout/DashboardLayout";
import LostFoundLayout from "./components/layout/LostFoundLayout";

/* Student */
import StudentOverview from "./pages/student/StudentOverview";
import SubmitAssignment from "./pages/student/SubmitAssignment";
import ExamPage from "./pages/student/ExamPage";
import Performance from "./pages/student/Performance";
import StudentProfile from "./pages/student/StudentProfile";
import Attendances from "./pages/student/Attendances";
import TakeExam from "./pages/student/TakeExam";


/* Teacher */
import TeacherOverview from "./pages/teacher/TeacherOverview";
import CreateExam from "./pages/teacher/CreateExam";
import ManageAssignments from "./pages/teacher/ManageAssignments";
import ManageExams from "./pages/teacher/ManageExams";
import TeacherProfile from "./pages/teacher/TeacherProfile";
import Attendance from "./pages/teacher/Attendance";
import TeacherPendingApproval from './pages/teacher/TeacherPendingApproval';
import ProctoringReports from "./pages/teacher/ProctoringReports";
import MyClassesSchedule from './pages/teacher/Myclasseschedule';
import TeacherNotes from "./pages/teacher/TeacherNotes";
import Livedashboard from "./pages/teacher/LiveDashboard";

/* Admin */
import AdminOverview from "./pages/Admin/AdminOverview";
import AdminProfile from "./pages/Admin/AdminProfile";
import Users from "./pages/Admin/Users";
import Courses from "./pages/Admin/Courses";
import Permission from "./pages/Admin/Permission";

/* Lost & Found */
import ReportLost from "./pages/Lostandfound/ReportLost";
import ReportFound from "./pages/Lostandfound/ReportFound";
import Matches from "./pages/Lostandfound/Matches";
import MyReports from "./pages/Lostandfound/MyReports";
import AdminManagement from "./pages/Lostandfound/AdminManagement";
import AdminClaims from "./pages/Lostandfound/AdminClaims";
import AdminUsers from "./pages/Lostandfound/AdminUsers";
import AdminPanel from "./pages/Lostandfound/Adminpanel";
import UserPanel from "./pages/Lostandfound/Userpanel";
import Chat from "./pages/Lostandfound/Chat";

function App() {
  return (
    <Routes>

      {/* ================= AUTH ================= */}

      <Route path="/" element={<StudentLogin />} />
      <Route path="/register" element={<StudentRegister />} />

      {/* ================= STUDENT ================= */}

      <Route path="/student" element={<DashboardLayout />}>
        <Route index element={<StudentOverview />} />
        <Route path="submit-assignment" element={<SubmitAssignment />} />
        <Route path="exam-page" element={<ExamPage />} />
        <Route path="performance" element={<Performance />} />
        <Route path="profile" element={<StudentProfile />} />
        <Route path="attendances" element={<Attendances />} />
        <Route path="exam/:id" element={<TakeExam />} />

      </Route>

      {/* ================= TEACHER ================= */}

      <Route path="/teacher" element={<DashboardLayout />}>
      
        <Route index element={<TeacherOverview />} />
        
        <Route path="create-exam" element={<CreateExam />} />
        <Route path="pending-approval" element={<TeacherPendingApproval />} />
        <Route path="manage-assignments" element={<ManageAssignments />} />
        <Route path="manage-exams" element={<ManageExams />} />
        <Route path="submit-assignment" element={<SubmitAssignment />} />
        <Route path="profile" element={<TeacherProfile />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path= "proctoringreports"element={<ProctoringReports />} />
        <Route path= "myclasseschedule"element={<MyClassesSchedule />}/>
        <Route path= "notes-upload" element={<TeacherNotes />} />
        <Route path= "livedashboard" element={<Livedashboard />} />
      </Route>

      {/* ================= ADMIN ================= */}

      <Route path="/admin" element={<DashboardLayout />}>
        <Route index element={<AdminOverview />} />
        <Route path="users" element={<Users />} />
        <Route path="courses" element={<Courses />} />
        <Route path="permissions" element={<Permission />} />
        <Route path="profile" element={<AdminProfile />} />
      </Route>

      {/* ================= LOST & FOUND ================= */}

<Route path="/lost-and-found" element={<LostFoundLayout />}>

  {/* Admin Dashboard */}
  <Route path="dashboard/admin" element={<AdminPanel />} />
  
  {/* User Dashboard */}
  <Route index element={<UserPanel />} />

  {/* User Routes */}
  <Route path="report-lost" element={<ReportLost />} />
  <Route path="report-found" element={<ReportFound />} />
 <Route path="matches" element={<Matches />} />

  <Route path="chat/:itemId/:matchedItemId" element={<Chat />} />
  <Route path="my-reports" element={<MyReports />} />

  {/* Admin Routes */}
  <Route path="manage-items" element={<AdminManagement />} />
  <Route path="manage-users" element={<AdminUsers />} />
  <Route path="view-claims" element={<AdminClaims />} />

</Route>

      {/* ================= LOST & FOUND REDIRECTS ================= */}

      <Route
        path="/student/lost-and-found"
        element={<Navigate to="/lost-and-found" replace />}
      />

      <Route
        path="/teacher/lost-and-found"
        element={<Navigate to="/lost-and-found" replace />}
      />

      <Route
        path="/admin/lost-and-found"
        element={<Navigate to="/lost-and-found" replace />}
      />

      {/* ================= 404 ================= */}

      <Route path="*" element={<div>404 - Page Not Found</div>} />

    </Routes>
  );
}

export default App;