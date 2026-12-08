
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../services/api'

const STATUS = {
  applied: 'New',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interview_scheduled: 'Interview Scheduled',
  selected: 'Selected',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

function getToken() {
  try {
    const storage = sessionStorage.getItem('hireai_current_user')
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem('hireai_current_user') || 'null'
    )

    if (
      !user ||
      (user.role || user.accountType) !== 'recruiter'
    ) {
      return null
    }

    return user.access_token ||
      user.accessToken ||
      user.token ||
      storage.getItem('hireai_access_token')

  } catch {
    return null
  }
}

function formatDate(value) {
  if (!value) return 'Not available'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Dhaka',
      })
}

function CandidateProfile() {
  const { id } = useParams()

  const [token] = useState(getToken)
  const [application, setApplication] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadApplication() {
      setLoading(true)
      setError('')
      setMessage('')
      setApplication(null)
      setAnalysis(null)

      try {
        if (!token) {
          throw new Error('Please sign in as a recruiter.')
        }

        const result = await apiRequest(
          `/applications/${id}`,
          { token }
        )

        if (cancelled) return

        setApplication(result)

        if (result.match_score != null) {
          try {
            const match = await apiRequest(
              `/ai/match/${id}`,
              { token }
            )

            if (!cancelled) {
              setAnalysis(match)
            }
          } catch {
            // Application details remain available.
          }
        }

      } catch (err) {
        if (!cancelled) {
          setError(err.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadApplication()

    return () => {
      cancelled = true
    }
  }, [id, token])

  async function updateStatus(newStatus) {
    if (busy || !application) return

    const confirmed = window.confirm(
      `Change application status to ${STATUS[newStatus]}?`
    )

    if (!confirmed) return

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const updated = await apiRequest(
        `/applications/${id}/status`,
        {
          method: 'PATCH',
          token,
          body: {
            status: newStatus,
          },
        }
      )

      setApplication(updated)

      setMessage(
        'Application status updated successfully.'
      )

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function runMatch() {
    if (busy || !application) return

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const result = await apiRequest(
        `/ai/match/${id}`,
        {
          method: 'POST',
          token,
        }
      )

      setAnalysis(result)

      setApplication(previous => ({
        ...previous,
        match_score: result.match_score,
        skill_score: result.skill_score,
        matched_skills: result.matched_skills,
        missing_skills: result.missing_skills,
      }))

      setMessage('AI analysis completed successfully.')

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function downloadCV() {
    if (busy || !application?.cv_id) return

    setBusy(true)
    setError('')

    try {
      const baseUrl = (
        import.meta.env.VITE_API_BASE_URL ||
        'http://127.0.0.1:8001/api'
      ).replace(/\/+$/, '')

      const response = await fetch(
        `${baseUrl}/cv/${application.cv_id}/download`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        const data = await response.json().catch(() => null)

        throw new Error(
          typeof data?.detail === 'string'
            ? data.detail
            : 'Unable to download CV.'
        )
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')

      link.href = url
      link.download = application.cv_name || 'candidate-cv'

      document.body.appendChild(link)
      link.click()
      link.remove()

      setTimeout(() => URL.revokeObjectURL(url), 1000)

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading || !application) {
    return (
      <main className="candidate-profile-page">

        <section className="candidate-profile-card">

          <span className="section-label">
            Candidate Profile
          </span>

          <h1>
            {loading
              ? 'Loading Applicant...'
              : 'Applicant Unavailable'}
          </h1>

          {error && (
            <p role="alert">{error}</p>
          )}

          <Link
            to="/review-applicants"
            className="dashboard-secondary-btn"
          >
            Back to Applicants
          </Link>

        </section>

      </main>
    )
  }

  const name = application.candidate_name || 'Candidate'

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word.charAt(0))
    .join('')
    .toUpperCase()

  const hasMatch = application.match_score != null

  const matchedSkills = Array.isArray(application.matched_skills)
    ? application.matched_skills
    : []

  const missingSkills = Array.isArray(application.missing_skills)
    ? application.missing_skills
    : []

  const status = application.status

  return (
    <main className="candidate-profile-page">

      <div className="candidate-profile-topbar">

        <div>

          <span className="section-label">
            Candidate Profile
          </span>

          <h1>Applicant Details</h1>

          <p>
            Review submitted applications and AI match results.
          </p>

        </div>

        <Link
          to={`/review-applicants?job=${application.job_id}`}
          className="dashboard-secondary-btn"
        >
          Back to Applicants
        </Link>

      </div>

      {error && (
        <p role="alert" style={{ color: '#dc2626' }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: '#16a34a' }}>
          {message}
        </p>
      )}

      <section className="candidate-profile-hero">

        <div className="candidate-profile-identity">

          <div className="candidate-profile-avatar">
            {initials}
          </div>

          <div>

            <h2>{name}</h2>

            <p>{application.job_title}</p>

            <div className="candidate-profile-contact">

              <span>
                {application.candidate_email}
              </span>

              <span>
                {application.candidate_phone || 'Phone not provided'}
              </span>

            </div>

          </div>

        </div>

        <div className="candidate-profile-score">

          <strong>
            {hasMatch
              ? `${application.match_score}%`
              : '—'}
          </strong>

          <span>
            {hasMatch ? 'AI Match' : 'AI Pending'}
          </span>

        </div>

      </section>

      <section className="candidate-profile-stats">

        <div>
          <span>Application ID</span>
          <strong>#{application.application_id}</strong>
        </div>

        <div>
          <span>Application Status</span>
          <strong>{STATUS[status] || status}</strong>
        </div>

        <div>
          <span>Applied</span>
          <strong>{formatDate(application.applied_at)}</strong>
        </div>

        <div>
          <span>AI Match</span>
          <strong>
            {hasMatch
              ? `${application.match_score}%`
              : 'Pending'}
          </strong>
        </div>

      </section>

      <div className="candidate-profile-grid">

        <div className="candidate-profile-main">

          <section className="candidate-profile-card">

            <span className="section-label">
              Application
            </span>

            <h2>Submitted Application</h2>

            <div className="candidate-profile-info-row">

              <div>
                <span>Position</span>
                <strong>{application.job_title}</strong>
                <p>{application.company_name}</p>
              </div>

              <div>
                <span>Job Location</span>
                <strong>
                  {application.job_location || 'Not specified'}
                </strong>
              </div>

            </div>

          </section>

          <section className="candidate-profile-card">

            <span className="section-label">
              Resume
            </span>

            <h2>Candidate CV</h2>

            <p>
              {application.cv_name || 'CV unavailable'}
            </p>

            {application.cv_id && (
              <button
                type="button"
                className="dashboard-primary-btn"
                onClick={downloadCV}
                disabled={busy}
              >
                Download CV
              </button>
            )}

          </section>

          <section className="candidate-profile-card">

            <span className="section-label">
              Cover Letter
            </span>

            <h2>Candidate Message</h2>

            <p
              className="candidate-profile-summary"
              style={{ whiteSpace: 'pre-wrap' }}
            >
              {application.cover_letter ||
                'No cover letter submitted.'}
            </p>

          </section>

          <section className="candidate-profile-card">

            <span className="section-label">
              AI Skill Analysis
            </span>

            <h2>Matched Skills</h2>

            {matchedSkills.length > 0 ? (

              <div className="candidate-profile-skills">

                {matchedSkills.map(skill => (
                  <span key={skill}>{skill}</span>
                ))}

              </div>

            ) : (
              <p>
                {hasMatch
                  ? 'No matching skills detected.'
                  : 'AI evaluation is pending.'}
              </p>
            )}

            <h2 style={{ marginTop: '24px' }}>
              Skill Gap
            </h2>

            {missingSkills.length > 0 ? (

              <div className="candidate-profile-skills">

                {missingSkills.map(skill => (
                  <span
                    key={skill}
                    style={{
                      color: '#b45309',
                      background: '#fff7ed',
                    }}
                  >
                    {skill}
                  </span>
                ))}

              </div>

            ) : (
              <p>
                {hasMatch
                  ? 'No missing required skills detected.'
                  : 'AI evaluation is pending.'}
              </p>
            )}

            <p className="dashboard-muted">
              Missing skills are skills not detected
              in the submitted CV.
            </p>

          </section>

        </div>

        <aside className="candidate-profile-sidebar">

          <section className="candidate-profile-card">

            <span className="section-label">
              AI Analysis
            </span>

            <h2>Match Analysis</h2>

            {hasMatch ? (
              <>

                <div className="candidate-large-score">
                  {application.match_score}%
                </div>

                <div className="candidate-profile-progress">

                  <div style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        Number(application.match_score)
                      )
                    )}%`,
                  }} />

                </div>

                <p>
                  Skill Score: {
                    application.skill_score == null
                      ? 'Not available'
                      : `${application.skill_score}%`
                  }
                </p>

                {analysis?.explanation && (
                  <p style={{ whiteSpace: 'pre-wrap' }}>
                    {analysis.explanation}
                  </p>
                )}

                {analysis?.model_version && (
                  <small>
                    Model: {analysis.model_version}
                  </small>
                )}

              </>
            ) : (
              <p>AI analysis has not been generated yet.</p>
            )}

            <p className="dashboard-muted">
              AI scores are screening indicators.
              Final recruitment decisions remain with
              the recruiter.
            </p>

            <button
              type="button"
              className="dashboard-primary-btn"
              disabled={busy}
              onClick={runMatch}
            >
              {busy
                ? 'Processing...'
                : hasMatch
                  ? 'Recalculate AI Match'
                  : 'Run AI Match'}
            </button>

          </section>

          <section className="candidate-profile-card">

            <span className="section-label">
              Recruitment
            </span>

            <h2>Candidate Actions</h2>

            <div className="candidate-profile-actions">

              {status === 'applied' && (
                <button
                  type="button"
                  className="dashboard-secondary-btn"
                  disabled={busy}
                  onClick={() => updateStatus('under_review')}
                >
                  Mark Under Review
                </button>
              )}

              {['applied', 'under_review'].includes(status) && (
                <button
                  type="button"
                  className="profile-shortlist-btn"
                  disabled={busy}
                  onClick={() => updateStatus('shortlisted')}
                >
                  Shortlist Candidate
                </button>
              )}

              {status === 'shortlisted' && (
                <Link
                  to={`/schedule-interview?application=${application.application_id}`}
                  className="profile-interview-btn"
                >
                  Schedule Interview
                </Link>
              )}

              {status === 'interview_scheduled' && (
                <Link
                  to="/interviews"
                  className="profile-interview-btn"
                >
                  Manage Interviews
                </Link>
              )}

              {['applied', 'under_review', 'shortlisted'].includes(status) && (
                <button
                  type="button"
                  className="profile-reject-btn"
                  disabled={busy}
                  onClick={() => updateStatus('rejected')}
                >
                  Reject Application
                </button>
              )}

              <Link
                to="/review-applicants"
                className="dashboard-secondary-btn"
              >
                Review Applications
              </Link>

            </div>

          </section>

        </aside>

      </div>

    </main>
  )
}

export default CandidateProfile
