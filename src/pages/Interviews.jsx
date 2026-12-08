
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { apiRequest } from '../services/api'

const STATUS = {
  scheduled: 'Scheduled',
  rescheduled: 'Rescheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const MODES = {
  online: 'Video Interview',
  onsite: 'In-Person Interview',
  phone: 'Phone Interview',
}

const ACTIVE_STATUSES = [
  'scheduled',
  'rescheduled',
]

function getSession() {
  try {
    const storage = sessionStorage.getItem('hireai_current_user')
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem('hireai_current_user') || 'null'
    )

    const token =
      user?.access_token ||
      user?.accessToken ||
      user?.token ||
      storage.getItem('hireai_access_token')

    const role = user?.role || user?.accountType

    if (
      !user ||
      !token ||
      !['candidate', 'recruiter'].includes(role)
    ) {
      return null
    }

    return { user, token, role }

  } catch {
    return null
  }
}

function formatDate(value) {
  if (!value) return 'Not set'

  const date = new Date(`${value}T00:00:00+06:00`)

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Dhaka',
      })
}

function formatTime(value) {
  if (!value) return 'Not set'

  const [hours, minutes] = value.split(':')
  const hour = Number(hours)

  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? 'PM' : 'AM'}`
}

function hasStarted(interview) {
  const scheduledAt = new Date(
    `${interview.interview_date}T${String(interview.interview_time).slice(0, 8)}+06:00`
  )

  return scheduledAt.getTime() <= Date.now()
}

function safeMeetingLink(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function Interviews() {
  const location = useLocation()

  const [session] = useState(getSession)
  const [interviews, setInterviews] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState(
    location.state?.message || ''
  )
  const [busy, setBusy] = useState(null)
  const [reload, setReload] = useState(0)
  const [feedbackId, setFeedbackId] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [rating, setRating] = useState('')

  const isRecruiter = session?.role === 'recruiter'

  useEffect(() => {
    let cancelled = false

    async function loadInterviews() {
      setLoading(true)
      setLoadError('')
      setError('')

      try {
        if (!session) {
          throw new Error('Please sign in again.')
        }

        const endpoint = session.role === 'recruiter'
          ? '/interviews/recruiter'
          : '/interviews/my-interviews'

        const result = await apiRequest(endpoint, {
          token: session.token,
        })

        if (!Array.isArray(result)) {
          throw new Error('Invalid interview response.')
        }

        if (!cancelled) {
          setInterviews(result)
        }

      } catch (err) {
        if (!cancelled) {
          setLoadError(err.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadInterviews()

    return () => {
      cancelled = true
    }
  }, [session, reload])

  function replaceInterview(updated) {
    setInterviews(previous =>
      previous.map(item =>
        item.interview_id === updated.interview_id
          ? updated
          : item
      )
    )
  }

  async function cancelInterview(interview) {
    if (!isRecruiter || busy !== null) return

    if (!window.confirm(
      `Cancel the interview with ${interview.candidate_name}?`
    )) return

    setBusy(interview.interview_id)
    setError('')
    setMessage('')

    try {
      const result = await apiRequest(
        `/interviews/${interview.interview_id}/cancel`,
        {
          method: 'PATCH',
          token: session.token,
        }
      )

      replaceInterview(result)
      setFeedbackId(null)
      setMessage('Interview cancelled successfully.')

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  function openFeedback(interview) {
    setError('')
    setMessage('')

    if (!hasStarted(interview)) {
      setError('The interview has not started yet.')
      return
    }

    setFeedbackId(interview.interview_id)
    setFeedback('')
    setRating('')
  }

  async function completeInterview(event, interview) {
    event.preventDefault()

    if (!isRecruiter || busy !== null) return

    const numericRating = Number(rating)

    if (
      !feedback.trim() ||
      rating === '' ||
      !Number.isFinite(numericRating) ||
      numericRating < 0 ||
      numericRating > 5
    ) {
      setError('Enter feedback and a rating between 0 and 5.')
      return
    }

    setBusy(interview.interview_id)
    setError('')
    setMessage('')

    try {
      const result = await apiRequest(
        `/interviews/${interview.interview_id}/complete`,
        {
          method: 'PATCH',
          token: session.token,
          body: {
            feedback: feedback.trim(),
            rating: numericRating,
          },
        }
      )

      replaceInterview(result)

      setFeedbackId(null)
      setFeedback('')
      setRating('')

      setMessage(
        'Interview completed. Feedback and rating saved successfully.'
      )

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const filteredInterviews = interviews.filter(
    interview =>
      statusFilter === 'all' ||
      interview.status === statusFilter
  )

  const stats = [
    [
      'Total Interviews',
      interviews.length,
      'All interviews',
    ],
    [
      'Scheduled',
      interviews.filter(item =>
        ACTIVE_STATUSES.includes(item.status)
      ).length,
      'Scheduled and rescheduled',
    ],
    [
      'Completed',
      interviews.filter(item =>
        item.status === 'completed'
      ).length,
      'Finished interviews',
    ],
    [
      'Cancelled',
      interviews.filter(item =>
        item.status === 'cancelled'
      ).length,
      'Cancelled interviews',
    ],
  ]

  return (
    <main className="interviews-page">

      <div className="interviews-header">

        <div>
          <span className="section-label">
            {isRecruiter ? 'Recruitment' : 'Candidate'}
          </span>

          <h1>
            {isRecruiter ? 'Interviews' : 'My Interviews'}
          </h1>

          <p>
            {isRecruiter
              ? 'Manage candidate interviews, meeting details and feedback.'
              : 'View your interview schedules and meeting instructions.'}
          </p>
        </div>

        <div className="interviews-header-actions">

          <Link
            to={
              isRecruiter
                ? '/recruiter-dashboard'
                : '/candidate-dashboard'
            }
            className="dashboard-secondary-btn"
          >
            Back to Dashboard
          </Link>

          {isRecruiter && (
            <Link
              to="/schedule-interview"
              className="dashboard-primary-btn"
            >
              + Schedule Interview
            </Link>
          )}

        </div>

      </div>

      <section className="interview-summary">

        {stats.map(([label, value, description]) => (
          <div className="interview-summary-card" key={label}>
            <span>{label}</span>
            <strong>
              {loading || loadError ? '—' : value}
            </strong>
            <p>{description}</p>
          </div>
        ))}

      </section>

      <section className="interview-toolbar">

        <div>
          <h2>Interview Schedule</h2>
          <p>All times are shown in Bangladesh time (UTC+6).</p>
        </div>

        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
        }}>

          <select
            className="interview-filter"
            value={statusFilter}
            onChange={event =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="all">All Interviews</option>

            {Object.entries(STATUS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <button
            className="dashboard-secondary-btn"
            disabled={loading || busy !== null}
            onClick={() => {
              setMessage('')
              setFeedbackId(null)
              setReload(value => value + 1)
            }}
          >
            Refresh
          </button>

        </div>

      </section>

      {message && (
        <p role="status" style={{
          color: '#166534',
          background: '#f0fdf4',
          padding: '14px',
          borderRadius: '8px',
        }}>
          {message}
        </p>
      )}

      {error && (
        <p role="alert" style={{
          color: '#dc2626',
          padding: '12px',
        }}>
          {error}
        </p>
      )}

      <section className="interview-list">

        {loading ? (
          <div className="no-interviews">
            <h3>Loading interviews...</h3>
          </div>
        ) : loadError ? (
          <div className="no-interviews">
            <h3>Unable to load interviews</h3>
            <p role="alert">{loadError}</p>

            <button
              className="dashboard-secondary-btn"
              onClick={() => setReload(value => value + 1)}
            >
              Try Again
            </button>
          </div>
        ) : filteredInterviews.length === 0 ? (
          <div className="no-interviews">
            <h3>No interviews found</h3>
            <p>There are no interviews matching this status.</p>

            {isRecruiter && (
              <Link
                to="/schedule-interview"
                className="dashboard-primary-btn"
              >
                Schedule Interview
              </Link>
            )}
          </div>
        ) : filteredInterviews.map(interview => {

          const id = interview.interview_id

          const isActive =
            ACTIVE_STATUSES.includes(interview.status)

          const displayName = isRecruiter
            ? interview.candidate_name || 'Candidate'
            : interview.company_name || 'Company'

          const initials = displayName
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word.charAt(0))
            .join('')
            .toUpperCase()

          const meetingLink = safeMeetingLink(
            interview.meeting_link
          )

          return (
            <article className="interview-card" key={id}>

              <div className="interview-card-main">

                <div className="interview-avatar">
                  {initials}
                </div>

                <div className="interview-candidate-info">

                  <div className="interview-name-row">

                    <div>
                      <h2>{displayName}</h2>
                      <p>{interview.job_title}</p>

                      {isRecruiter && (
                        <small>{interview.candidate_email}</small>
                      )}
                    </div>

                    <span className={`interview-status interview-status-${interview.status === 'rescheduled' ? 'scheduled' : interview.status}`}>
                      {STATUS[interview.status] || interview.status}
                    </span>

                  </div>

                  <div className="interview-details-grid">

                    {[
                      ['Date', formatDate(interview.interview_date)],
                      ['Time', formatTime(interview.interview_time)],
                      ['Duration', `${interview.duration_minutes} Minutes`],
                      ['Interview Type', MODES[interview.interview_mode]],
                      ['Interview Round', `Round ${interview.interview_round}`],
                      ['Application ID', `#${interview.application_id}`],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}

                  </div>

                  {interview.location && (
                    <div className="interview-extra-info">
                      <span>Location</span>
                      <strong>{interview.location}</strong>
                    </div>
                  )}

                  {interview.instructions && (
                    <div className="interview-extra-info">
                      <span>Instructions</span>

                      <p style={{ whiteSpace: 'pre-wrap' }}>
                        {interview.instructions}
                      </p>
                    </div>
                  )}

                  {isRecruiter &&
                    interview.status === 'completed' && (

                    <div style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      padding: '16px',
                      borderRadius: '10px',
                      marginTop: '15px',
                    }}>

                      <h3>Interview Evaluation</h3>

                      <p>
                        <strong>Rating:</strong>{' '}
                        {interview.rating == null
                          ? 'Not rated'
                          : `${Number(interview.rating).toFixed(1)} / 5`}
                      </p>

                      <strong>Feedback</strong>

                      <p style={{ whiteSpace: 'pre-wrap' }}>
                        {interview.feedback || 'No feedback provided.'}
                      </p>

                    </div>
                  )}

                </div>

              </div>

              <div
                className="interview-card-actions"
                style={{ flexWrap: 'wrap' }}
              >

                {isRecruiter && (
                  <Link
                    to="/review-applicants"
                    className="interview-profile-btn"
                  >
                    Review Applicants
                  </Link>
                )}

                {isActive &&
                  interview.interview_mode === 'online' &&
                  meetingLink && (

                  <a
                    href={meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="interview-join-btn"
                  >
                    Join Meeting
                  </a>
                )}

                {isRecruiter && isActive && (
                  <>

                    <Link
                      to={`/schedule-interview?edit=${id}`}
                      className="interview-reschedule-btn"
                    >
                      Reschedule
                    </Link>

                    <button
                      type="button"
                      className="interview-complete-btn"
                      disabled={busy !== null || !hasStarted(interview)}
                      title={
                        hasStarted(interview)
                          ? 'Complete interview and save feedback'
                          : 'Available after the interview starts'
                      }
                      onClick={() => openFeedback(interview)}
                    >
                      Mark Completed
                    </button>

                    <button
                      type="button"
                      className="interview-cancel-btn"
                      disabled={busy !== null}
                      onClick={() => cancelInterview(interview)}
                    >
                      {busy === id
                        ? 'Processing...'
                        : 'Cancel Interview'}
                    </button>

                  </>
                )}

              </div>

              {isRecruiter &&
                isActive &&
                feedbackId === id && (

                <form
                  className="application-form"
                  onSubmit={event =>
                    completeInterview(event, interview)
                  }
                  style={{
                    padding: '20px',
                    marginTop: '20px',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                  }}
                >

                  <h3>Interview Feedback</h3>

                  <div className="form-group">

                    <label htmlFor={`rating-${id}`}>
                      Candidate Rating (0–5)
                    </label>

                    <input
                      id={`rating-${id}`}
                      type="number"
                      min={0}
                      max={5}
                      step={0.1}
                      value={rating}
                      onChange={event =>
                        setRating(event.target.value)
                      }
                      disabled={busy !== null}
                      required
                    />

                  </div>

                  <div className="form-group">

                    <label htmlFor={`feedback-${id}`}>
                      Interview Feedback
                    </label>

                    <textarea
                      id={`feedback-${id}`}
                      rows={5}
                      maxLength={5000}
                      placeholder="Write your interview evaluation..."
                      value={feedback}
                      onChange={event =>
                        setFeedback(event.target.value)
                      }
                      disabled={busy !== null}
                      required
                    />

                  </div>

                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}>

                    <button
                      type="submit"
                      className="dashboard-primary-btn"
                      disabled={busy !== null}
                    >
                      {busy === id
                        ? 'Saving...'
                        : 'Complete & Save Feedback'}
                    </button>

                    <button
                      type="button"
                      className="dashboard-secondary-btn"
                      disabled={busy !== null}
                      onClick={() => setFeedbackId(null)}
                    >
                      Cancel
                    </button>

                  </div>

                </form>
              )}

            </article>
          )
        })}

      </section>

    </main>
  )
}

export default Interviews
