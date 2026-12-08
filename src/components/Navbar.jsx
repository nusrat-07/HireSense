
import { useEffect, useState } from 'react'
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from 'react-router-dom'

const SESSION_KEY = 'hireai_current_user'
const TOKEN_KEY = 'hireai_access_token'

const VALID_ROLES = [
  'candidate',
  'recruiter',
]

function getCurrentUser() {
  try {
    const storage = sessionStorage.getItem(SESSION_KEY)
      ? sessionStorage
      : localStorage

    const savedUser = storage.getItem(SESSION_KEY)

    if (!savedUser) return null

    const user = JSON.parse(savedUser)

    const role = user?.accountType || user?.role

    const token =
      user?.access_token ||
      user?.accessToken ||
      user?.token ||
      storage.getItem(TOKEN_KEY)

    if (
      !user ||
      typeof user !== 'object' ||
      !user.id ||
      !user.email ||
      !VALID_ROLES.includes(role) ||
      !token
    ) {
      return null
    }

    return {
      ...user,
      accountType: role,
    }

  } catch (error) {
    console.error('Could not load current user:', error)
    return null
  }
}

function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()

  const [currentUser, setCurrentUser] = useState(
    getCurrentUser
  )

  useEffect(() => {
    setCurrentUser(getCurrentUser())
  }, [location.pathname])

  useEffect(() => {
    const handleAuthChange = () => {
      setCurrentUser(getCurrentUser())
    }

    window.addEventListener(
      'hireai-auth-change',
      handleAuthChange
    )

    window.addEventListener(
      'storage',
      handleAuthChange
    )

    window.addEventListener(
      'focus',
      handleAuthChange
    )

    return () => {
      window.removeEventListener(
        'hireai-auth-change',
        handleAuthChange
      )

      window.removeEventListener(
        'storage',
        handleAuthChange
      )

      window.removeEventListener(
        'focus',
        handleAuthChange
      )
    }
  }, [])

  const role = currentUser?.accountType

  const dashboardPath =
    role === 'recruiter'
      ? '/recruiter-dashboard'
      : '/candidate-dashboard'

  const firstName =
    currentUser?.name?.trim().split(/\s+/)[0] ||
    'Account'

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(SESSION_KEY)

    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)

    setCurrentUser(null)

    window.dispatchEvent(
      new Event('hireai-auth-change')
    )

    navigate('/', { replace: true })
  }

  const navClass = ({ isActive }) =>
    isActive ? 'hs-nav-active' : ''

  return (
    <nav className="navbar">

      <div className="nav-container">

        {/* LOGO */}

        <Link to="/" className="logo">
          HireSense
        </Link>

        {/* NAVIGATION */}

        <div className="nav-links">

          <NavLink
            to="/"
            end
            className={navClass}
          >
            Home
          </NavLink>

          <NavLink
            to="/jobs"
            className={navClass}
            onClick={(event) => {
              if (!currentUser) {
                event.preventDefault()
                navigate('/login')
              }
            }}
          >
            Jobs
          </NavLink>

          {/* GUEST LINKS */}

          {!currentUser && (
            <NavLink
              to="/platform-features"
              className={navClass}
            >
              Features
            </NavLink>
          )}

          {/* CANDIDATE LINKS */}

          {role === 'candidate' && (
            <>

              <NavLink
                to="/my-profile"
                className={navClass}
              >
                My Profile
              </NavLink>

              <NavLink
                to="/candidate-dashboard"
                className={navClass}
              >
                My Applications
              </NavLink>

              <NavLink
                to="/my-interviews"
                className={navClass}
              >
                My Interviews
              </NavLink>

            </>
          )}

          {/* RECRUITER LINKS */}

          {role === 'recruiter' && (
            <>

              <NavLink
                to="/post-job"
                className={navClass}
              >
                Post Job
              </NavLink>

              <NavLink
                to="/manage-jobs"
                className={navClass}
              >
                Manage Jobs
              </NavLink>

              <NavLink
                to="/review-applicants"
                className={navClass}
              >
                Applicants
              </NavLink>

              <NavLink
                to="/interviews"
                className={navClass}
              >
                Interviews
              </NavLink>

            </>
          )}

        </div>

        {/* ACCOUNT ACTIONS */}

        <div className="nav-actions">

          {currentUser ? (
            <>

              <span className="hs-nav-greeting">
                Welcome, {firstName}!
              </span>

              <Link
                to={dashboardPath}
                className="login-btn"
              >
                Dashboard
              </Link>

              <button
                type="button"
                className="get-started-btn"
                onClick={handleLogout}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Logout
              </button>

            </>
          ) : (
            <>

              <Link
                to="/login"
                className="login-btn"
              >
                Login
              </Link>

              <Link
                to="/register"
                className="get-started-btn"
              >
                Get Started
              </Link>

            </>
          )}

        </div>

      </div>

    </nav>
  )
}

export default Navbar
