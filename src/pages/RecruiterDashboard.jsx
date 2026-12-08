
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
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

const STATUS = {
  applied: 'New',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interview_scheduled: 'Interview Scheduled',
  selected: 'Selected',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

function RecruiterDashboard() {
  const location = useLocation()

  const [session] = useState(getSession)
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  const firstName =
    session?.user?.name?.trim().split(/\s+/)[0] ||
    'Recruiter'

  const welcomeMessage =
    location.state?.registrationSuccess
      ? `Welcome to HireSense, ${firstName}!`
      : `Welcome, ${firstName}!`

  useEffect(() => {
    let cancelled = false

    async function loadDashboard() {
      setLoading(true)
      setError('')

      try {
        if (!session) {
          throw new Error('Please sign in as a recruiter.')
        }

        const [jobData, applicationData] = await Promise.all([
          apiRequest('/jobs/my-jobs', {
            token: session.token,
          }),

          apiRequest('/applications/recruiter', {
            token: session.token,
          }),
        ])

        if (
          !Array.isArray(jobData) ||
          !Array.isArray(applicationData)
        ) {
          throw new Error('Invalid dashboard response.')
        }

        if (!cancelled) {
          setJobs(jobData)
          setApplications(applicationData)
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

    loadDashboard()

    return () => {
      cancelled = true
    }
  }, [session, reload])

  const activeJobs = jobs.filter(job => job.status === 'active')

  const closedJobs = jobs.filter(job => job.status === 'closed')

  const countStatus = status =>
    applications.filter(app => app.status === status).length

  const shortlisted = countStatus('shortlisted')

  const interviewApplications =
    countStatus('interview_scheduled')

  const reviewCount =
    countStatus('applied') + countStatus('under_review')

  const matchedApplications = applications.filter(
    app => app.match_score != null
  )

  const averageMatch = matchedApplications.length
    ? matchedApplications.reduce(
        (sum, app) => sum + Number(app.match_score),
        0
      ) / matchedApplications.length
    : null

  const recentApplications = [...applications]
    .sort((a, b) =>
      new Date(b.applied_at || 0) -
      new Date(a.applied_at || 0)
    )
    .slice(0, 3)

  const getJobApplications = jobId =>
    applications.filter(app =>
      String(app.job_id) === String(jobId)
    )

  const quickActions = [
    ['/post-job', 'Post a New Job', 'Create a new job opportunity'],
    ['/manage-jobs', 'Manage Jobs', 'Edit and manage job posts'],
    ['/review-applicants', 'Review Applicants', 'Review candidate applications'],
    ['/schedule-interview', 'Schedule Interview', 'Schedule candidate interviews'],
    ['/interviews', 'View Interviews', 'Manage interview schedules'],
  ]

  return (
    <main className="recruiter-dashboard">

      <div className="dashboard-header">

        <div>
          <span className="section-label">Recruiter Dashboard</span>

          <h1>{welcomeMessage}</h1>

          <p>
            Manage job posts, review applicants
            and organize your recruitment workflow.
          </p>

          {session?.user?.company && (
            <p className="dashboard-muted">
              {session.user.company}
            </p>
          )}
        </div>

        <Link
          to="/post-job"
          className="dashboard-primary-btn"
        >
          + Post a Job
        </Link>

      </div>

      {location.state?.accessDenied && (
        <p role="alert" style={{ color: '#dc2626' }}>
          You do not have permission to access that page.
        </p>
      )}

      {loading ? (
        <section className="dashboard-panel">
          <h2>Loading dashboard...</h2>
          <p>Retrieving recruitment information.</p>
        </section>
      ) : error ? (
        <section className="dashboard-panel">
          <h2>Dashboard unavailable</h2>
          <p role="alert">{error}</p>

          <button
            className="dashboard-secondary-btn"
            onClick={() => setReload(value => value + 1)}
          >
            Try Again
          </button>

          <Link
            to="/login"
            className="dashboard-secondary-btn"
          >
            Sign in again
          </Link>
        </section>
      ) : (
        <>

          <section className="dashboard-stats">

            {[
              ['Active Jobs', activeJobs.length, '/manage-jobs', 'Jobs with active status'],
              ['Total Applicants', applications.length, '/review-applicants', 'Applications across your jobs'],
              ['Shortlisted', shortlisted, '/review-applicants', 'Shortlisted applications'],
              ['Interview Stage', interviewApplications, '/interviews', 'Applications at interview stage'],
            ].map(([label, value, path, description]) => (

              <Link
                key={label}
                to={path}
                className="dashboard-stat-card dashboard-stat-link"
              >
                <span>{label}</span>
                <h2>{value}</h2>
                <p>{description}</p>
              </Link>

            ))}

          </section>

          <section className="dashboard-grid">

            <div className="dashboard-panel">

              <div className="dashboard-panel-header">
                <div>
                  <span className="section-label">Recruitment</span>
                  <h2>Hiring Overview</h2>
                </div>
              </div>

              <p className="dashboard-muted">
                Track your recruitment progress.
              </p>

              <div className="profile-checklist">

                {[
                  ['Total Job Posts', jobs.length],
                  ['Active Jobs', activeJobs.length],
                  ['Closed Jobs', closedJobs.length],
                  ['Applications to Review', reviewCount],
                  ['Shortlisted', shortlisted],
                  ['Interview Stage', interviewApplications],
                  ['Selected', countStatus('selected')],
                  ['Rejected', countStatus('rejected')],
                  ['Withdrawn', countStatus('withdrawn')],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}

              </div>

              <Link
                to="/manage-jobs"
                className="dashboard-secondary-btn"
              >
                Manage Jobs
              </Link>

            </div>

            <div className="dashboard-panel">

              <div className="dashboard-panel-header">
                <div>
                  <span className="section-label">Quick Actions</span>
                  <h2>Recruitment Tools</h2>
                </div>
              </div>

              <div className="recruiter-quick-actions">

                {quickActions.map(([path, title, description]) => (
                  <Link
                    key={path}
                    to={path}
                    className="recruiter-action-item"
                  >
                    <div>
                      <strong>{title}</strong>
                      <span>{description}</span>
                    </div>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}

              </div>

            </div>

          </section>

          <section className="dashboard-section">

            <div className="dashboard-section-heading">

              <div>
                <span className="section-label">Applications</span>
                <h2>Recent Applicants</h2>
              </div>

              <Link
                to="/review-applicants"
                className="dashboard-text-btn"
              >
                View All Applicants
              </Link>

            </div>

            {recentApplications.length ? (

              <div className="recruiter-candidate-grid">

                {recentApplications.map(app => (
                  <div
                    className="recruiter-candidate-card"
                    key={app.application_id}
                  >

                    <div className="candidate-avatar">
                      {(app.candidate_name || '?').charAt(0).toUpperCase()}
                    </div>

                    <h3>{app.candidate_name}</h3>
                    <p>{app.job_title}</p>
                    <span>{app.candidate_email}</span>

                    <p style={{ marginTop: '12px', color: '#2563eb' }}>
                      AI Match: {app.match_score == null
                        ? 'Not calculated'
                        : `${Number(app.match_score).toFixed(1)}%`}
                    </p>

                    <div className="candidate-card-bottom">

                      <span className={`candidate-status ${app.status.replaceAll('_', '-')}`}>
                        {STATUS[app.status] || app.status}
                      </span>

                      <Link
                        to={`/review-applicants?job=${app.job_id}`}
                        className="candidate-profile-link"
                      >
                        Review Application
                      </Link>

                    </div>

                  </div>
                ))}

              </div>

            ) : (
              <div className="no-applicants">
                <h3>No applicants yet</h3>
                <p>Candidate applications will appear here.</p>
              </div>
            )}

          </section>

          <section className="dashboard-section">

            <div className="dashboard-section-heading">
              <div>
                <span className="section-label">AI Recruitment</span>
                <h2>AI Candidate Screening</h2>
              </div>
            </div>

            <div className="dashboard-panel">

              <h3>AI Matching & Skill Gap Analysis</h3>

              <p className="dashboard-muted">
                Compare candidate CVs with job requirements
                using TF-IDF similarity and required skill matching.
              </p>

              <div className="profile-checklist">

                {[
                  ['Total Applications', applications.length],
                  ['Analyzed Applications', matchedApplications.length],
                  ['Awaiting Analysis', applications.length - matchedApplications.length],
                  ['Average Match Score', averageMatch == null
                    ? 'Not available'
                    : `${averageMatch.toFixed(1)}%`],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}

              </div>

              <p className="dashboard-muted">
                Matching scores support recruiter review.
                Final hiring decisions remain with recruiters.
              </p>

              <Link
                to="/review-applicants"
                className="dashboard-primary-btn"
              >
                Review AI Matching
              </Link>

            </div>

          </section>

          <section className="dashboard-section">

            <div className="dashboard-section-heading">
              <div>
                <span className="section-label">Hiring Workflow</span>
                <h2>Interview Overview</h2>
              </div>

              <Link
                to="/interviews"
                className="dashboard-text-btn"
              >
                View All Interviews
              </Link>
            </div>

            <div className="dashboard-panel">

              <div className="profile-checklist">

                <div>
                  <span>Applications at Interview Stage</span>
                  <strong>{interviewApplications}</strong>
                </div>

                <div>
                  <span>Shortlisted Applications</span>
                  <strong>{shortlisted}</strong>
                </div>

              </div>

              <p className="dashboard-muted">
                Open the interview management page
                to manage individual interview schedules.
              </p>

              <Link
                to="/schedule-interview"
                className="dashboard-secondary-btn"
              >
                Schedule Interview
              </Link>

            </div>

          </section>

          <section className="dashboard-section">

            <div className="dashboard-section-heading">
              <div>
                <span className="section-label">Job Management</span>
                <h2>Active Job Posts</h2>
              </div>

              <Link
                to="/manage-jobs"
                className="dashboard-text-btn"
              >
                Manage All Jobs
              </Link>
            </div>

            {activeJobs.length ? (

              <div className="application-table">

                <div className="recruiter-job-table-header">
                  <span>Job Position</span>
                  <span>Applicants</span>
                  <span>Shortlisted</span>
                  <span>Status</span>
                </div>

                {activeJobs.map(job => {

                  const jobApplications =
                    getJobApplications(job.job_id)

                  return (
                    <div
                      className="recruiter-job-row"
                      key={job.job_id}
                    >

                      <Link to={`/review-applicants?job=${job.job_id}`}>
                        <strong>{job.job_title}</strong>
                      </Link>

                      <span>{jobApplications.length}</span>

                      <span>
                        {jobApplications.filter(
                          app => app.status === 'shortlisted'
                        ).length}
                      </span>

                      <span className="job-active-status">
                        Active
                      </span>

                    </div>
                  )
                })}

              </div>

            ) : (
              <div className="manage-jobs-empty">
                <h3>No active jobs</h3>
                <Link
                  to="/post-job"
                  className="dashboard-primary-btn"
                >
                  + Post a Job
                </Link>
              </div>
            )}

          </section>

        </>
      )}

    </main>
  )
}

export default RecruiterDashboard
