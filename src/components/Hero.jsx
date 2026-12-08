
import { Link } from 'react-router-dom'

const SESSION_KEY = 'hireai_current_user'

function getCurrentUser() {
  try {
    const savedUser =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY)

    if (!savedUser) return null

    const user = JSON.parse(savedUser)

    if (
      !user ||
      !user.id ||
      !user.email ||
      !['candidate', 'recruiter'].includes(
        user.accountType
      )
    ) {
      return null
    }

    return user
  } catch {
    return null
  }
}

export default function Hero() {
  const currentUser = getCurrentUser()

  const hiringPath =
    currentUser?.accountType === 'recruiter'
      ? '/recruiter-dashboard'
      : currentUser?.accountType === 'candidate'
        ? '/candidate-dashboard'
        : '/login'

  const jobsPath = currentUser
    ? '/jobs'
    : '/login'

  return (
    <section className="hs-hero">
      <div className="hs-hero-inner">

        <p className="hs-kicker">
          RECRUITMENT, REIMAGINED
        </p>

        <h1>
          Build your team.
          <br />
          <em>Find your future.</em>
        </h1>

        <p>
          One place for companies to hire and
          candidates to discover their next
          opportunity.
        </p>

        <div className="hs-actions hs-center-actions">

          <Link
            className="hs-btn hs-btn-pink"
            to={hiringPath}
          >
            {currentUser?.accountType === 'candidate'
              ? 'My Dashboard'
              : 'Start hiring →'}
          </Link>

          <Link
            className="hs-btn hs-btn-outline"
            to={jobsPath}
          >
            Explore jobs
          </Link>

        </div>
      </div>

      {/* ANIMATED AI MATCH DEMONSTRATION */}

      <div className="hs-ai-floating">

        <div className="hs-ai-floating-ring">

          <div className="hs-ai-floating-center">

            <strong>92%</strong>

            <span>CV–Job Match</span>

          </div>

        </div>

        <div className="hs-ai-floating-status">

          <span className="hs-ai-floating-dot" />

          Strong Match

        </div>

        <span className="hs-ai-floating-label">
          ✦ AI-Powered CV Screening
        </span>

        <small className="hs-ai-floating-demo">
          Sample match score
        </small>

      </div>

    </section>
  )
}
