import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import ToastProvider from '../components/ui/ToastProvider.jsx'
import AuthProvider from '../features/auth/AuthProvider.jsx'
import { GuestRoute, ProtectedRoute } from '../features/auth/RouteGuards.jsx'
import RoleRoute from '../features/auth/RoleRoute.jsx'
import ExamAccessRoute from '../features/exams/ExamAccessRoute.jsx'
import { outcomes, topics } from '../features/question-bank/catalogs.js'
import { graceRequests, recheckingRequests } from '../features/results/requestKinds.js'
import ResultAccessRoute from '../features/results/ResultAccessRoute.jsx'
import AccountPage from '../pages/account/AccountPage.jsx'
import AcademicPages from '../pages/academic/AcademicPages.jsx'
import AuditLogPage from '../pages/audit/AuditLogPage.jsx'
import AuditLogsPage from '../pages/audit/AuditLogsPage.jsx'
import DashboardPage from '../pages/dashboard/DashboardPage.jsx'
import ExamPage from '../pages/exams/ExamPage.jsx'
import ExamsPage from '../pages/exams/ExamsPage.jsx'
import AttendancePage from '../pages/invigilation/AttendancePage.jsx'
import ExamInvigilatorsPage from '../pages/invigilation/ExamInvigilatorsPage.jsx'
import IncidentPage from '../pages/invigilation/IncidentPage.jsx'
import IncidentsPage from '../pages/invigilation/IncidentsPage.jsx'
import InvigilationPage from '../pages/invigilation/InvigilationPage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'
import NotificationsPage from '../pages/notifications/NotificationsPage.jsx'
import PaperPage from '../pages/papers/PaperPage.jsx'
import PaperPrintPage from '../pages/papers/PaperPrintPage.jsx'
import PapersPage from '../pages/papers/PapersPage.jsx'
import CatalogPage from '../pages/question-bank/CatalogPage.jsx'
import QuestionPage from '../pages/question-bank/QuestionPage.jsx'
import QuestionsPage from '../pages/question-bank/QuestionsPage.jsx'
import ExamPerformancePage from '../pages/reports/ExamPerformancePage.jsx'
import ReportPage from '../pages/reports/ReportPage.jsx'
import GradebookPage from '../pages/results/GradebookPage.jsx'
import MarksPage from '../pages/results/MarksPage.jsx'
import RequestPage from '../pages/results/RequestPage.jsx'
import {
  AllResultsPage,
  MyResultsPage,
  RequestsPage,
  ResultsHomePage,
} from '../pages/results/ResultListPages.jsx'
import ResultPage from '../pages/results/ResultPage.jsx'
import RoomPage from '../pages/seating/RoomPage.jsx'
import RoomsPage from '../pages/seating/RoomsPage.jsx'
import SeatingPage from '../pages/seating/SeatingPage.jsx'
import SeatingPlanPage from '../pages/seating/SeatingPlanPage.jsx'
import SeatingPrintPage from '../pages/seating/SeatingPrintPage.jsx'
import ImportStudentsPage from '../pages/users/ImportStudentsPage.jsx'
import UserDetailPage from '../pages/users/UserDetailPage.jsx'
import UsersPage from '../pages/users/UsersPage.jsx'
import {
  ACCOUNT_PATH,
  DASHBOARD_PATH,
  findItemByPath,
  LOGIN_PATH,
  NOTIFICATIONS_PATH,
} from './navigation.js'

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<GuestRoute />}>
              <Route path={LOGIN_PATH} element={<LoginPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              {/* Documents to print, without the menus around them. */}
              <Route element={<RoleRoute item={findItemByPath('/paper-moderation')} />}>
                <Route path="/paper-moderation/:paperId/print/:versionId" element={<PaperPrintPage />} />
              </Route>
              <Route element={<ExamAccessRoute need="canSeeRooms" fallback="/seating" />}>
                <Route path="/seating/:examId/print" element={<SeatingPrintPage />} />
              </Route>

              <Route element={<DashboardLayout />}>
                <Route index element={<Navigate to={DASHBOARD_PATH} replace />} />
                <Route path={DASHBOARD_PATH} element={<DashboardPage />} />
                <Route path={ACCOUNT_PATH} element={<AccountPage />} />
                <Route path={NOTIFICATIONS_PATH} element={<NotificationsPage />} />
                <Route element={<RoleRoute item={findItemByPath('/users')} />}>
                  <Route path="/users" element={<UsersPage />} />
                  <Route path="/users/import" element={<ImportStudentsPage />} />
                  <Route path="/users/:userId" element={<UserDetailPage />} />
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/academics')} />}>
                  <Route path="/academics/:resource?/:recordId?" element={<AcademicPages />} />
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/question-bank')} />}>
                  <Route path="/question-bank" element={<QuestionsPage />} />
                  <Route path="/question-bank/questions/:questionId" element={<QuestionPage />} />
                  <Route path="/question-bank/topics" element={<CatalogPage key="topics" catalog={topics} />} />
                  <Route path="/question-bank/outcomes" element={<CatalogPage key="outcomes" catalog={outcomes} />} />
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/paper-moderation')} />}>
                  <Route path="/paper-moderation" element={<PapersPage />} />
                  <Route path="/paper-moderation/:paperId" element={<PaperPage />} />
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/exam-scheduling')} />}>
                  <Route path="/exam-scheduling" element={<ExamsPage />} />
                  <Route path="/exam-scheduling/:examId" element={<ExamPage />} />
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/seating')} />}>
                  <Route path="/seating" element={<SeatingPage />} />
                  <Route element={<ExamAccessRoute need="canSeeRooms" fallback="/seating" />}>
                    <Route path="/seating/rooms" element={<RoomsPage />} />
                    <Route path="/seating/rooms/:roomId" element={<RoomPage />} />
                    <Route path="/seating/:examId" element={<SeatingPlanPage />} />
                  </Route>
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/invigilation')} />}>
                  <Route path="/invigilation" element={<InvigilationPage />} />
                  <Route path="/invigilation/incidents" element={<IncidentsPage />} />
                  <Route path="/invigilation/incidents/:incidentId" element={<IncidentPage />} />
                  <Route path="/invigilation/:examId/attendance" element={<AttendancePage />} />
                  <Route element={<ExamAccessRoute need="canManage" fallback="/invigilation" />}>
                    <Route path="/invigilation/:examId" element={<ExamInvigilatorsPage />} />
                  </Route>
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/results')} />}>
                  <Route path="/results" element={<ResultsHomePage />} />
                  <Route path="/results/:resultId" element={<ResultPage />} />
                  <Route path="/results/rechecking" element={<RequestsPage kind={recheckingRequests} />} />
                  <Route path="/results/rechecking/:requestId" element={<RequestPage kind={recheckingRequests} />} />
                  <Route element={<ResultAccessRoute need="isStudent" />}>
                    <Route path="/results/mine" element={<MyResultsPage />} />
                  </Route>
                  <Route element={<ResultAccessRoute need="isStaff" />}>
                    <Route path="/results/all" element={<AllResultsPage />} />
                    <Route path="/results/exams/:examId" element={<GradebookPage />} />
                  </Route>
                  <Route element={<ResultAccessRoute need="canGrade" />}>
                    <Route path="/results/exams/:examId/students/:enrollmentId" element={<MarksPage />} />
                  </Route>
                  <Route element={<ResultAccessRoute need="canSeeGrace" />}>
                    <Route path="/results/grace-marks" element={<RequestsPage kind={graceRequests} />} />
                    <Route path="/results/grace-marks/:requestId" element={<RequestPage kind={graceRequests} />} />
                  </Route>
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/reports')} />}>
                  <Route path="/reports" element={<ExamPerformancePage />} />
                  <Route path="/reports/:reportKey" element={<ReportPage />} />
                </Route>
                <Route element={<RoleRoute item={findItemByPath('/audit-logs')} />}>
                  <Route path="/audit-logs" element={<AuditLogsPage />} />
                  <Route path="/audit-logs/:entryId" element={<AuditLogPage />} />
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
