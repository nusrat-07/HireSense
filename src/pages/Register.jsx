
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const USERS_KEY = 'hireai_users'
const SESSION_KEY = 'hireai_current_user'

// Temporary access code for frontend demonstration
const RECRUITER_ACCESS_CODE = 'HIRESENSE2026'

function Register() {
  const navigate = useNavigate()

  const [accountType, setAccountType] =
    useState('candidate')

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    accessCode: '',
    password: '',
    confirmPassword: '',
  })

  const [error, setError] = useState('')

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [showPassword, setShowPassword] =
    useState(false)

  const [showConfirm, setShowConfirm] =
    useState(false)

  /* =================================
     INPUT HANDLER
  ================================= */

  const handleChange = (e) => {
    const { name, value } = e.target

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))

    setError('')
  }

  /* =================================
     ACCOUNT TYPE SELECTION
  ================================= */

  const changeAccountType = (type) => {
    setAccountType(type)
    setError('')
  }

  /* =================================
     REGISTRATION HANDLER
  ================================= */

  const handleSubmit = (e) => {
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

    const accessCode =
      formData.accessCode.trim()

    /* NAME VALIDATION */

    if (name.length < 2) {
      setError('Please enter your full name.')
      return
    }

    /* EMAIL VALIDATION */

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailPattern.test(email)) {
      setError('Please enter a valid email address.')
      return
    }

    /* ACCOUNT TYPE VALIDATION */

    if (
      !['candidate', 'recruiter'].includes(
        accountType
      )
    ) {
      setError('Please select a valid account type.')
      return
    }

    /* RECRUITER VALIDATION */

    if (accountType === 'recruiter') {
      if (!company) {
        setError('Please enter your company name.')
        return
      }

      if (accessCode !== RECRUITER_ACCESS_CODE) {
        setError(
          'Invalid recruiter access code.'
        )
        return
      }
    }

    /* PASSWORD VALIDATION */

    if (password.length < 8) {
      setError(
        'Password must contain at least 8 characters.'
      )
      return
    }

    if (password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)

    try {
      const saved = JSON.parse(
        localStorage.getItem(USERS_KEY) || '[]'
      )

      const users = Array.isArray(saved)
        ? saved
        : []

      /* DUPLICATE EMAIL CHECK */

      const existingUser = users.some(
        (user) =>
          user?.email?.trim().toLowerCase() ===
          email
      )

      if (existingUser) {
        setError(
          'An account with this email already exists.'
        )

        setIsSubmitting(false)
        return
      }

      /* CREATE NEW ACCOUNT */

      const firstName = name.split(/\s+/)[0]

      const newUser = {
        id: Date.now(),
        name,
        firstName,
        email,
        password,
        accountType,
        company:
          accountType === 'recruiter'
            ? company
            : '',
        createdAt: new Date().toISOString(),
      }

      localStorage.setItem(
        USERS_KEY,
        JSON.stringify([...users, newUser])
      )

      /* CREATE FIRST SESSION */

      const currentUser = {
        id: newUser.id,
        name: newUser.name,
        firstName: newUser.firstName,
        email: newUser.email,
        accountType: newUser.accountType,
        company: newUser.company,
        loggedInAt: new Date().toISOString(),
      }

      localStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(SESSION_KEY)

      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(currentUser)
      )

      /* UPDATE NAVBAR */

      window.dispatchEvent(
        new Event('hireai-auth-change')
      )

      /* ROLE-BASED DASHBOARD */

      const dashboardPath =
        accountType === 'recruiter'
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
      console.error('Registration error:', err)

      setError(
        'Unable to complete registration. Please try again.'
      )

      setIsSubmitting(false)
    }
  }

  /* =================================
     REGISTRATION PAGE
  ================================= */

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
            >
              Recruiter
            </button>

          </div>

          {/* ERROR MESSAGE */}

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

            {/* FULL NAME */}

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
                required
              />

            </div>

            {/* EMAIL */}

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
                required
              />

            </div>

            {/* RECRUITER INFORMATION */}

            {accountType === 'recruiter' && (
              <>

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
                    required
                  />

                </div>

                <div className="hs-register-field">

                  <label htmlFor="hs-access-code">
                    Recruiter access code
                  </label>

                  <input
                    id="hs-access-code"
                    name="accessCode"
                    type="password"
                    placeholder="Enter your access code"
                    value={formData.accessCode}
                    onChange={handleChange}
                    autoComplete="off"
                    required
                  />

                  <small>
                    A recruiter access code is required
                    to create a recruiter account.
                  </small>

                </div>

              </>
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
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirm((v) => !v)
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

            {/* CREATE ACCOUNT */}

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

          {/* EXISTING ACCOUNT */}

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
