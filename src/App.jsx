
import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

/* =================================
   SHARED COMPONENTS
================================= */

import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import MarketingPage from './components/MarketingSections'

/* =================================
   PUBLIC PAGES
================================= */

import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'

/* =================================
   SHARED AUTHENTICATED PAGES
================================= */

import Jobs from './pages/Jobs'
import JobDetails from './pages/JobDetails'

/* =================================
   CANDIDATE PAGES
================================= */

import CandidateDashboard from './pages/CandidateDashboard'
import MyProfile from './pages/MyProfile'
import Apply from './pages/Apply'

/* =================================
   RECRUITER PAGES
================================= */

import RecruiterDashboard from './pages/RecruiterDashboard'
import PostJob from './pages/PostJob'
import ManageJobs from './pages/ManageJobs'
import ReviewApplicants from './pages/ReviewApplicants'
import CandidateProfile from './pages/CandidateProfile'
import ScheduleInterview from './pages/ScheduleInterview'
import Interviews from './pages/Interviews'

/* =================================
   AUTHENTICATION CONFIGURATION
================================= */

const SESSION_KEY = 'hireai_current_user'

const VALID_ROLES = [
  'candidate',
  'recruiter',
]

function getCurrentUser() {
  try {
    const savedUser =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY)

    if (!savedUser) return null

    const user = JSON.parse(savedUser)

    if (
      !user ||
      typeof user !== 'object' ||
      !user.id ||
      typeof user.email !== 'string' ||
      !user.email.trim() ||
      !VALID_ROLES.includes(user.accountType)
    ) {
      return null
    }

    return user
  } catch {
    return null
  }
}

/* =================================
   GUEST-ONLY ROUTES
================================= */

function GuestRoute({ children }) {
  const currentUser = getCurrentUser()

  if (currentUser) {
    const dashboardPath =
      currentUser.accountType === 'recruiter'
        ? '/recruiter-dashboard'
        : '/candidate-dashboard'

    return (
      <Navigate
        to={dashboardPath}
        replace
      />
    )
  }

  return children
}

/* =================================
   MAIN APPLICATION
================================= */

function App() {
  return (
    <>
      <Navbar />

      <Routes>

        {/* ================================
            PUBLIC ROUTES
        ================================= */}

        <Route
          path="/"
          element={<Home />}
        />

        <Route
          path="/platform-features"
          element={
            <MarketingPage type="overview" />
          }
        />

        {/* ================================
            GUEST-ONLY AUTHENTICATION ROUTES
        ================================= */}

        <Route
          path="/login"
          element={
            <GuestRoute>
              <Login />
            </GuestRoute>
          }
        />

        <Route
          path="/register"
          element={
            <GuestRoute>
              <Register />
            </GuestRoute>
          }
        />

        <Route
          path="/forgot-password"
          element={
            <GuestRoute>
              <ForgotPassword />
            </GuestRoute>
          }
        />

        {/* ================================
            SHARED PROTECTED ROUTES
        ================================= */}

        <Route
          path="/jobs"
          element={
            <ProtectedRoute
              allowedRole={[
                'candidate',
                'recruiter',
              ]}
            >
              <Jobs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/jobs/:id"
          element={
            <ProtectedRoute
              allowedRole={[
                'candidate',
                'recruiter',
              ]}
            >
              <JobDetails />
            </ProtectedRoute>
          }
        />

        {/* ================================
            CANDIDATE ROUTES
        ================================= */}

        <Route
          path="/candidate-dashboard"
          element={
            <ProtectedRoute
              allowedRole="candidate"
            >
              <CandidateDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-profile"
          element={
            <ProtectedRoute
              allowedRole="candidate"
            >
              <MyProfile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/apply/:id"
          element={
            <ProtectedRoute
              allowedRole="candidate"
            >
              <Apply />
            </ProtectedRoute>
          }
        />

        {/* ================================
            RECRUITER ROUTES
        ================================= */}

        <Route
          path="/recruiter-dashboard"
          element={
            <ProtectedRoute
              allowedRole="recruiter"
            >
              <RecruiterDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/post-job"
          element={
            <ProtectedRoute
              allowedRole="recruiter"
            >
              <PostJob />
            </ProtectedRoute>
          }
        />

        <Route
          path="/manage-jobs"
          element={
            <ProtectedRoute
              allowedRole="recruiter"
            >
              <ManageJobs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/review-applicants"
          element={
            <ProtectedRoute
              allowedRole="recruiter"
            >
              <ReviewApplicants />
            </ProtectedRoute>
          }
        />

        <Route
          path="/candidate-profile/:id"
          element={
            <ProtectedRoute
              allowedRole="recruiter"
            >
              <CandidateProfile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/schedule-interview"
          element={
            <ProtectedRoute
              allowedRole="recruiter"
            >
              <ScheduleInterview />
            </ProtectedRoute>
          }
        />

        <Route
          path="/interviews"
          element={
            <ProtectedRoute
              allowedRole="recruiter"
            >
              <Interviews />
            </ProtectedRoute>
          }
        />

        {/* ================================
            LEGACY ROUTE REDIRECTION
        ================================= */}

        <Route
          path="/candidates"
          element={
            <Navigate
              to="/platform-features"
              replace
            />
          }
        />

        <Route
          path="/recruiters"
          element={
            <Navigate
              to="/platform-features"
              replace
            />
          }
        />

        <Route
          path="/post-jobs-info"
          element={
            <Navigate
              to="/platform-features"
              replace
            />
          }
        />

        <Route
          path="/candidate-reach"
          element={
            <Navigate
              to="/platform-features"
              replace
            />
          }
        />

        <Route
          path="/our-community"
          element={
            <Navigate
              to="/platform-features"
              replace
            />
          }
        />

        {/* ================================
            UNKNOWN ROUTES
        ================================= */}

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />

      </Routes>
    </>
  )
}

export default App
