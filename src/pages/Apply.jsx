
import { useState } from 'react'
import {
  Link,
  Navigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'

const SESSION_KEY = 'hireai_current_user'
const JOBS_KEY = 'hireai_jobs'
const APPLICATIONS_KEY = 'hireai_applications'
const PROFILES_KEY = 'hireai_candidate_profiles'

/* =================================
   STORAGE HELPERS
================================= */

function readArray(key) {
  const saved = localStorage.getItem(key)
  const parsed = saved ? JSON.parse(saved) : []

  if (!Array.isArray(parsed)) {
    throw new Error('Invalid stored data')
  }

  return parsed
}

function getCurrentUser() {
  try {
    const saved =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY)

    const user = saved ? JSON.parse(saved) : null

    if (
      !user ||
      user.id == null ||
      !user.email ||
      user.accountType !== 'candidate'
    ) {
      return null
    }

    return user
  } catch {
    return null
  }
}

function normalizeEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase()
}

/* =================================
   FIND EXISTING APPLICATION
================================= */

function findApplication(
  applications,
  jobId,
  jobSource,
  user
) {
  if (!user) return null

  return applications.find((application) => {
    if (!application) return false

    const sameJob =
      String(application.jobId) ===
      String(jobId)

    const sameSource =
      (application.jobSource || 'recruiter') ===
      jobSource

    const sameUser =
      (
        application.userId != null &&
        String(application.userId) ===
          String(user.id)
      ) ||
      normalizeEmail(application.email) ===
        normalizeEmail(user.email)

    return sameJob && sameSource && sameUser
  }) || null
}

/* =================================
   LEGACY SAMPLE JOBS
================================= */

const sampleJobs = [
  {
    id: 1,
    title: 'Frontend Developer',
    company: 'TechNova',
    location: 'New York, NY',
    jobType: 'Full Time',
    workMode: 'On-site',
    skills: ['React', 'JavaScript', 'CSS'],
  },
  {
    id: 2,
    title: 'UI/UX Designer',
    company: 'CreativeLabs',
    location: 'Remote',
    jobType: 'Full Time',
    workMode: 'Remote',
    skills: ['Figma', 'UI Design', 'Prototyping'],
  },
  {
    id: 3,
    title: 'Backend Developer',
    company: 'CloudCore',
    location: 'Boston, MA',
    jobType: 'Full Time',
    workMode: 'Hybrid',
    skills: ['Node.js', 'Express', 'MongoDB'],
  },
]

/* =================================
   LOAD APPLICATION PAGE
================================= */

function loadPage(id, source, user) {
  try {
    const jobs = readArray(JOBS_KEY)
    const applications = readArray(APPLICATIONS_KEY)
    const profiles = readArray(PROFILES_KEY)

    const recruiterJob = jobs.find(
      (job) =>
        job && String(job.id) === String(id)
    )

    const sampleJob = sampleJobs.find(
      (job) => String(job.id) === String(id)
    )

    const jobSource =
      source === 'sample'
        ? 'sample'
        : source === 'recruiter'
          ? 'recruiter'
          : recruiterJob
            ? 'recruiter'
            : 'sample'

    const currentJob =
      jobSource === 'recruiter'
        ? recruiterJob
        : sampleJob

    const profile = profiles.find(
      (item) =>
        item &&
        user &&
        String(item.userId) === String(user.id)
    )

    return {
      currentJob,
      jobSource,
      existingApplication: findApplication(
        applications,
        id,
        jobSource,
        user
      ),
      form: {
        name: profile?.name || user?.name || '',
        email: user?.email || '',
        phone: profile?.phone || '',
        coverLetter: '',
      },
      error: '',
    }
  } catch (error) {
    console.error('Could not load application:', error)

    return {
      currentJob: null,
      jobSource: source || 'recruiter',
      existingApplication: null,
      form: {
        name: user?.name || '',
        email: user?.email || '',
        phone: '',
        coverLetter: '',
      },
      error: 'Could not load saved application data.',
    }
  }
}

/* =================================
   ROUTE COMPONENT
================================= */

function Apply() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()

  const source = searchParams.get('source')
  const currentUser = getCurrentUser()

  if (!currentUser) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: `/apply/${id}${
            source
              ? `?source=${encodeURIComponent(source)}`
              : ''
          }`,
        }}
      />
    )
  }

  return (
    <ApplicationPage
      key={`${currentUser.id}-${id}-${source || ''}`}
      id={id}
      source={source}
      currentUser={currentUser}
    />
  )
}

/* =================================
   APPLICATION COMPONENT
================================= */

