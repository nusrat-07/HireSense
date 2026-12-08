
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { registerUser } from '../services/api'

const SESSION_KEY = 'hireai_current_user'
const TOKEN_KEY = 'hireai_access_token'

function Register() {
  const navigate = useNavigate()

  const [accountType, setAccountType] =
    useState('candidate')

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    password: '',
    confirmPassword: '',
  })

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target

    setFormData(prev => ({
      ...prev,
      [name]: value,
    }))

    setError('')
  }

  const changeAccountType = (type) => {
    if (isSubmitting) return

    setAccountType(type)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (isSubmitting) return

    setError('')

    const name = formData.name
      .trim()
      .replace(/\s+/g, ' ')

    const email = formData.email
      .trim()
      .toLowerCase()

    const company = formData.company.trim()
    const password = formData.password

    if (name.length < 2 || name.length > 100) {
      setError('Please enter a valid full name.')
      return
    }

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailPattern.test(email)) {
      setError('Please enter a valid email address.')
      return
    }

    if (!['candidate', 'recruiter'].includes(accountType)) {
      setError('Please select a valid account type.')
      return
    }

    if (accountType === 'recruiter' && !company) {
      setError('Please enter your company name.')
      return
    }

    if (password.length < 8) {
      setError(
        'Password must contain at least 8 characters.'
      )
      return
    }

    if (password.length > 128) {
      setError(
        'Password must not exceed 128 characters.'
      )
      return
    }

    if (password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await registerUser({
        name,
        email,
        password,
        role: accountType,

        company_name:
          accountType === 'recruiter'
            ? company
            : null,
      })

      const user = response?.user
      const token = response?.access_token

      if (
        !user?.user_id ||
        !user.name ||
        !user.email ||
        !token ||
        !['candidate', 'recruiter'].includes(user.role)
      ) {
        throw new Error(
          'Invalid account response. Please try signing in.'
        )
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

        company:
          user.role === 'recruiter'
            ? user.company_name || company
            : '',

        access_token: token,

        loggedInAt: new Date().toISOString(),
      }

      localStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(SESSION_KEY)

      localStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem(TOKEN_KEY)

      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(currentUser)
      )

      sessionStorage.setItem(
        TOKEN_KEY,
        token
      )

      window.dispatchEvent(
        new Event('hireai-auth-change')
      )

      const dashboardPath =
        user.role === 'recruiter'
          ? '/recruiter-dashboard'
          : '/candidate-dashboard'

      navigate(dashboardPath, {
        replace: true,

        state: {
          registrationSuccess: true,

          welcomeMessage:
            `Welcome to HireSense, ${firstName}!`,
        },
      })

    } catch (err) {
      if (err.status === 409) {
        setError(
          'An account with this email already exists.'
        )
      } else if (err.status === 503) {
        setError(
          'Registration service is temporarily unavailable.'
        )
      } else {
        setError(
          err.message ||
          'Unable to complete registration. Please try again.'
        )
      }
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
            with the right connections. Join
            HireSense and take your next step.
          </p>

          <div className="hs-register-benefits">

            <div>
              <span>✓</span>
              Create your professional workspace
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

        {/* REGISTRATION CARD */}

        <section className="hs-register-card">

          <div className="hs-register-card-label">
            <span>✦</span>
            {' '}YOUR JOURNEY STARTS HERE
          </div>

          <h2>Create your account</h2>

          <p className="hs-register-card-subtitle">
            Join HireSense and unlock your
            next opportunity.
          </p>

          {/* ACCOUNT TYPE */}

          <div
            className="hs-register-tabs"
            role="group"
            aria-label="Account type"
          >

            <button
              type="button"
              className={
                accountType === 'candidate'
                  ? 'active'
                  : ''
              }
              aria-pressed={
                accountType === 'candidate'
              }
              onClick={() =>
                changeAccountType('candidate')
              }
              disabled={isSubmitting}
            >
              Candidate
            </button>

            <button
              type="button"
              className={
                accountType === 'recruiter'
                  ? 'active'
                  : ''
              }
              aria-pressed={
                accountType === 'recruiter'
              }
              onClick={() =>
                changeAccountType('recruiter')
              }
              disabled={isSubmitting}
            >
              Recruiter
            </button>

          </div>

          {error && (
            <div
              className="hs-register-error"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* REGISTRATION FORM */}

          <form
            className="hs-register-form"
            onSubmit={handleSubmit}
          >

            <div className="hs-register-field">

              <label htmlFor="hs-name">
                Full name
              </label>

              <input
                id="hs-name"
                name="name"
                type="text"
                placeholder="Enter your full name"
                value={formData.name}
                onChange={handleChange}
                autoComplete="name"
                maxLength={100}
                disabled={isSubmitting}
                required
              />

            </div>

            <div className="hs-register-field">

              <label htmlFor="hs-email">
                Email address
              </label>

              <input
                id="hs-email"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
                maxLength={255}
                disabled={isSubmitting}
                required
              />

            </div>

            {/* RECRUITER COMPANY */}

            {accountType === 'recruiter' && (

              <div className="hs-register-field">

                <label htmlFor="hs-company">
                  Company name
                </label>

                <input
                  id="hs-company"
                  name="company"
                  type="text"
                  placeholder="Enter your company name"
                  value={formData.company}
                  onChange={handleChange}
                  autoComplete="organization"
                  maxLength={150}
                  disabled={isSubmitting}
                  required
                />

              </div>

            )}

            {/* PASSWORD */}

            <div className="hs-register-field">

              <label htmlFor="hs-password">
                Password
              </label>

              <div className="hs-register-password-wrap">

                <input
                  id="hs-password"
                  name="password"
                  type={
                    showPassword
                      ? 'text'
                      : 'password'
                  }
                  placeholder="Minimum 8 characters"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(v => !v)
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

            {/* CONFIRM PASSWORD */}

            <div className="hs-register-field">

              <label htmlFor="hs-confirm">
                Confirm password
              </label>

              <div className="hs-register-password-wrap">

                <input
                  id="hs-confirm"
                  name="confirmPassword"
                  type={
                    showConfirm
                      ? 'text'
                      : 'password'
                  }
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirm(v => !v)
                  }
                  aria-label={
                    showConfirm
                      ? 'Hide password'
                      : 'Show password'
                  }
                >
                  {showConfirm ? 'Hide' : 'Show'}
                </button>

              </div>

            </div>

            <button
              className="hs-register-submit"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Creating account...'
                : 'Create account →'}
            </button>

          </form>

          <div className="hs-register-divider">
            <span>ALREADY A MEMBER?</span>
          </div>

          <p className="hs-register-signin">

            Already have an account?{' '}

            <Link to="/login">
              Sign in →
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

export default Register
