
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import {
  candidateApi,
  getCandidateSession,
  formatStatus,
  formatDate,
} from '../services/candidateApi'

function hasValue(value) {
  if (Array.isArray(value)) {
    return value.length > 0
  }

  return String(value ?? '').trim() !== ''
}

function CandidateDashboard() {
  const location = useLocation()
  const { user } = getCandidateSession()

  const [profile, setProfile] = useState(null)
  const [applications, setApplications] = useState([])
  const [jobs, setJobs] = useState([])
  const [cvs, setCvs] = useState([])
  const [interviews, setInterviews] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [withdrawing, setWithdrawing] = useState(null)

  const firstName =
    user?.name?.trim().split(/\s+/)[0] ||
    'Candidate'

  const welcomeMessage =
    location.state?.registrationSuccess
      ? `Welcome to HireSense, ${firstName}!`
      : `Welcome, ${firstName}!`

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal

    async function loadDashboard() {
      setLoading(true)
      setError('')

      try {
        const [
          profileData,
          applicationData,
          jobData,
          cvData,
          interviewData,
        ] = await Promise.all([
          candidateApi(
            '/api/candidate/profile',
            { signal }
          ),

          candidateApi(
            '/api/applications/my-applications',
            { signal }
          ),

          candidateApi(
            '/api/jobs',
            { signal }
          ),

          candidateApi(
            '/api/cv/my-cvs',
            { signal }
          ),

          candidateApi(
            '/api/interviews/my-interviews',
            { signal }
          ),
        ])

        if (signal.aborted) return

        setProfile(profileData)
        setApplications(applicationData)
        setJobs(jobData)
        setCvs(cvData)
        setInterviews(interviewData)

      } catch (err) {
        if (!signal.aborted) {
          setError(err.message)
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => controller.abort()

  }, [location.key])

  async function withdrawApplication(applicationId) {
    const confirmed = window.confirm(
      'Are you sure you want to withdraw this application?'
    )

    if (!confirmed) return

    setWithdrawing(applicationId)
    setError('')

    try {
      const updated = await candidateApi(
        `/api/applications/${applicationId}/withdraw`,
        { method: 'PATCH' }
      )

      setApplications(previous =>
        previous.map(application =>
          application.application_id === applicationId
            ? updated
            : application
        )
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setWithdrawing(null)
    }
  }

  const latestCV = [...cvs]
    .sort((a, b) => b.cv_id - a.cv_id)
    .find(cv => cv.parsing_status === 'completed')

  const completionFields = [
    profile?.name,
    profile?.phone,
    profile?.location,
    profile?.job_title,
    profile?.bio,
    profile?.skills,
    profile?.experience,
    profile?.education,
    latestCV?.file_name,
  ]

  const profileCompletion = Math.round(
    completionFields.filter(hasValue).length /
    completionFields.length * 100
  )

  const profileChecks = [
    {
      label: 'Personal Information',
      done:
        hasValue(profile?.name) &&
        hasValue(profile?.phone),
    },
    {
      label: 'CV Added',
      done: Boolean(latestCV),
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

  const countStatus = (...statuses) =>
    applications.filter(application =>
      statuses.includes(application.status)
    ).length

  const totalApplications = applications.length

  const shortlistedCount =
    countStatus('shortlisted')

  const underReviewCount =
    countStatus('applied', 'under_review')

  const selectedCount =
    countStatus('selected')

  const rejectedCount =
    countStatus('rejected')

  const withdrawnCount =
    countStatus('withdrawn')

  const activeInterviews = interviews.filter(
    interview =>
      ['scheduled', 'rescheduled'].includes(
        interview.status
      )
  )

  const latestJobs = [...jobs]
    .filter(job => job.status === 'active')
    .sort((a, b) => b.job_id - a.job_id)
    .slice(0, 3)

  const evaluatedApplications = applications.filter(
    application => application.match_score != null
  )

  const averageScore =
    evaluatedApplications.length > 0
      ? (
          evaluatedApplications.reduce(
            (sum, application) =>
              sum + Number(application.match_score),
            0
          ) / evaluatedApplications.length
        ).toFixed(1)
      : null

  return (
    <main className="candidate-dashboard">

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

      {location.state?.accessDenied && (
        <p role="alert" style={{ color: '#dc2626' }}>
          You do not have permission to access that page.
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: '#dc2626' }}>
          {error}
        </p>
      )}

      {loading ? (
        <div className="dashboard-panel">
          <p>Loading your dashboard...</p>
        </div>
      ) : error && !profile ? (
        <div className="dashboard-panel">
          <h3>Unable to load dashboard</h3>

          <button
            className="dashboard-primary-btn"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      ) : (
        <>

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
                activeInterviews.length,
                'Active interviews',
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
                  : 'Complete your professional profile.'}
              </p>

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

              <div className="profile-checklist">

                {profileChecks.map(item => (
                  <div key={item.label}>

                    <span>{item.label}</span>

                    <strong
                      style={{
                        color: item.done
                          ? '#16a34a'
                          : '#dc2626',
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
                Edit Profile
              </Link>

            </div>

            <div className="dashboard-panel">

              <div className="dashboard-panel-header">
                <div>
                  <span className="section-label">
                    Progress
                  </span>
                  <h2>Application Progress</h2>
                </div>
              </div>

              <div className="profile-checklist">

                {[
                  ['Total Applications', totalApplications],
                  ['Under Review', underReviewCount],
                  ['Shortlisted', shortlistedCount],
                  ['Interview Stage', countStatus('interview_scheduled')],
                  ['Selected', selectedCount],
                  ['Rejected', rejectedCount],
                  ['Withdrawn', withdrawnCount],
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

              {latestCV ? (
                <>
                  <div className="profile-checklist">

                    <div>
                      <span>Current CV</span>
                      <strong>{latestCV.file_name}</strong>
                    </div>

                    <div>
                      <span>Parsing Status</span>
                      <strong style={{ color: '#16a34a' }}>
                        Completed
                      </strong>
                    </div>

                    <div>
                      <span>Uploaded On</span>
                      <strong>
                        {formatDate(latestCV.uploaded_at)}
                      </strong>
                    </div>

                    <div>
                      <span>Total Uploaded CVs</span>
                      <strong>{cvs.length}</strong>
                    </div>

                  </div>

                  <p className="dashboard-muted">
                    Your parsed CV is ready for
                    job applications and AI matching.
                  </p>
                </>
              ) : (
                <>
                  <h3>No successfully parsed CV yet</h3>

                  <p className="dashboard-muted">
                    Upload a PDF or DOCX CV when
                    applying for a job.
                  </p>
                </>
              )}

              <Link
                to="/jobs"
                className="dashboard-secondary-btn"
              >
                Browse Jobs
              </Link>

            </div>

          </section>

          {/* AI MATCHING */}

          <section className="dashboard-section">

            <div className="dashboard-section-heading">
              <div>
                <span className="section-label">
                  AI Matching
                </span>
                <h2>AI Match & Skill Gap Analysis</h2>
              </div>
            </div>

            <div className="dashboard-panel">

              <div className="profile-checklist">

                <div>
                  <span>Evaluated Applications</span>
                  <strong>
                    {evaluatedApplications.length}
                  </strong>
                </div>

                <div>
                  <span>Average Match Score</span>
                  <strong>
                    {averageScore === null
                      ? 'Not evaluated'
                      : `${averageScore}%`}
                  </strong>
                </div>

              </div>

              <p className="dashboard-muted">
                Match scores compare CV content with
                job requirements. They are screening
                indicators, not hiring decisions.
              </p>

            </div>

            {evaluatedApplications.map(application => (

              <div
                className="dashboard-panel"
                key={application.application_id}
                style={{ marginTop: '16px' }}
              >

                <div className="dashboard-panel-header">
                  <div>
                    <h3>{application.job_title}</h3>
                    <p>{application.company_name}</p>
                  </div>

                  <span className="profile-percentage">
                    {application.match_score}%
                  </span>
                </div>

                <div className="profile-progress">
                  <div
                    className="profile-progress-fill"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(
                          100,
                          Number(application.match_score)
                        )
                      )}%`,
                    }}
                  />
                </div>

                <div className="profile-checklist">

                  <div>
                    <span>Skill Score</span>
                    <strong>
                      {application.skill_score == null
                        ? 'Not available'
                        : `${application.skill_score}%`}
                    </strong>
                  </div>

                </div>

                <h4>Matched Skills</h4>

                <p style={{ color: '#16a34a' }}>
                  {application.matched_skills?.length
                    ? application.matched_skills.join(', ')
                    : 'No matching skills detected'}
                </p>

                <h4>Skill Gap</h4>

                <p style={{ color: '#d97706' }}>
                  {application.missing_skills?.length
                    ? application.missing_skills.join(', ')
                    : 'No missing required skills detected'}
                </p>

                <small className="dashboard-muted">
                  Missing skills are skills not detected
                  in the submitted CV.
                </small>

              </div>

            ))}

            {evaluatedApplications.length === 0 && (
              <p className="dashboard-muted">
                Match results will appear when a
                recruiter evaluates your application.
              </p>
            )}

          </section>

          {/* INTERVIEWS */}

          <section className="dashboard-section">

            <div className="dashboard-section-heading">
              <div>
                <span className="section-label">
                  Interviews
                </span>
                <h2>My Interviews</h2>
              </div>
            </div>

            {interviews.length === 0 ? (
              <div className="dashboard-panel">
                <h3>No interviews scheduled</h3>
                <p className="dashboard-muted">
                  Your interview details will appear here.
                </p>
              </div>
            ) : (

              interviews.map(interview => (

                <div
                  className="dashboard-panel"
                  key={interview.interview_id}
                  style={{ marginBottom: '16px' }}
                >

                  <div className="dashboard-panel-header">

                    <div>
                      <h3>{interview.job_title}</h3>
                      <p>{interview.company_name}</p>
                    </div>

                    <strong>
                      {formatStatus(interview.status)}
                    </strong>

                  </div>

                  <div className="profile-checklist">

                    <div>
                      <span>Date</span>
                      <strong>
                        {formatDate(interview.interview_date)}
                      </strong>
                    </div>

                    <div>
                      <span>Time (Bangladesh)</span>
                      <strong>
                        {interview.interview_time?.slice(0, 5)}
                      </strong>
                    </div>

                    <div>
                      <span>Duration</span>
                      <strong>
                        {interview.duration_minutes} minutes
                      </strong>
                    </div>

                    <div>
                      <span>Mode</span>
                      <strong>
                        {formatStatus(interview.interview_mode)}
                      </strong>
                    </div>

                    <div>
                      <span>Round</span>
                      <strong>
                        {interview.interview_round}
                      </strong>
                    </div>

                    {interview.location && (
                      <div>
                        <span>Location</span>
                        <strong>{interview.location}</strong>
                      </div>
                    )}

                  </div>

                  {interview.instructions && (
                    <p>{interview.instructions}</p>
                  )}

                  {['scheduled', 'rescheduled'].includes(
                    interview.status
                  ) &&
                    interview.meeting_link?.startsWith(
                      'https://'
                    ) && (
                      <a
                        href={interview.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dashboard-primary-btn"
                      >
                        Join Interview
                      </a>
                    )}

                </div>

              ))
            )}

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

                {latestJobs.map(job => (

                  <div
                    className="recommended-job-card"
                    key={job.job_id}
                  >

                    <div className="job-match">
                      Active Job
                    </div>

                    <h3>{job.job_title}</h3>
                    <p>{job.company_name}</p>
                    <span>{job.location}</span>

                    <Link
                      to={`/jobs/${job.job_id}`}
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
                  New job opportunities will appear here.
                </p>
              </div>

            )}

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

              <span>{totalApplications} total</span>

            </div>

            {applications.length > 0 ? (

              <div className="application-table">

                <div className="application-table-header">
                  <span>Position</span>
                  <span>Company</span>
                  <span>Status</span>
                </div>

                {applications.map(application => (

                  <div
                    className="application-row"
                    key={application.application_id}
                  >

                    <div>

                      <strong>
                        {application.job_title}
                      </strong>

                      <small
                        style={{
                          display: 'block',
                          marginTop: '4px',
                          opacity: 0.65,
                        }}
                      >
                        Applied {formatDate(application.applied_at)}
                      </small>

                      <small style={{ display: 'block' }}>
                        AI Match: {
                          application.match_score == null
                            ? 'Not evaluated'
                            : `${application.match_score}%`
                        }
                      </small>

                    </div>

                    <span>
                      {application.company_name}
                    </span>

                    <div>

                      <span
                        className={`application-status ${
                          application.status.replaceAll('_', '-')
                        }`}
                      >
                        {formatStatus(application.status)}
                      </span>

                      {[
                        'applied',
                        'under_review',
                        'shortlisted',
                      ].includes(application.status) && (

                        <button
                          type="button"
                          disabled={withdrawing !== null}
                          onClick={() =>
                            withdrawApplication(
                              application.application_id
                            )
                          }
                          style={{
                            display: 'block',
                            marginTop: '8px',
                            color: '#dc2626',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          {withdrawing === application.application_id
                            ? 'Withdrawing...'
                            : 'Withdraw'}
                        </button>

                      )}

                    </div>

                  </div>

                ))}

              </div>

            ) : (

              <div className="no-applicants">

                <h3>No applications yet</h3>

                <p>
                  Your submitted applications
                  will appear here.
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

        </>
      )}

    </main>
  )
}

export default CandidateDashboard
