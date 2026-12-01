
import { useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'

/* =================================
   STORAGE CONFIGURATION
================================= */

const STORAGE_KEYS = {
  session: 'hireai_current_user',
  applications: 'hireai_applications',
  profiles: 'hireai_candidate_profiles',
  jobs: 'hireai_jobs',
}

function readArray(key) {
  try {
    const value = JSON.parse(
      localStorage.getItem(key) || '[]'
    )

    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function readUser() {
  try {
    const value =
      sessionStorage.getItem(STORAGE_KEYS.session) ||
      localStorage.getItem(STORAGE_KEYS.session)

    return value ? JSON.parse(value) : null
  } catch {
    return null
  }
}

function hasValue(value) {
  if (Array.isArray(value)) {
    return value.some(
      (item) => String(item ?? '').trim() !== ''
    )
  }

  return String(value ?? '').trim() !== ''
}

function normalizeStatus(status) {
  return String(status || 'New')
    .trim()
    .toLowerCase()
}

function formatDate(value) {
  if (!value) return 'Unknown date'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unknown date'
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

/* =================================
   CANDIDATE DASHBOARD
================================= */

function CandidateDashboard() {
  const location = useLocation()

  const currentUser = useMemo(
    readUser,
    [location.key]
  )

  const firstName =
    currentUser?.name?.trim().split(/\s+/)[0] ||
    'Candidate'

  const welcomeMessage =
    location.state?.registrationSuccess
      ? `Welcome to HireSense, ${firstName}!`
      : `Welcome, ${firstName}!`

  /* =================================
     CANDIDATE APPLICATIONS
  ================================= */

  const applications = useMemo(() => {
    const email = currentUser?.email
      ?.trim()
      .toLowerCase()

    if (!email) return []

    return readArray(
      STORAGE_KEYS.applications
    ).filter(
      (application) =>
        application &&
        String(application.email || '')
          .trim()
          .toLowerCase() === email
    )
  }, [currentUser])

  /* =================================
     CANDIDATE PROFILE
  ================================= */

  const profile = useMemo(() => {
    if (!currentUser) return null

    return (
      readArray(STORAGE_KEYS.profiles).find(
        (item) =>
          item &&
          String(item.userId) ===
            String(currentUser.id)
      ) || null
    )
  }, [currentUser])

  /* =================================
     PROFILE COMPLETION
  ================================= */

  const completionFields = [
    'name',
    'phone',
    'location',
    'jobTitle',
    'bio',
    'skills',
    'experience',
    'education',
    'cvName',
  ]

  const profileCompletion = profile
    ? Math.round(
        (
          completionFields.filter(
            (key) => hasValue(profile[key])
          ).length /
          completionFields.length
        ) * 100
      )
    : 0

  const profileChecks = [
    {
      label: 'Personal Information',
      done:
        hasValue(profile?.name) &&
        hasValue(profile?.phone),
    },
    {
      label: 'CV Added',
      done: hasValue(profile?.cvName),
    },
    {
      label: 'Skills Added',
      done: hasValue(profile?.skills),
    },
    {
      label: 'Work Experience',
      done: hasValue(profile?.experience),
    },
    {
      label: 'Education Added',
      done: hasValue(profile?.education),
    },
  ]

  /* =================================
     AVAILABLE JOBS
  ================================= */

  const availableJobs = useMemo(() => {
    return readArray(STORAGE_KEYS.jobs)
      .filter(
        (job) =>
          job &&
          normalizeStatus(job.status) === 'active'
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0)
      )
  }, [location.key])

  const latestJobs = availableJobs.slice(0, 3)

  /* =================================
     APPLICATION STATISTICS
  ================================= */

  const totalApplications = applications.length

  const interviewCount = applications.filter(
    (application) =>
      normalizeStatus(application.status) ===
      'interview'
  ).length

  const shortlistedCount = applications.filter(
    (application) =>
      normalizeStatus(application.status) ===
      'shortlisted'
  ).length

  const underReviewCount = applications.filter(
    (application) =>
      [
        'new',
        'applied',
        'under review',
      ].includes(
        normalizeStatus(application.status)
      )
  ).length

  const selectedCount = applications.filter(
    (application) =>
      ['selected', 'hired'].includes(
        normalizeStatus(application.status)
      )
  ).length

  const rejectedCount = applications.filter(
    (application) =>
      normalizeStatus(application.status) ===
      'rejected'
  ).length

  /* =================================
     APPLICATION HISTORY
  ================================= */

  const applicationHistory = [...applications]
    .sort(
      (a, b) =>
        new Date(b.appliedAt || 0) -
        new Date(a.appliedAt || 0)
    )

  /* =================================
     DASHBOARD INTERFACE
  ================================= */

  return (
    <main className="candidate-dashboard">

      {/* DASHBOARD HEADER */}

      <div className="dashboard-header">

        <div>
          <span className="section-label">
            Candidate Dashboard
          </span>

          <h1>{welcomeMessage}</h1>

          <p>
            Track your applications, manage your
            profile and discover new opportunities.
          </p>
        </div>

        <Link
          to="/jobs"
          className="dashboard-primary-btn"
        >
          Browse Jobs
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

        {[
          [
            'Applications',
            totalApplications,
            'Total jobs applied',
          ],
          [
            'Interviews',
            interviewCount,
            'Interview stage',
          ],
          [
            'Shortlisted',
            shortlistedCount,
            'Applications shortlisted',
          ],
          [
            'Profile',
            `${profileCompletion}%`,
            'Profile completion',
          ],
        ].map(([label, value, description]) => (

          <div
            className="dashboard-stat-card"
            key={label}
          >
            <span>{label}</span>

            <h2>{value}</h2>

            <p>{description}</p>
          </div>

        ))}

      </section>

      {/* PROFILE AND APPLICATION PROGRESS */}

      <section className="dashboard-grid">

        {/* CANDIDATE PROFILE */}

        <div className="dashboard-panel">

          <div className="dashboard-panel-header">

            <div>
              <span className="section-label">
                Profile
              </span>

              <h2>Candidate Profile</h2>
            </div>

            <span className="profile-percentage">
              {profileCompletion}%
            </span>

          </div>

          <p className="dashboard-muted">
            {profileCompletion === 100
              ? 'Your candidate profile is complete.'
              : 'Complete your professional profile to keep your information ready for job applications.'}
          </p>

          {/* PROFILE PROGRESS BAR */}

          <div
            className="profile-progress"
            role="progressbar"
            aria-label="Profile completion"
            aria-valuenow={profileCompletion}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="profile-progress-fill"
              style={{
                width: `${profileCompletion}%`,
              }}
            />
          </div>

          {/* PROFILE CHECKLIST */}

          <div className="profile-checklist">

            {profileChecks.map((item) => (

              <div key={item.label}>

                <span>{item.label}</span>

                <strong
                  style={{
                    color: item.done
                      ? '#16a34a'
                      : '#dc2626',
                    fontWeight: 700,
                  }}
                >
                  {item.done
                    ? '✓ Complete'
                    : 'Incomplete'}
                </strong>

              </div>

            ))}

          </div>

          <Link
            to="/my-profile"
            className="dashboard-secondary-btn"
          >
            {profile
              ? 'Edit Profile'
              : 'Complete Profile'}
          </Link>

        </div>

        {/* APPLICATION PROGRESS */}

        <div className="dashboard-panel">

          <div className="dashboard-panel-header">

            <div>
              <span className="section-label">
                Progress
              </span>

              <h2>Application Progress</h2>
            </div>

          </div>

          <p className="dashboard-muted">
            Keep track of your current recruitment
            progress.
          </p>

          <div className="profile-checklist">

            {[
              [
                'Total Applications',
                totalApplications,
              ],
              [
                'Under Review',
                underReviewCount,
              ],
              [
                'Shortlisted',
                shortlistedCount,
              ],
              [
                'Interviews',
                interviewCount,
              ],
              [
                'Selected',
                selectedCount,
              ],
              [
                'Rejected',
                rejectedCount,
              ],
            ].map(([label, value]) => (

              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>

            ))}

          </div>

          <Link
            to="/jobs"
            className="dashboard-secondary-btn"
          >
            Find More Jobs
          </Link>

        </div>

      </section>

      {/* CV MANAGEMENT */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>
            <span className="section-label">
              Resume
            </span>

            <h2>My CV</h2>
          </div>

          <Link to="/my-profile">
            Manage CV
          </Link>

        </div>

        <div className="dashboard-panel">

          {hasValue(profile?.cvName) ? (

            <>

              <div className="profile-checklist">

                <div>
                  <span>Current CV</span>
                  <strong>{profile.cvName}</strong>
                </div>

                <div>
                  <span>Status</span>

                  <strong
                    style={{
                      color: '#16a34a',
                    }}
                  >
                    CV recorded
                  </strong>
                </div>

                <div>
                  <span>AI Analysis</span>

                  <strong>
                    Pending integration
                  </strong>
                </div>

              </div>

              <p className="dashboard-muted">
                Your CV information is recorded in
                your profile. AI parsing and matching
                will be available after backend
                integration.
              </p>

              <Link
                to="/my-profile"
                className="dashboard-secondary-btn"
              >
                Manage CV
              </Link>

            </>

          ) : (

            <>

              <h3>No CV added yet</h3>

              <p className="dashboard-muted">
                Add your CV to your candidate profile
                to prepare for job applications and
                future AI analysis.
              </p>

              <Link
                to="/my-profile"
                className="dashboard-secondary-btn"
              >
                Upload CV
              </Link>

            </>

          )}

        </div>

      </section>

      {/* LATEST JOB OPPORTUNITIES */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>
            <span className="section-label">
              Opportunities
            </span>

            <h2>Latest Job Opportunities</h2>
          </div>

          <Link to="/jobs">
            View All Jobs
          </Link>

        </div>

        {latestJobs.length > 0 ? (

          <div className="recommended-job-grid">

            {latestJobs.map((job) => (

              <div
                className="recommended-job-card"
                key={job.id}
              >

                <div className="job-match">
                  Active Job
                </div>

                <h3>{job.title}</h3>

                <p>
                  {job.company || 'Company not specified'}
                </p>

                <span>
                  {job.location || 'Location not specified'}
                </span>

                <Link
                  to={`/jobs/${job.id}?source=recruiter`}
                  className="dashboard-job-btn"
                >
                  View Job
                </Link>

              </div>

            ))}

          </div>

        ) : (

          <div className="no-applicants">

            <h3>No active jobs available</h3>

            <p>
              New job opportunities will appear here
              when recruiters publish job listings.
            </p>

          </div>

        )}

      </section>

      {/* AI JOB RECOMMENDATIONS */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>
            <span className="section-label">
              AI Matching
            </span>

            <h2>Personalized Job Recommendations</h2>
          </div>

        </div>

        <div className="dashboard-panel">

          <h3>AI recommendations are not available yet</h3>

          <p className="dashboard-muted">
            Personalized job recommendations will
            compare your CV, skills, experience and
            qualifications with job requirements
            after the AI matching service is connected.
          </p>

          <Link
            to="/my-profile"
            className="dashboard-secondary-btn"
          >
            Update Your Profile
          </Link>

        </div>

      </section>

      {/* APPLICATION HISTORY */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>
            <span className="section-label">
              Applications
            </span>

            <h2>My Applications</h2>
          </div>

          <span>
            {totalApplications} total
          </span>

        </div>

        {applicationHistory.length > 0 ? (

          <div className="application-table">

            <div className="application-table-header">

              <span>Position</span>

              <span>Company</span>

              <span>Status</span>

            </div>

            {applicationHistory.map((application) => (

              <div
                className="application-row"
                key={application.id}
              >

                <div>

                  <strong>
                    {application.jobTitle ||
                      'Job Position'}
                  </strong>

                  <small
                    style={{
                      display: 'block',
                      marginTop: '4px',
                      opacity: 0.65,
                    }}
                  >
                    Applied{' '}
                    {formatDate(
                      application.appliedAt
                    )}
                  </small>

                </div>

                <span>
                  {application.company ||
                    'Company not specified'}
                </span>

                <span
                  className={`application-status ${normalizeStatus(
                    application.status
                  ).replace(/\s+/g, '-')}`}
                >
                  {application.status || 'New'}
                </span>

              </div>

            ))}

          </div>

        ) : (

          <div className="no-applicants">

            <h3>No applications yet</h3>

            <p>
              When you apply for a job, your
              application and its status will
              appear here.
            </p>

            <Link
              to="/jobs"
              className="dashboard-primary-btn"
            >
              Browse Jobs
            </Link>

          </div>

        )}

      </section>

    </main>
  )
}

export default CandidateDashboard
