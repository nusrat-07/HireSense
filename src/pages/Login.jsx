import { useState } from 'react'
import {
  Link,
  useNavigate,
  useLocation,
} from 'react-router-dom'

const SESSION_KEY = 'hireai_current_user'

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://127.0.0.1:8001'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] =
    useState(false)

  const [rememberMe, setRememberMe] =
    useState(false)

  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (isSubmitting) return

    setError('')
    setIsSubmitting(true)

    try {
      const response = await fetch(
        `${API_URL.replace(/\/$/, '')}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string'
            ? data.detail
            : 'Please check your email and password.'
        )
      }

      const user = data.user

      if (
        !user?.user_id ||
        !data.access_token ||
        !['candidate', 'recruiter'].includes(user.role)
      ) {
        throw new Error('Invalid account response.')
      }

      const firstName = user.name
        .trim()
        .split(/\s+/)[0]

      const currentUser = {
        id: user.user_id,
        user_id: user.user_id,
        name: user.name,
        firstName,
        email: user.email,
        accountType: user.role,
        role: user.role,
        company: user.company_name || '',
        access_token: data.access_token,
        loggedInAt: new Date().toISOString(),
      }

      localStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(SESSION_KEY)

      localStorage.removeItem('hireai_access_token')
      sessionStorage.removeItem('hireai_access_token')

      const storage = rememberMe
        ? localStorage
        : sessionStorage

      storage.setItem(
        SESSION_KEY,
        JSON.stringify(currentUser)
      )

      storage.setItem(
        'hireai_access_token',
        data.access_token
      )

      window.dispatchEvent(
        new Event('hireai-auth-change')
      )

      const dashboardPath =
        user.role === 'recruiter'
          ? '/recruiter-dashboard'
          : '/candidate-dashboard'

      const allowedPaths =
        user.role === 'recruiter'
          ? [
              '/recruiter-dashboard',
              '/post-job',
              '/manage-jobs',
              '/review-applicants',
              '/candidate-profile',
              '/schedule-interview',
              '/interviews',
              '/jobs',
            ]
          : [
              '/candidate-dashboard',
              '/my-profile',
              '/jobs',
              '/apply',
            ]

      const from = location.state?.from

      const redirectPath =
        typeof from === 'string' &&
        !from.includes('\\') &&
        allowedPaths.some(
          (path) =>
            from === path ||
            from.startsWith(`${path}/`) ||
            from.startsWith(`${path}?`)
        )
          ? from
          : dashboardPath

      navigate(redirectPath, {
        replace: true,
        state: {
          loginSuccess: true,
          welcomeMessage: `Welcome, ${firstName}!`,
        },
      })
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Unable to connect to the server. Please make sure the backend is running.'
          : err.message || 'Login failed.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="hs-register-page">
      <div className="hs-register-layout">

        {/* LEFT INTRODUCTION */}

        <section className="hs-register-intro">

          <span className="hs-register-eyebrow">
            ✦ THE SMARTER WAY TO CONNECT
          </span>

          <h1>
            Your next
            <br />
            <em>chapter.</em>
          </h1>

          <p className="hs-register-description">
            Great careers and great teams start
            with the right connections. Sign in
            to continue your journey with HireSense.
          </p>

          <div className="hs-register-benefits">

            <div>
              <span>✓</span>
              Access your professional workspace
            </div>

            <div>
              <span>✓</span>
              Discover opportunities or hire talent
            </div>

            <div>
              <span>✓</span>
              Manage everything in one place
            </div>

          </div>

          <div className="hs-register-brand">

            <div className="hs-register-brand-icon">
              ✦
            </div>

            <div>
              <strong>HireSense</strong>

              <small>
                Where talent meets opportunity.
              </small>
            </div>

          </div>

        </section>

        {/* LOGIN CARD */}

        <section className="hs-register-card">

          <div className="hs-register-card-label">
            <span>✦</span>
            {' '}YOUR JOURNEY CONTINUES
          </div>

          <h2>Welcome to HireSense</h2>

          <p className="hs-register-card-subtitle">
            Sign in to access your account
            and continue your journey.
          </p>

          {error && (
            <div
              className="hs-register-error"
              role="alert"
            >
              {error}
            </div>
          )}

          <form
            className="hs-register-form"
            onSubmit={handleSubmit}
          >

            {/* EMAIL */}

            <div className="hs-register-field">

              <label htmlFor="login-email">
                Email address
              </label>

              <input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError('')
                }}
                autoComplete="email"
                required
              />

            </div>

            {/* PASSWORD */}

            <div className="hs-register-field">

              <label htmlFor="login-password">
                Password
              </label>

              <div className="hs-register-password-wrap">

                <input
                  id="login-password"
                  type={
                    showPassword
                      ? 'text'
                      : 'password'
                  }
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError('')
                  }}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword((v) => !v)
                  }
                  aria-label={
                    showPassword
                      ? 'Hide password'
                      : 'Show password'
                  }
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>

              </div>

            </div>

            {/* REMEMBER ME */}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                fontSize: '14px',
                margin: '8px 0 16px',
              }}
            >

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                }}
              >

                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) =>
                    setRememberMe(e.target.checked)
                  }
                  style={{
                    width: '16px',
                    height: '16px',
                    accentColor: '#e6007e',
                  }}
                />

                Remember me

              </label>

              <Link
                to="/forgot-password"
                style={{
                  color: '#e6007e',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                Forgot password?
              </Link>

            </div>

            {/* SIGN IN */}

            <button
              className="hs-register-submit"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Signing in...'
                : 'Sign in →'}
            </button>

          </form>

          <div className="hs-register-divider">
            <span>NEW TO HIRESENSE?</span>
          </div>

          <p className="hs-register-signin">

            Don't have an account?{' '}

            <Link to="/register">
              Create an account →
            </Link>

          </p>

          <p className="hs-register-footnote">
            ✧ Your recruitment workspace,
            all in one place.
          </p>

        </section>

      </div>
    </main>
  )
}

export default Login