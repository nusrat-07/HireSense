
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import {
  candidateApi,
  getCandidateSession,
  formatStatus,
  formatDate,
} from '../services/candidateApi'

function Apply() {
  const { id } = useParams()
  const { user } = getCandidateSession()

  const [job, setJob] = useState(null)
  const [profile, setProfile] = useState(null)
  const [cvs, setCvs] = useState([])
  const [cvId, setCvId] = useState('')
  const [cvFile, setCvFile] = useState(null)
  const [coverLetter, setCoverLetter] = useState('')
  const [application, setApplication] = useState(null)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal

    async function loadData() {
      setLoading(true)
      setError('')
      setApplication(null)
      setJob(null)
      setCvId('')
      setCvFile(null)
      setCoverLetter('')
      setNotice('')

      try {
        const applications = await candidateApi(
          '/api/applications/my-applications',
          { signal }
        )

        const existing = applications.find(
          item => String(item.job_id) === String(id)
        )

        if (signal.aborted) return

        if (existing) {
          setApplication(existing)
          return
        }

        const [jobData, profileData, cvData] =
          await Promise.all([
            candidateApi(`/api/jobs/${id}`, { signal }),

            candidateApi(
              '/api/candidate/profile',
              { signal }
            ),

            candidateApi('/api/cv/my-cvs', { signal }),
          ])

        if (signal.aborted) return

        setJob(jobData)
        setProfile(profileData)
        setCvs(cvData)

        const completed = cvData.find(
          cv => cv.parsing_status === 'completed'
        )

        if (completed) {
          setCvId(String(completed.cv_id))
        }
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

    loadData()

    return () => controller.abort()
  }, [id])

  async function uploadCV() {
    if (!cvFile) {
      setError('Please select a CV file.')
      return
    }

    if (!/\.(pdf|docx)$/i.test(cvFile.name)) {
      setError('Please select a PDF or DOCX file.')
      return
    }

    setUploading(true)
    setError('')
    setNotice('')

    try {
      const formData = new FormData()
      formData.append('file', cvFile)

      const result = await candidateApi(
        '/api/cv/upload',
        {
          method: 'POST',
          body: formData,
        }
      )

      setCvs(previous => [
        result,
        ...previous.filter(
          item => item.cv_id !== result.cv_id
        ),
      ])

      if (result.parsing_status === 'completed') {
        setCvId(String(result.cv_id))
        setNotice('CV uploaded and parsed successfully.')
      } else {
        setNotice(
          `CV uploaded. Parsing status: ${result.parsing_status}`
        )
      }

      setCvFile(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (submitting || uploading || application) return

    if (!cvId) {
      setError('Please select a successfully parsed CV.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const result = await candidateApi(
        '/api/applications',
        {
          method: 'POST',
          body: {
            job_id: Number(id),
            cv_id: Number(cvId),
            cover_letter: coverLetter.trim() || null,
          },
        }
      )

      setApplication(result)
      setNotice('')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const completedCVs = cvs.filter(
    cv => cv.parsing_status === 'completed'
  )

  return (
    <main className="apply-page">
      <div className="application-form-container">

        <Link
          to="/jobs"
          className="back-to-jobs"
        >
          ← Back to Jobs
        </Link>

        <div className="apply-heading">
          <span className="section-label">
            Job Application
          </span>

          <h1>
            {application
              ? 'Application Submitted'
              : 'Apply for this Job'}
          </h1>

          <p>
            {application
              ? 'Your application is recorded in HireSense.'
              : 'Submit your CV and professional information.'}
          </p>
        </div>

        {loading && <p>Loading application...</p>}

        {error && (
          <p role="alert" style={{ color: '#dc2626' }}>
            {error}
          </p>
        )}

        {notice && (
          <p role="status" style={{ color: '#16a34a' }}>
            {notice}
          </p>
        )}

        {!loading && application && (
          <div className="dashboard-panel">

            <h2>{application.job_title}</h2>
            <p>{application.company_name}</p>

            <div className="profile-checklist">

              <div>
                <span>Application ID</span>
                <strong>
                  #{application.application_id}
                </strong>
              </div>

              <div>
                <span>Candidate</span>
                <strong>
                  {application.candidate_name}
                </strong>
              </div>

              <div>
                <span>CV</span>
                <strong>{application.cv_name}</strong>
              </div>

              <div>
                <span>Applied On</span>
                <strong>
                  {formatDate(application.applied_at)}
                </strong>
              </div>

              <div>
                <span>Status</span>
                <strong>
                  {formatStatus(application.status)}
                </strong>
              </div>

              <div>
                <span>AI Match Score</span>
                <strong>
                  {application.match_score == null
                    ? 'Not evaluated yet'
                    : `${application.match_score}%`}
                </strong>
              </div>

            </div>

            <Link
              to="/candidate-dashboard"
              className="dashboard-primary-btn"
            >
              View My Applications
            </Link>

          </div>
        )}

        {!loading && !application && job && (
          <>

            <div className="dashboard-panel">
              <h2>{job.job_title}</h2>
              <p>{job.company_name}</p>
              <p>{job.location}</p>
              <p>{formatStatus(job.work_mode)}</p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="application-form"
              style={{
                display: 'grid',
                gap: '20px',
                marginTop: '24px',
              }}
            >

              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  value={profile?.name || user?.name || ''}
                  readOnly
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={profile?.email || user?.email || ''}
                  readOnly
                />
              </div>

              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  value={profile?.phone || ''}
                  readOnly
                />
              </div>

              <Link to="/my-profile">
                Update Personal Information
              </Link>

              <div className="form-group">

                <label htmlFor="selected-cv">
                  Select Your CV
                </label>

                <select
                  id="selected-cv"
                  value={cvId}
                  onChange={event =>
                    setCvId(event.target.value)
                  }
                  required
                >
                  <option value="">
                    Select a parsed CV
                  </option>

                  {completedCVs.map(cv => (
                    <option
                      key={cv.cv_id}
                      value={cv.cv_id}
                    >
                      {cv.file_name}
                    </option>
                  ))}
                </select>

              </div>

              <div className="dashboard-panel">

                <h3>Upload a New CV</h3>

                <p className="dashboard-muted">
                  Supported formats: PDF and DOCX
                </p>

                <input
                  type="file"
                  accept=".pdf,.docx"
                  onChange={event =>
                    setCvFile(
                      event.target.files?.[0] || null
                    )
                  }
                  disabled={uploading || submitting}
                />

                <button
                  type="button"
                  className="dashboard-secondary-btn"
                  onClick={uploadCV}
                  disabled={
                    uploading ||
                    submitting ||
                    !cvFile
                  }
                  style={{ marginTop: '15px' }}
                >
                  {uploading
                    ? 'Uploading and Parsing...'
                    : 'Upload CV'}
                </button>

              </div>

              <div className="form-group">

                <label htmlFor="cover-letter">
                  Cover Letter (Optional)
                </label>

                <textarea
                  id="cover-letter"
                  rows={6}
                  maxLength={5000}
                  value={coverLetter}
                  onChange={event =>
                    setCoverLetter(event.target.value)
                  }
                  placeholder="Explain why you are suitable for this position..."
                />

              </div>

              <button
                type="submit"
                className="dashboard-primary-btn"
                disabled={
                  submitting ||
                  uploading ||
                  !cvId
                }
              >
                {submitting
                  ? 'Submitting Application...'
                  : 'Submit Application'}
              </button>

            </form>

          </>
        )}

        {!loading && !application && !job && (
          <Link
            to="/jobs"
            className="dashboard-primary-btn"
          >
            Browse Jobs
          </Link>
        )}

      </div>
    </main>
  )
}

export default Apply
