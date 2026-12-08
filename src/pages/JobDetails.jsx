
import { useEffect, useMemo, useState } from 'react'
import {
  Link,
  useParams,
  useNavigate,
} from 'react-router-dom'
import { apiRequest } from '../services/api'

const SESSION_KEY = 'hireai_current_user'
const TOKEN_KEY = 'hireai_access_token'

function getSession() {
  try {
    const storage = sessionStorage.getItem(SESSION_KEY)
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem(SESSION_KEY) || 'null'
    )

    if (!user) return null

    const token =
      user.access_token ||
      user.accessToken ||
      user.token ||
      storage.getItem(TOKEN_KEY)

    const role = user.role || user.accountType

    if (!token || !['candidate', 'recruiter'].includes(role)) {
      return null
    }

    return { user, token, role }
  } catch {
    return null
  }
}

function formatSalary(min, max) {
  const hasMin = min != null && min !== ''
  const hasMax = max != null && max !== ''

  const format = (value) =>
    Number(value).toLocaleString('en-US')

  if (hasMin && hasMax) {
    return `${format(min)} - ${format(max)}`
  }

  if (hasMin) return `From ${format(min)}`
  if (hasMax) return `Up to ${format(max)}`

  return 'Not specified'
}

function formatJobType(value) {
  const labels = {
    full_time: 'Full-time',
    part_time: 'Part-time',
    contract: 'Contract',
    internship: 'Internship',
    temporary: 'Temporary',
  }

  return labels[value] || value || 'Not specified'
}

function formatWorkMode(value) {
  const labels = {
    onsite: 'On-site',
    remote: 'Remote',
    hybrid: 'Hybrid',
  }

  return labels[value] || value || 'Not specified'
}

function getToday() {
  const now = new Date()

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

function JobDetails() {
  const { id } = useParams()
  const navigate = useNavigate()

  const session = useMemo(getSession, [])

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  /*
    LOAD JOB DETAILS FROM BACKEND
  */

  useEffect(() => {
    let cancelled = false

    async function loadJob() {
      setLoading(true)
      setError('')
      setJob(null)

      if (!session) {
        navigate('/login', { replace: true })
        return
      }

      try {
        const data = await apiRequest(
          `/jobs/${encodeURIComponent(id)}`,
          {
            method: 'GET',
            token: session.token,
          }
        )

        if (cancelled) return

        if (
          !data?.job_id ||
          String(data.job_id) !== String(id)
        ) {
          throw new Error('Invalid job details response.')
        }

        setJob(data)
      } catch (err) {
        if (cancelled) return

        if (err.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        setError(
          err.status === 404
            ? 'This job could not be found or is no longer available.'
            : err.message || 'Unable to load job details.'
        )
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadJob()

    return () => {
      cancelled = true
    }
  }, [id, session, navigate, reloadKey])

  /*
    LOADING STATE
  */

  if (loading) {
    return (
      <div className="job-details-page">

        <div className="job-details-card">

          <h1>Loading Job Details...</h1>

          <p>
            Retrieving job information from the server.
          </p>

          <Link to="/jobs" className="back-to-jobs">
            ← Back to Jobs
          </Link>

        </div>

      </div>
    )
  }

  /*
    ERROR STATE
  */

  if (error || !job) {
    return (
      <div className="job-details-page">

        <div className="job-details-card">

          <h1>Job Unavailable</h1>

          <p role="alert">
            {error || 'Job could not be found.'}
          </p>

          <button
            type="button"
            className="dashboard-secondary-btn"
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
          >
            Try Again
          </button>

          <Link
            to="/jobs"
            className="back-to-jobs"
            style={{ marginLeft: '12px' }}
          >
            ← Back to Jobs
          </Link>

        </div>

      </div>
    )
  }

  const isAvailable =
    job.status === 'active' &&
    (!job.deadline || job.deadline >= getToday())

  const skills = Array.isArray(job.skills)
    ? job.skills
    : []

  return (
    <div className="job-details-page">

      <div className="job-details-card">

        <Link
          to="/jobs"
          className="back-to-jobs"
        >
          ← Back to Jobs
        </Link>

        {/* HEADING */}

        <div className="job-details-heading">

          <span className="section-label">
            Job Opportunity
          </span>

          <h1>{job.job_title}</h1>

          <h3>{job.company_name}</h3>

          <span className="job-new-badge">
            Recruiter Posted
          </span>

        </div>

        {/* JOB INFORMATION */}

        <div className="job-info-box">

          <p>
            <strong>Location:</strong>{' '}
            {job.location}
          </p>

          <p>
            <strong>Category:</strong>{' '}
            {job.category}
          </p>

          <p>
            <strong>Job Type:</strong>{' '}
            {formatJobType(job.job_type)}
          </p>

          <p>
            <strong>Work Mode:</strong>{' '}
            {formatWorkMode(job.work_mode)}
          </p>

          <p>
            <strong>Experience:</strong>{' '}
            {job.experience_required || 'Not specified'}
          </p>

          <p>
            <strong>Education:</strong>{' '}
            {job.education_required || 'Not specified'}
          </p>

          <p>
            <strong>Salary:</strong>{' '}
            {formatSalary(
              job.salary_min,
              job.salary_max
            )}
          </p>

          <p>
            <strong>Vacancies:</strong>{' '}
            {job.vacancies}
          </p>

          <p>
            <strong>Application Deadline:</strong>{' '}
            {job.deadline || 'Not specified'}
          </p>

          <p>
            <strong>Status:</strong>{' '}
            {isAvailable
              ? 'Accepting Applications'
              : job.status === 'draft'
                ? 'Draft'
                : 'Applications Closed'}
          </p>

        </div>

        {/* DESCRIPTION */}

        <div className="job-description">

          <h2>Job Description</h2>

          <p style={{ whiteSpace: 'pre-wrap' }}>
            {job.description}
          </p>

        </div>

        {/* REQUIREMENTS */}

        <div className="job-description">

          <h2>Job Requirements</h2>

          <p style={{ whiteSpace: 'pre-wrap' }}>
            {job.requirements}
          </p>

        </div>

        {/* RESPONSIBILITIES */}

        {job.responsibilities && (
          <div className="job-description">

            <h2>Job Responsibilities</h2>

            <p style={{ whiteSpace: 'pre-wrap' }}>
              {job.responsibilities}
            </p>

          </div>
        )}

        {/* REQUIRED SKILLS */}

        <div className="required-skills">

          <h2>Required Skills</h2>

          {skills.length > 0 ? (

            <div className="job-skills">

              {skills.map((skill) => (
                <span key={skill}>
                  {skill}
                </span>
              ))}

            </div>

          ) : (

            <p>No specific skills listed.</p>

          )}

        </div>

        {/* APPLICATION ACTION */}

        {session?.role === 'candidate' && (

          <div>

            <button
              type="button"
              className="apply-now-btn"
              disabled
              style={{
                opacity: 0.6,
                cursor: 'not-allowed',
              }}
            >
              {isAvailable
                ? 'Apply Now'
                : 'Applications Closed'}
            </button>

            {isAvailable && (
              <p
                style={{
                  marginTop: '10px',
                  color: '#64748b',
                  fontSize: '13px',
                }}
              >
                Application submission is not yet available.
              </p>
            )}

          </div>

        )}

        {session?.role === 'recruiter' && (
          <Link
            to="/manage-jobs"
            className="dashboard-secondary-btn"
          >
            Manage My Jobs
          </Link>
        )}

      </div>

    </div>
  )
}

export default JobDetails
