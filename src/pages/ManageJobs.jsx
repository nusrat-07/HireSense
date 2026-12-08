
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../services/api'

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

    if (!user || !token ||
      (user.role || user.accountType) !== 'recruiter') {
      return null
    }

    return { user, token }

  } catch {
    return null
  }
}

function formatLabel(value) {
  if (!value) return 'Not specified'

  const labels = {
    full_time: 'Full-time',
    part_time: 'Part-time',
    onsite: 'On-site',
    active: 'Active',
    closed: 'Closed',
    draft: 'Draft',
  }

  return labels[value] ||
    value.charAt(0).toUpperCase() +
    value.slice(1).replaceAll('_', ' ')
}

function formatSalary(min, max) {
  const hasMin = min != null && min !== ''
  const hasMax = max != null && max !== ''

  const format = value =>
    Number(value).toLocaleString('en-US')

  if (hasMin && hasMax) {
    return `${format(min)} - ${format(max)}`
  }

  if (hasMin) return `From ${format(min)}`
  if (hasMax) return `Up to ${format(max)}`

  return 'Not specified'
}

function formatDate(value) {
  if (!value) return 'No deadline'

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)

  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      })
}

function ManageJobs() {
  const navigate = useNavigate()

  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [applicationError, setApplicationError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')
  const [updatingId, setUpdatingId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadJobs() {
      setLoading(true)
      setLoadError('')
      setActionError('')
      setApplicationError('')

      const session = getSession()

      if (!session) {
        navigate('/login', { replace: true })
        return
      }

      try {
        const [jobResult, applicationResult] =
          await Promise.allSettled([
            apiRequest('/jobs/my-jobs', {
              token: session.token,
            }),
            apiRequest('/applications/recruiter', {
              token: session.token,
            }),
          ])

        if (cancelled) return

        if (jobResult.status === 'rejected') {
          throw jobResult.reason
        }

        if (!Array.isArray(jobResult.value)) {
          throw new Error('Invalid job list response.')
        }

        setJobs(jobResult.value)

        if (
          applicationResult.status === 'fulfilled' &&
          Array.isArray(applicationResult.value)
        ) {
          setApplications(applicationResult.value)
        } else {
          setApplications([])
          setApplicationError('Applicant counts unavailable.')
        }

      } catch (err) {
        if (cancelled) return

        if (err.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        setLoadError(err.message)
        setJobs([])

      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadJobs()

    return () => {
      cancelled = true
    }
  }, [navigate, reloadKey])

  const filteredJobs = jobs.filter(job => {

    const text = [
      job.job_title,
      job.company_name,
      job.location,
      job.category,
      ...(job.skills || []),
    ].filter(Boolean).join(' ').toLowerCase()

    return text.includes(searchTerm.trim().toLowerCase()) &&
      (
        statusFilter === 'all' ||
        job.status === statusFilter
      )
  })

  async function toggleJobStatus(job) {
    if (updatingId !== null) return

    const newStatus =
      job.status === 'active' ? 'closed' : 'active'

    const action =
      job.status === 'active'
        ? 'Close'
        : job.status === 'draft'
          ? 'Publish'
          : 'Reopen'

    if (!window.confirm(`${action} "${job.job_title}"?`)) {
      return
    }

    const session = getSession()

    if (!session) {
      navigate('/login', { replace: true })
      return
    }

    setUpdatingId(job.job_id)
    setActionError('')
    setSuccess('')

    try {
      const updated = await apiRequest(
        `/jobs/${job.job_id}/status`,
        {
          method: 'PATCH',
          token: session.token,
          body: { status: newStatus },
        }
      )

      if (
        !updated ||
        String(updated.job_id) !== String(job.job_id)
      ) {
        throw new Error('Unexpected server response. Refresh the job list.')
      }

      setJobs(previous =>
        previous.map(item =>
          item.job_id === job.job_id
            ? { ...item, ...updated }
            : item
        )
      )

      setSuccess(
        newStatus === 'closed'
          ? 'Job closed successfully.'
          : job.status === 'draft'
            ? 'Job published successfully.'
            : 'Job reopened successfully.'
      )

    } catch (err) {
      if (err.status === 401) {
        navigate('/login', { replace: true })
        return
      }

      setActionError(err.message)

    } finally {
      setUpdatingId(null)
    }
  }

  const stats = [
    ['Total Jobs', jobs.length, 'All job listings'],
    ['Active Jobs', jobs.filter(j => j.status === 'active').length, 'Jobs with active status'],
    ['Closed Jobs', jobs.filter(j => j.status === 'closed').length, 'No longer accepting'],
    ['Draft Jobs', jobs.filter(j => j.status === 'draft').length, 'Not published yet'],
  ]

  return (
    <main className="manage-jobs-page">

      <div className="manage-jobs-header">

        <div>
          <span className="section-label">Job Management</span>
          <h1>Manage Jobs</h1>
          <p>
            Manage job listings, review applicants
            and control your recruitment process.
          </p>
        </div>

        <div className="manage-jobs-header-actions">

          <Link
            to="/recruiter-dashboard"
            className="dashboard-secondary-btn"
          >
            Back to Dashboard
          </Link>

          <Link
            to="/post-job"
            className="dashboard-primary-btn"
          >
            + Post New Job
          </Link>

        </div>

      </div>

      <section className="manage-job-stats">

        {stats.map(([label, value, description]) => (
          <div className="manage-job-stat-card" key={label}>
            <span>{label}</span>
            <strong>{loading || loadError ? '—' : value}</strong>
            <p>{description}</p>
          </div>
        ))}

      </section>

      <section className="manage-jobs-toolbar">

        <div className="manage-job-search">

          <input
            type="text"
            placeholder="Search jobs by title, company, location or skills..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />

        </div>

        <select
          className="manage-job-filter"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="all">All Jobs</option>
          <option value="active">Active</option>
          <option value="closed">Closed</option>
          <option value="draft">Draft</option>
        </select>

        <button
          className="dashboard-secondary-btn"
          disabled={loading || updatingId !== null}
          onClick={() => {
            setSuccess('')
            setReloadKey(value => value + 1)
          }}
        >
          Refresh
        </button>

      </section>

      {success && (
        <p role="status" style={{
          padding: '14px',
          color: '#166534',
          background: '#f0fdf4',
          borderRadius: '8px',
        }}>
          {success}
        </p>
      )}

      {actionError && (
        <p role="alert" style={{ color: '#dc2626' }}>
          {actionError}
        </p>
      )}

      {applicationError && !loading && (
        <p role="alert" className="dashboard-muted">
          {applicationError}
        </p>
      )}

      <section className="manage-job-list">

        {loading ? (
          <div className="manage-jobs-empty">
            <h3>Loading your jobs...</h3>
          </div>
        ) : loadError ? (
          <div className="manage-jobs-empty">
            <h3>Unable to load jobs</h3>
            <p role="alert">{loadError}</p>

            <button
              className="dashboard-primary-btn"
              onClick={() => setReloadKey(value => value + 1)}
            >
              Try Again
            </button>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="manage-jobs-empty">
            <h3>{jobs.length ? 'No jobs found' : 'No jobs posted yet'}</h3>

            <Link
              to="/post-job"
              className="dashboard-primary-btn"
            >
              + Post a Job
            </Link>
          </div>
        ) : filteredJobs.map(job => {

          const jobApplications = applications.filter(
            app => String(app.job_id) === String(job.job_id)
          )

          const shortlisted = jobApplications.filter(
            app => app.status === 'shortlisted'
          ).length

          return (
            <article
              className="manage-job-card"
              key={job.job_id}
            >

              <div className="manage-job-card-top">

                <div>

                  <div className="manage-job-title-row">

                    <h2>{job.job_title}</h2>

                    <span className={`manage-job-status manage-job-status-${job.status}`}>
                      {formatLabel(job.status)}
                    </span>

                  </div>

                  <p className="manage-job-company">
                    {job.company_name}
                  </p>

                  <div className="manage-job-tags">

                    {[
                      job.location,
                      formatLabel(job.job_type),
                      formatLabel(job.work_mode),
                      job.experience_required,
                      job.category,
                    ].filter(Boolean).map((value, index) => (
                      <span key={index}>{value}</span>
                    ))}

                  </div>

                </div>

              </div>

              <div className="manage-job-details">

                {[
                  ['Salary', formatSalary(job.salary_min, job.salary_max)],
                  ['Deadline', formatDate(job.deadline)],
                  ['Vacancies', job.vacancies],
                  ['Education', job.education_required || 'Not specified'],
                  ['Applicants', applicationError ? '—' : jobApplications.length],
                  ['Shortlisted', applicationError ? '—' : shortlisted],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}

              </div>

              {Array.isArray(job.skills) && job.skills.length > 0 && (
                <div className="manage-job-skills">
                  {job.skills.map(skill => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>
              )}

              {job.description && (
                <p className="manage-job-description">
                  {job.description}
                </p>
              )}

              <div className="manage-job-actions">

                <Link
                  to={`/post-job?edit=${job.job_id}`}
                  className="manage-job-edit-btn"
                >
                  Edit Job
                </Link>

                <Link
                  to={`/review-applicants?job=${job.job_id}`}
                  className="manage-job-applicants-btn"
                >
                  View Applicants
                  {!applicationError && ` (${jobApplications.length})`}
                </Link>

                <button
                  type="button"
                  className={
                    job.status === 'active'
                      ? 'manage-job-close-btn'
                      : 'manage-job-reopen-btn'
                  }
                  disabled={updatingId !== null}
                  onClick={() => toggleJobStatus(job)}
                >
                  {updatingId === job.job_id
                    ? 'Updating...'
                    : job.status === 'active'
                      ? 'Close Job'
                      : job.status === 'draft'
                        ? 'Publish Job'
                        : 'Reopen Job'}
                </button>

              </div>

            </article>
          )
        })}

      </section>

    </main>
  )
}

export default ManageJobs
