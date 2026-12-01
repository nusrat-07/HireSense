
import { useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'

/* =================================
   STORAGE CONFIGURATION
================================= */

const STORAGE_KEYS = {
  session: 'hireai_current_user',
  jobs: 'hireai_jobs',
  applications: 'hireai_applications',
  interviews: 'hireai_interviews',
}

function readArray(key) {
  try {
    const saved = JSON.parse(
      localStorage.getItem(key) || '[]'
    )

    return Array.isArray(saved)
      ? saved.filter(Boolean)
      : []
  } catch {
    return []
  }
}

function readUser() {
  try {
    const saved =
      sessionStorage.getItem(STORAGE_KEYS.session) ||
      localStorage.getItem(STORAGE_KEYS.session)

    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}

function normalize(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function sameId(first, second) {
  return (
    first != null &&
    second != null &&
    String(first) !== '' &&
    String(first) === String(second)
  )
}

/* =================================
   RECRUITER DASHBOARD
================================= */

function RecruiterDashboard() {
  const location = useLocation()

  const currentUser = useMemo(
    readUser,
    [location.key]
  )

  const firstName =
    currentUser?.name?.trim().split(/\s+/)[0] ||
    'Recruiter'

  const welcomeMessage =
    location.state?.registrationSuccess
      ? `Welcome to HireSense, ${firstName}!`
      : `Welcome, ${firstName}!`

  /* =================================
     RECRUITER'S OWN JOBS
  ================================= */

  const allJobs = useMemo(() => {
    if (!currentUser?.id) return []

    return readArray(STORAGE_KEYS.jobs).filter(
      (job) => {
        const ownerId =
          job.recruiterId ??
          job.createdBy ??
          job.userId

        return sameId(
          ownerId,
          currentUser.id
        )
      }
    )
  }, [currentUser])

  const activeJobs = allJobs.filter(
    (job) => normalize(job.status) === 'active'
  )

  const closedJobs = allJobs.filter(
    (job) => normalize(job.status) === 'closed'
  )

  /* =================================
     APPLICATION DATA
  ================================= */

  const applications = useMemo(() => {
    return readArray(
      STORAGE_KEYS.applications
    ).filter(
      (application) =>
        allJobs.some(
          (job) =>
            sameId(
              job.id,
              application.jobId
            ) &&
            (
              !application.source ||
              application.source === 'recruiter'
            )
        )
    )
  }, [allJobs])

  const shortlisted = applications.filter(
    (application) =>
      normalize(application.status) ===
      'shortlisted'
  )

  const applicationsToReview =
    applications.filter(
      (application) =>
        [
          '',
          'new',
          'applied',
          'review',
          'under review',
        ].includes(
          normalize(application.status)
        )
    )

  const selected = applications.filter(
    (application) =>
      ['selected', 'hired'].includes(
        normalize(application.status)
      )
  )

  const rejected = applications.filter(
    (application) =>
      normalize(application.status) ===
      'rejected'
  )

  /* =================================
     INTERVIEW DATA
  ================================= */

  const interviews = useMemo(() => {
    if (!currentUser?.id) return []

    return readArray(
      STORAGE_KEYS.interviews
    ).filter((interview) => {
      const ownerId =
        interview.recruiterId ??
        interview.createdBy

      if (ownerId != null) {
        return sameId(
          ownerId,
          currentUser.id
        )
      }

      const belongsToJob = allJobs.some(
        (job) =>
          sameId(job.id, interview.jobId)
      )

      const belongsToApplication =
        applications.some(
          (application) =>
            sameId(
              application.id,
              interview.applicationId
            )
        )

      return (
        belongsToJob ||
        belongsToApplication
      )
    })
  }, [currentUser, allJobs, applications])

  const scheduledInterviews =
    interviews.filter(
      (interview) =>
        normalize(interview.status) ===
        'scheduled'
    )

  const completedInterviews =
    interviews.filter(
      (interview) =>
        normalize(interview.status) ===
        'completed'
    )

  const cancelledInterviews =
    interviews.filter(
      (interview) =>
        ['cancelled', 'canceled'].includes(
          normalize(interview.status)
        )
    )

  /* =================================
     RECENT APPLICATIONS
  ================================= */

  const recentApplications = [...applications]
    .sort(
      (a, b) =>
        new Date(b.appliedAt || 0) -
        new Date(a.appliedAt || 0)
    )
    .slice(0, 3)

  /* =================================
     JOB-SPECIFIC STATISTICS
  ================================= */

  const getJobApplications = (jobId) =>
    applications.filter(
      (application) =>
        sameId(application.jobId, jobId)
    )

  const getJobShortlisted = (jobId) =>
    getJobApplications(jobId).filter(
      (application) =>
        normalize(application.status) ===
        'shortlisted'
    ).length

  /* =================================
     QUICK ACTIONS
  ================================= */

  const quickActions = [
    {
      path: '/post-job',
      title: 'Post a New Job',
      description:
        'Create a new job opportunity',
    },
    {
      path: '/manage-jobs',
      title: 'Manage Jobs',
      description:
        'Edit, close or manage job posts',
    },
    {
      path: '/review-applicants',
      title: 'Review Applicants',
      description:
        'Review applications for your jobs',
    },
    {
      path: '/schedule-interview',
      title: 'Schedule Interview',
      description:
        'Schedule a candidate interview',
    },
    {
      path: '/interviews',
      title: 'View Interviews',
      description:
        `${scheduledInterviews.length} scheduled • ${completedInterviews.length} completed`,
    },
  ]

  /* =================================
     DASHBOARD INTERFACE
  ================================= */

  return (
    <main className="recruiter-dashboard">

      {/* DASHBOARD HEADER */}

      <div className="dashboard-header">

        <div>

          <span className="section-label">
            Recruiter Dashboard
          </span>

          <h1>{welcomeMessage}</h1>

          <p>
            Manage your job posts, review applicants
            and organize your recruitment workflow.
          </p>

          {currentUser?.company && (
            <p className="dashboard-muted">
              {currentUser.company}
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

      {/* ACCESS DENIED MESSAGE */}

      {location.state?.accessDenied && (
        <div
          role="alert"
          style={{
            padding: '14px 18px',
            marginBottom: '20px',
            border: '1px solid #fca5a5',
            borderRadius: '10px',
            color: '#dc2626',
          }}
        >
          You do not have permission to access
          that page.
        </div>
      )}

      {/* DASHBOARD STATISTICS */}

      <section className="dashboard-stats">

        <Link
          to="/manage-jobs"
          className="dashboard-stat-card dashboard-stat-link"
        >

          <span>Active Jobs</span>

          <h2>{activeJobs.length}</h2>

          <p>Currently hiring →</p>

        </Link>

        <Link
          to="/review-applicants"
          className="dashboard-stat-card dashboard-stat-link"
        >

          <span>Total Applicants</span>

          <h2>{applications.length}</h2>

          <p>Applications across your job posts →</p>

        </Link>

        <div className="dashboard-stat-card">

          <span>Shortlisted</span>

          <h2>{shortlisted.length}</h2>

          <p>Shortlisted applications</p>

        </div>

        <Link
          to="/interviews"
          className="dashboard-stat-card dashboard-stat-link"
        >

          <span>Scheduled Interviews</span>

          <h2>{scheduledInterviews.length}</h2>

          <p>
            {interviews.length} total interviews →
          </p>

        </Link>

      </section>

      {/* MAIN DASHBOARD GRID */}

      <section className="dashboard-grid">

        {/* HIRING OVERVIEW */}

        <div className="dashboard-panel">

          <div className="dashboard-panel-header">

            <div>

              <span className="section-label">
                Recruitment
              </span>

              <h2>Hiring Overview</h2>

            </div>

          </div>

          <p className="dashboard-muted">
            {activeJobs.length > 0
              ? 'Manage your active job listings and track candidate applications from one place.'
              : 'You currently have no active job posts. Create a new listing to start receiving applications.'}
          </p>

          <div className="profile-checklist">

            {[
              ['Total Job Posts', allJobs.length],
              ['Active Jobs', activeJobs.length],
              ['Closed Jobs', closedJobs.length],
              [
                'Applications to Review',
                applicationsToReview.length,
              ],
              [
                'Shortlisted',
                shortlisted.length,
              ],
              [
                'Selected',
                selected.length,
              ],
              [
                'Rejected',
                rejected.length,
              ],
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

        {/* QUICK ACTIONS */}

        <div className="dashboard-panel">

          <div className="dashboard-panel-header">

            <div>

              <span className="section-label">
                Quick Actions
              </span>

              <h2>Recruitment Tools</h2>

            </div>

          </div>

          <div className="recruiter-quick-actions">

            {quickActions.map((action) => (

              <Link
                key={action.path}
                to={action.path}
                className="recruiter-action-item"
              >

                <div>

                  <strong>
                    {action.title}
                  </strong>

                  <span>
                    {action.description}
                  </span>

                </div>

                <span aria-hidden="true">
                  →
                </span>

              </Link>

            ))}

          </div>

        </div>

      </section>

      {/* RECENT APPLICANTS */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>

            <span className="section-label">
              Applications
            </span>

            <h2>Recent Applicants</h2>

          </div>

          <Link
            to="/review-applicants"
            className="dashboard-text-btn"
          >
            View All Applicants
          </Link>

        </div>

        {recentApplications.length > 0 ? (

          <div className="recruiter-candidate-grid">

            {recentApplications.map(
              (application) => {

                const candidateName =
                  application.name ||
                  application.fullName ||
                  application.candidateName ||
                  application.email ||
                  'Applicant'

                const status =
                  application.status || 'New'

                const job = allJobs.find(
                  (item) =>
                    sameId(
                      item.id,
                      application.jobId
                    )
                )

                return (

                  <div
                    className="recruiter-candidate-card"
                    key={application.id}
                  >

                    <div className="candidate-avatar">

                      {String(candidateName)
                        .charAt(0)
                        .toUpperCase()}

                    </div>

                    <h3>{candidateName}</h3>

                    <p>
                      {application.jobTitle ||
                        job?.title ||
                        'Job Applicant'}
                    </p>

                    <span>
                      {application.email || ''}
                    </span>

                    <div className="candidate-card-bottom">

                      <span
                        className={`candidate-status ${normalize(
                          status
                        ).replace(/\s+/g, '-')}`}
                      >
                        {status}
                      </span>

                      <Link
                        to="/review-applicants"
                        className="candidate-profile-link"
                      >
                        Review Application
                      </Link>

                    </div>

                  </div>

                )
              }
            )}

          </div>

        ) : (

          <div className="no-applicants">

            <h3>No applicants yet</h3>

            <p>
              Candidates who apply for your job
              posts will appear here.
            </p>

            <Link
              to="/manage-jobs"
              className="dashboard-secondary-btn"
            >
              Manage Job Posts
            </Link>

          </div>

        )}

      </section>

      {/* AI CV SCREENING */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>

            <span className="section-label">
              AI Recruitment
            </span>

            <h2>AI Candidate Screening</h2>

          </div>

        </div>

        <div className="dashboard-panel">

          <h3>AI screening is not available yet</h3>

          <p className="dashboard-muted">
            The AI screening service will analyze
            candidate CVs, compare qualifications
            with job requirements and provide
            explainable matching results after
            integration.
          </p>

          <Link
            to="/review-applicants"
            className="dashboard-secondary-btn"
          >
            Review Applicants Manually
          </Link>

        </div>

      </section>

      {/* INTERVIEW OVERVIEW */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>

            <span className="section-label">
              Hiring Workflow
            </span>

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

            {[
              [
                'Total Interviews',
                interviews.length,
              ],
              [
                'Scheduled',
                scheduledInterviews.length,
              ],
              [
                'Completed',
                completedInterviews.length,
              ],
              [
                'Cancelled',
                cancelledInterviews.length,
              ],
            ].map(([label, value]) => (

              <div key={label}>

                <span>{label}</span>

                <strong>{value}</strong>

              </div>

            ))}

          </div>

          <Link
            to="/schedule-interview"
            className="dashboard-secondary-btn"
          >
            Schedule Interview
          </Link>

        </div>

      </section>

      {/* ACTIVE JOB POSTS */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>

            <span className="section-label">
              Job Management
            </span>

            <h2>Active Job Posts</h2>

          </div>

          <Link
            to="/manage-jobs"
            className="dashboard-text-btn"
          >
            Manage All Jobs
          </Link>

        </div>

        {activeJobs.length > 0 ? (

          <div className="application-table">

            <div className="recruiter-job-table-header">

              <span>Job Position</span>

              <span>Applicants</span>

              <span>Shortlisted</span>

              <span>Status</span>

            </div>

            {activeJobs.map((job) => (

              <div
                className="recruiter-job-row"
                key={job.id}
              >

                <strong>
                  {job.title}
                </strong>

                <span>
                  {getJobApplications(job.id).length}
                </span>

                <span>
                  {getJobShortlisted(job.id)}
                </span>

                <span className="job-active-status">
                  {job.status}
                </span>

              </div>

            ))}

          </div>

        ) : (

          <div className="manage-jobs-empty">

            <h3>No active jobs</h3>

            <p>
              You don't currently have any active
              job listings. Post a new job to
              start receiving applications.
            </p>

            <Link
              to="/post-job"
              className="dashboard-primary-btn"
            >
              + Post a Job
            </Link>

          </div>

        )}

      </section>

    </main>
  )
}

export default RecruiterDashboard