function ApplicationPage({
  id,
  source,
  currentUser,
}) {
  const [initialData] = useState(
    () => loadPage(id, source, currentUser)
  )

  const { currentJob, jobSource } = initialData

  const [formData, setFormData] = useState(
    initialData.form
  )

  const [cvFile, setCvFile] = useState(null)

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [submittedApplication, setSubmittedApplication] =
    useState(initialData.existingApplication)

  const [justSubmitted, setJustSubmitted] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState(initialData.error)

  const [warningMessage, setWarningMessage] =
    useState('')

  const isClosed =
    String(currentJob?.status || '')
      .trim()
      .toLowerCase() === 'closed'

  const alreadyApplied =
    Boolean(submittedApplication)

  /* =================================
     INPUT HANDLING
  ================================= */

  function handleChange(e) {
    if (alreadyApplied) return

    const { name, value } = e.target

    if (name === 'email') return

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))

    setErrorMessage('')
  }

  /* =================================
     CV VALIDATION
  ================================= */

  function handleFileChange(e) {
    if (alreadyApplied) return

    const file = e.target.files?.[0]

    if (!file) {
      setCvFile(null)
      return
    }

    const allowedExtensions = /\.(pdf|doc|docx)$/i

    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]

    if (
      !allowedExtensions.test(file.name) ||
      (
        file.type &&
        !allowedTypes.includes(file.type)
      )
    ) {
      setErrorMessage(
        'Please upload a PDF, DOC or DOCX file.'
      )

      e.target.value = ''
      setCvFile(null)
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(
        'CV file must be 5 MB or smaller.'
      )

      e.target.value = ''
      setCvFile(null)
      return
    }

    setCvFile(file)
    setErrorMessage('')
  }

  /* =================================
     SUBMIT APPLICATION
  ================================= */

  function handleSubmit(e) {
    e.preventDefault()

    if (
      isSubmitting ||
      alreadyApplied ||
      !currentJob
    ) {
      return
    }

    setErrorMessage('')
    setWarningMessage('')

    if (!formData.name.trim()) {
      setErrorMessage(
        'Please enter your full name.'
      )
      return
    }

    if (!cvFile) {
      setErrorMessage(
        'Please upload your CV.'
      )
      return
    }

    setIsSubmitting(true)

    try {
      const applications =
        readArray(APPLICATIONS_KEY)

      /* CHECK DUPLICATE AGAIN */

      const duplicate = findApplication(
        applications,
        id,
        jobSource,
        currentUser
      )

      if (duplicate) {
        setSubmittedApplication(duplicate)
        setJustSubmitted(false)
        return
      }

      /* CHECK LATEST JOB STATUS */

      const savedJobs = readArray(JOBS_KEY)

      const latestJob =
        jobSource === 'recruiter'
          ? savedJobs.find(
              (job) =>
                String(job.id) === String(id)
            )
          : currentJob

      if (!latestJob) {
        setErrorMessage(
          'This job is no longer available.'
        )
        return
      }

      if (
        String(latestJob.status || '')
          .trim()
          .toLowerCase() === 'closed'
      ) {
        setErrorMessage(
          'This job is no longer accepting applications.'
        )
        return
      }

      /* CREATE APPLICATION */

      const newApplication = {
        id: Date.now(),

        userId: currentUser.id,

        jobId: id,

        jobSource,

        jobTitle: latestJob.title,

        company: latestJob.company,

        jobLocation: latestJob.location || '',

        jobType: latestJob.jobType || '',

        workMode: latestJob.workMode || '',

        name: formData.name.trim(),

        email: normalizeEmail(currentUser.email),

        phone: formData.phone.trim(),

        cvName: cvFile.name,

        coverLetter: formData.coverLetter.trim(),

        status: 'New',

        matchScore: null,

        appliedAt: new Date().toISOString(),
      }

      const updatedApplications = [
        ...applications,
        newApplication,
      ]

      /* SAVE APPLICATION */

      localStorage.setItem(
        APPLICATIONS_KEY,
        JSON.stringify(updatedApplications)
      )

      /*
        IMPORTANT:
        Immediately switch to submitted mode.
        The application form will disappear.
      */

      setSubmittedApplication(newApplication)
      setJustSubmitted(true)
      setCvFile(null)

      /* UPDATE RECRUITER APPLICANT COUNTS */

      if (jobSource === 'recruiter') {
        try {
          const jobApplications =
            updatedApplications.filter(
              (application) =>
                String(application.jobId) ===
                  String(id) &&
                (
                  application.jobSource ||
                  'recruiter'
                ) === 'recruiter'
            )

          const numberOfApplicants =
            jobApplications.length

          const numberShortlisted =
            jobApplications.filter(
              (application) =>
                application.status === 'Shortlisted' ||
                application.status === 'Interview'
            ).length

          const updatedJobs = savedJobs.map(
            (job) =>
              String(job.id) === String(id)
                ? {
                    ...job,
                    applicants: numberOfApplicants,
                    shortlisted: numberShortlisted,
                  }
                : job
          )

          localStorage.setItem(
            JOBS_KEY,
            JSON.stringify(updatedJobs)
          )
        } catch (error) {
          console.error(
            'Could not update applicant count:',
            error
          )

          setWarningMessage(
            'Your application was saved, but the applicant count could not be updated.'
          )
        }
      }

    } catch (error) {
      console.error('Application error:', error)

      setErrorMessage(
        'Something went wrong while submitting your application. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  /* =================================
     JOB NOT FOUND
  ================================= */

  if (!currentJob && !alreadyApplied) {
    return (
      <div className="apply-page">
        <div className="application-form-container">

          <div className="apply-heading">
            <span className="section-label">
              Application
            </span>

            <h1>
              {initialData.error
                ? 'Application Unavailable'
                : 'Job Not Found'}
            </h1>

            <p>
              {initialData.error ||
                'This job listing is no longer available.'}
            </p>
          </div>

          <Link
            to="/jobs"
            className="dashboard-primary-btn"
          >
            Browse Jobs
          </Link>

        </div>
      </div>
    )
  }

  const displayJob = currentJob || {
    title: submittedApplication?.jobTitle,
    company: submittedApplication?.company,
    location: submittedApplication?.jobLocation,
    workMode: submittedApplication?.workMode,
  }

  const appliedDate =
    submittedApplication?.appliedAt
      ? new Date(submittedApplication.appliedAt)
      : null

  const formattedDate =
    appliedDate &&
    !Number.isNaN(appliedDate.getTime())
      ? appliedDate.toLocaleDateString('en-US', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : ''

  const applicationStatus =
    submittedApplication?.status === 'New'
      ? 'Applied'
      : submittedApplication?.status || 'Applied'

  /* =================================
     PAGE INTERFACE
  ================================= */

  return (
    <div className="apply-page">

      <div className="application-form-container">

        {/* BACK LINK */}

        <Link
          to={
            currentJob
              ? `/jobs/${id}?source=${jobSource}`
              : '/jobs'
          }
          className="back-to-jobs"
        >
          ← Back to {currentJob ? 'Job' : 'Jobs'}
        </Link>

        {/* PAGE HEADING */}

        <div className="apply-heading">

          <span className="section-label">
            Application
          </span>

          <h1>
            {alreadyApplied
              ? 'Your Application'
              : 'Apply for this Position'}
          </h1>

          <p>
            {alreadyApplied
              ? 'View your submitted application for '
              : 'Apply for '}

            <strong>{displayJob.title}</strong>

            {' at '}

            {displayJob.company}.
          </p>

        </div>

        {/* JOB SUMMARY */}

        <div className="apply-job-summary">

          <div>
            <span>Position</span>
            <strong>{displayJob.title}</strong>
          </div>

          <div>
            <span>Company</span>
            <strong>{displayJob.company}</strong>
          </div>

          <div>
            <span>Location</span>
            <strong>
              {displayJob.location || 'Not specified'}
            </strong>
          </div>

          <div>
            <span>Work Mode</span>
            <strong>
              {displayJob.workMode || 'Not specified'}
            </strong>
          </div>

        </div>

        {/* =================================
            ALREADY APPLIED / SUCCESS
        ================================= */}

        {alreadyApplied ? (

          <section
            role="status"
            style={{
              marginTop: '25px',
              padding: '32px 22px',
              border: '1px solid #bbf7d0',
              borderRadius: '14px',
              background: '#f0fdf4',
              textAlign: 'center',
            }}
          >

            <div
              style={{
                width: '64px',
                height: '64px',
                margin: '0 auto 18px',
                borderRadius: '50%',
                background: '#dcfce7',
                color: '#16a34a',
                display: 'grid',
                placeItems: 'center',
                fontSize: '32px',
                fontWeight: 700,
              }}
            >
              ✓
            </div>

            <h2
              style={{
                color: '#166534',
                marginBottom: '10px',
                fontSize: '23px',
              }}
            >
              {justSubmitted
                ? 'Application Submitted Successfully!'
                : 'You Have Already Applied'}
            </h2>

            <p
              style={{
                color: '#475569',
                lineHeight: 1.7,
                marginBottom: '20px',
              }}
            >
              {justSubmitted
                ? 'Your application has been saved successfully.'
                : 'You have already submitted an application for this position.'}

              {' You can track its progress from your candidate dashboard.'}
            </p>

            {/* APPLICATION STATUS */}

            <span
              style={{
                display: 'inline-block',
                padding: '8px 18px',
                borderRadius: '30px',
                background: '#dcfce7',
                color: '#166534',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              Status: {applicationStatus}
            </span>

            {/* APPLICATION INFORMATION */}

            <div
              style={{
                marginTop: '24px',
                padding: '18px',
                background: '#ffffff',
                border: '1px solid #dbe7df',
                borderRadius: '10px',
                textAlign: 'left',
              }}
            >

              <div className="profile-checklist">

                <div>
                  <span>Applicant</span>
                  <strong>
                    {submittedApplication.name}
                  </strong>
                </div>

                <div>
                  <span>Email Address</span>
                  <strong
                    style={{
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {submittedApplication.email}
                  </strong>
                </div>

                <div>
                  <span>CV Filename</span>
                  <strong>
                    {submittedApplication.cvName ||
                      'Not available'}
                  </strong>
                </div>

                {formattedDate && (
                  <div>
                    <span>Applied On</span>
                    <strong>{formattedDate}</strong>
                  </div>
                )}

              </div>

            </div>

            {warningMessage && (
              <p
                style={{
                  color: '#92400e',
                  marginTop: '16px',
                }}
              >
                {warningMessage}
              </p>
            )}

            {/* SUCCESS ACTIONS */}

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '12px',
                marginTop: '25px',
              }}
            >

              <Link
                to="/candidate-dashboard"
                className="dashboard-primary-btn"
              >
                View My Applications
              </Link>

              <Link
                to="/jobs"
                className="dashboard-secondary-btn"
              >
                Browse More Jobs
              </Link>

            </div>

          </section>

        ) : isClosed ? (

          /* =================================
             CLOSED JOB
          ================================= */

          <div className="no-applicants">

            <h3>Applications Closed</h3>

            <p>
              This position is no longer
              accepting new applications.
            </p>

            <Link
              to="/jobs"
              className="dashboard-primary-btn"
            >
              Browse Other Jobs
            </Link>

          </div>

        ) : (

          /* =================================
             APPLICATION FORM
          ================================= */

          <form
            className="application-form"
            onSubmit={handleSubmit}
          >

            {/* FULL NAME */}

            <div className="form-group">

              <label htmlFor="name">
                Full Name
              </label>

              <input
                id="name"
                name="name"
                type="text"
                placeholder="Enter your full name"
                value={formData.name}
                onChange={handleChange}
                required
              />

            </div>

            {/* EMAIL */}

            <div className="form-group">

              <label htmlFor="email">
                Email Address
              </label>

              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                readOnly
                style={{
                  background: '#f1f5f9',
                  color: '#475569',
                  cursor: 'default',
                }}
              />

              <small
                style={{
                  display: 'block',
                  marginTop: '6px',
                  color: '#64748b',
                }}
              >
                Your registered account email
                will be used for this application.
              </small>

            </div>

            {/* PHONE */}

            <div className="form-group">

              <label htmlFor="phone">
                Phone Number
              </label>

              <input
                id="phone"
                name="phone"
                type="tel"
                placeholder="Enter your phone number"
                value={formData.phone}
                onChange={handleChange}
              />

            </div>

            {/* CV */}

            <div className="form-group">

              <label htmlFor="cv">
                Upload CV
              </label>

              <input
                id="cv"
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleFileChange}
                required
              />

              {cvFile && (
                <small className="selected-cv-name">
                  Selected: {cvFile.name}
                </small>
              )}

              <small
                style={{
                  display: 'block',
                  marginTop: '6px',
                  color: '#64748b',
                }}
              >
                PDF, DOC or DOCX. Maximum 5 MB.
              </small>

              <small
                style={{
                  display: 'block',
                  marginTop: '6px',
                  color: '#64748b',
                }}
              >
                Prototype: only the CV filename
                is currently saved.
              </small>

            </div>

            {/* COVER LETTER */}

            <div className="form-group">

              <label htmlFor="message">
                Cover Letter
              </label>

              <textarea
                id="message"
                name="coverLetter"
                rows="6"
                placeholder="Tell us why you are a good fit for this position..."
                value={formData.coverLetter}
                onChange={handleChange}
              />

            </div>

            {/* ERROR MESSAGE */}

            {errorMessage && (

              <div
                role="alert"
                style={{
                  padding: '14px',
                  marginBottom: '16px',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  background: '#fef2f2',
                  color: '#b91c1c',
                  fontSize: '14px',
                }}
              >
                {errorMessage}
              </div>

            )}

            {/* SUBMIT BUTTON */}

            <button
              type="submit"
              className="submit-application-btn"
              disabled={isSubmitting}
              style={{
                opacity: isSubmitting ? 0.7 : 1,
                cursor: isSubmitting
                  ? 'wait'
                  : 'pointer',
              }}
            >
              {isSubmitting
                ? 'Submitting...'
                : 'Submit Application'}
            </button>

          </form>

        )}

      </div>

    </div>
  )
}

export default Apply
