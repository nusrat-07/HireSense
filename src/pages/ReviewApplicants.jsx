
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiRequest } from '../services/api'

const STATUS = {
  applied: 'New',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interview_scheduled: 'Interview',
  selected: 'Selected',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

const TRANSITIONS = {
  applied: ['under_review', 'shortlisted', 'rejected'],
  under_review: ['shortlisted', 'rejected'],
  shortlisted: ['under_review', 'selected', 'rejected'],
  interview_scheduled: ['selected', 'rejected'],
  selected: [],
  rejected: [],
  withdrawn: [],
}

function getToken() {
  try {
    const storage = sessionStorage.getItem('hireai_current_user')
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem('hireai_current_user') || 'null'
    )

    if (!user || (user.role || user.accountType) !== 'recruiter') {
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

function ReviewApplicants() {
  const [searchParams] = useSearchParams()
  const selectedJobId = searchParams.get('job')

  const [token] = useState(getToken)
  const [applicants, setApplicants] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(null)
  const [expanded, setExpanded] = useState(null)
  const [analysis, setAnalysis] = useState({})
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadApplicants() {
      setLoading(true)
      setLoadError('')
      setError('')
      setApplicants([])
      setAnalysis({})
      setExpanded(null)

      try {
        if (!token) {
          throw new Error('Please sign in as a recruiter.')
        }

        const endpoint = selectedJobId
          ? `/applications/recruiter?job_id=${encodeURIComponent(selectedJobId)}`
          : '/applications/recruiter'

        const data = await apiRequest(endpoint, { token })

        if (!Array.isArray(data)) {
          throw new Error('Invalid application response.')
        }

        if (!cancelled) {
          setApplicants(data)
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

    loadApplicants()

    return () => {
      cancelled = true
    }
  }, [token, selectedJobId, reload])

  async function updateStatus(applicant, status) {
    if (busy !== null) return

    if (!TRANSITIONS[applicant.status]?.includes(status)) {
      return
    }

    if (!window.confirm(
      `Change ${applicant.candidate_name}'s status to ${STATUS[status]}?`
    )) return

    setBusy(applicant.application_id)
    setError('')
    setMessage('')

    try {
      const updated = await apiRequest(
        `/applications/${applicant.application_id}/status`,
        {
          method: 'PATCH',
          token,
          body: { status },
        }
      )

      setApplicants(previous =>
        previous.map(item =>
          item.application_id === updated.application_id
            ? { ...item, ...updated }
            : item
        )
      )

      setMessage('Application status updated successfully.')

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  async function runMatching(applicant) {
    if (busy !== null) return

    const id = applicant.application_id

    setBusy(id)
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

      setAnalysis(previous => ({
        ...previous,
        [id]: result,
      }))

      setApplicants(previous =>
        previous.map(item =>
          item.application_id === id
            ? {
                ...item,
                match_score: result.match_score,
                skill_score: result.skill_score,
                matched_skills: result.matched_skills,
                missing_skills: result.missing_skills,
              }
            : item
        )
      )

      setExpanded(id)
      setMessage('AI matching completed successfully.')

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  async function viewAnalysis(applicant) {
    if (busy !== null) return

    const id = applicant.application_id

    if (expanded === id) {
      setExpanded(null)
      return
    }

    setExpanded(id)

    if (applicant.match_score == null || analysis[id]) {
      return
    }

    setBusy(id)
    setError('')

    try {
      const result = await apiRequest(
        `/ai/match/${id}`,
        { token }
      )

      setAnalysis(previous => ({
        ...previous,
        [id]: result,
      }))

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  async function downloadCV(applicant) {
    if (busy !== null) return

    setBusy(applicant.application_id)
    setError('')

    let objectURL

    try {
      const baseURL =
        import.meta.env.VITE_API_BASE_URL ||
        'http://127.0.0.1:8001/api'

      const response = await fetch(
        `${baseURL}/cv/${applicant.cv_id}/download`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error(
          'Unable to download this CV. Check access permissions.'
        )
      }

      objectURL = URL.createObjectURL(
        await response.blob()
      )

      const link = document.createElement('a')
      link.href = objectURL
      link.download = applicant.cv_name || 'resume'

      document.body.appendChild(link)
      link.click()
      link.remove()

    } catch (err) {
      setError(err.message)
    } finally {
      if (objectURL) {
        setTimeout(() => URL.revokeObjectURL(objectURL), 1000)
      }

      setBusy(null)
    }
  }

  const filtered = applicants.filter(applicant => {
    const text = [
      applicant.candidate_name,
      applicant.candidate_email,
      applicant.job_title,
      applicant.company_name,
      ...(applicant.matched_skills || []),
    ].join(' ').toLowerCase()

    return text.includes(searchTerm.trim().toLowerCase()) &&
      (
        statusFilter === 'all' ||
        applicant.status === statusFilter
      )
  })

  const stats = [
    ['Total Applicants', applicants.length],
    ['New', applicants.filter(a => a.status === 'applied').length],
    ['Shortlisted', applicants.filter(a => a.status === 'shortlisted').length],
    ['Interviews', applicants.filter(a => a.status === 'interview_scheduled').length],
  ]

  return (
    <main className="review-applicants-page">

      <div className="review-applicants-header">
        <div>
          <span className="section-label">Recruitment</span>
          <h1>Review Applicants</h1>
          <p>
            {selectedJobId
              ? `Applications for ${applicants[0]?.job_title || `Job #${selectedJobId}`}`
              : 'Review candidates and manage your recruitment process.'}
          </p>
        </div>

        <div className="manage-jobs-header-actions">
          {selectedJobId && (
            <Link
              to="/review-applicants"
              className="dashboard-secondary-btn"
            >
              View All Applicants
            </Link>
          )}

          <Link
            to="/recruiter-dashboard"
            className="dashboard-secondary-btn"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>

      <section className="applicant-summary">
        {stats.map(([label, count]) => (
          <div className="applicant-summary-card" key={label}>
            <span>{label}</span>
            <strong>{loading || loadError ? '—' : count}</strong>
          </div>
        ))}
      </section>

      <section className="applicant-toolbar">

        <div className="applicant-search">
          <input
            type="text"
            placeholder="Search name, position, company or skill..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        <select
          className="applicant-filter"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="all">All Applicants</option>

          {Object.entries(STATUS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <button
          className="dashboard-secondary-btn"
          disabled={loading || busy !== null}
          onClick={() => setReload(value => value + 1)}
        >
          Refresh
        </button>

      </section>

      {error && (
        <p role="alert" style={{ color: '#dc2626' }}>
          {error}
        </p>
      )}

      {message && (
        <p role="status" style={{ color: '#166534' }}>
          {message}
        </p>
      )}

      <section className="applicant-list">

        {loading ? (
          <div className="no-applicants">
            <h3>Loading applications...</h3>
          </div>
        ) : loadError ? (
          <div className="no-applicants">
            <h3>Unable to load applications</h3>
            <p role="alert">{loadError}</p>
            <Link to="/login">Sign in again</Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="no-applicants">
            <h3>No applicants found</h3>
            <p>Applications matching your filters will appear here.</p>
          </div>
        ) : filtered.map(applicant => {

          const id = applicant.application_id
          const allowed = TRANSITIONS[applicant.status] || []
          const result = analysis[id] || applicant
          const statusLabel = STATUS[applicant.status] || applicant.status

          return (
            <article className="applicant-card" key={id}>

              <div className="applicant-main-info">

                <div className="applicant-avatar">
                  {(applicant.candidate_name || '?')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map(word => word.charAt(0))
                    .join('')
                    .toUpperCase()}
                </div>

                <div className="applicant-details">

                  <div className="applicant-name-row">

                    <div>
                      <h2>{applicant.candidate_name}</h2>
                      <p>{applicant.job_title}</p>
                      <small>{applicant.company_name}</small>
                    </div>

                    <div className="applicant-match-score">
                      <strong>
                        {applicant.match_score == null
                          ? '—'
                          : `${Number(applicant.match_score).toFixed(1)}%`}
                      </strong>
                      <span>AI Match</span>
                    </div>

                  </div>

                  <div className="applicant-meta">
                    <span>Email: {applicant.candidate_email}</span>
                    <span>Phone: {applicant.candidate_phone || 'Not provided'}</span>
                    <span>
                      Applied: {applicant.applied_at
                        ? new Date(applicant.applied_at).toLocaleDateString()
                        : 'Unknown'}
                    </span>
                  </div>

                  <div className="applicant-skills">
                    {(applicant.matched_skills || []).map(skill => (
                      <span key={skill}>{skill}</span>
                    ))}
                  </div>

                  <div className="applicant-cv-info">
                    <strong>CV:</strong> {applicant.cv_name || 'Not available'}
                  </div>

                </div>

              </div>

              <div className="applicant-card-footer">

                <span className={`applicant-status applicant-status-${statusLabel.toLowerCase().replaceAll(' ', '-')}`}>
                  {statusLabel}
                </span>

                <div
                  className="applicant-actions"
                  style={{ flexWrap: 'wrap' }}
                >

                  <button
                    className="applicant-view-btn"
                    disabled={busy !== null}
                    onClick={() => viewAnalysis(applicant)}
                  >
                    {expanded === id ? 'Hide Details' : 'View Details'}
                  </button>

                  <button
                    className="applicant-view-btn"
                    disabled={busy !== null}
                    onClick={() => downloadCV(applicant)}
                  >
                    Download CV
                  </button>

                  <button
                    className="applicant-interview-btn"
                    disabled={busy !== null}
                    onClick={() => runMatching(applicant)}
                  >
                    {busy === id
                      ? 'Processing...'
                      : applicant.match_score == null
                        ? 'Run AI Match'
                        : 'Recalculate AI Match'}
                  </button>

                  {allowed.includes('under_review') && (
                    <button
                      className="applicant-view-btn"
                      disabled={busy !== null}
                      onClick={() => updateStatus(applicant, 'under_review')}
                    >
                      Under Review
                    </button>
                  )}

                  {allowed.includes('shortlisted') && (
                    <button
                      className="applicant-shortlist-btn"
                      disabled={busy !== null}
                      onClick={() => updateStatus(applicant, 'shortlisted')}
                    >
                      Shortlist
                    </button>
                  )}

                  {['shortlisted', 'interview_scheduled'].includes(applicant.status) && (
                    <Link
                      className="applicant-interview-btn"
                      to={`/schedule-interview?application=${id}&candidate=${encodeURIComponent(applicant.candidate_name || '')}&position=${encodeURIComponent(applicant.job_title || '')}`}
                    >
                      Schedule Interview
                    </Link>
                  )}

                  {allowed.includes('selected') && (
                    <button
                      className="applicant-shortlist-btn"
                      disabled={busy !== null}
                      onClick={() => updateStatus(applicant, 'selected')}
                    >
                      Select
                    </button>
                  )}

                  {allowed.includes('rejected') && (
                    <button
                      className="applicant-reject-btn"
                      disabled={busy !== null}
                      onClick={() => updateStatus(applicant, 'rejected')}
                    >
                      Reject
                    </button>
                  )}

                </div>

              </div>

              {expanded === id && (
                <div style={{
                  marginTop: '20px',
                  padding: '20px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  background: '#f8fafc',
                }}>

                  <h3>Candidate Application</h3>

                  <p>Application ID: #{id}</p>

                  <h4>Cover Letter</h4>

                  <p style={{ whiteSpace: 'pre-wrap' }}>
                    {applicant.cover_letter || 'No cover letter provided.'}
                  </p>

                  <h3 style={{ marginTop: '20px' }}>
                    AI Matching & Skill Gap Analysis
                  </h3>

                  {result.match_score == null ? (
                    <p>Run AI Match to analyze this application.</p>
                  ) : (
                    <>

                      <p>
                        <strong>Overall Match:</strong>{' '}
                        {Number(result.match_score).toFixed(2)}%
                      </p>

                      <p>
                        <strong>Skill Match:</strong>{' '}
                        {result.skill_score == null
                          ? 'Not applicable'
                          : `${Number(result.skill_score).toFixed(2)}%`}
                      </p>

                      <div style={{
                        height: '10px',
                        background: '#e2e8f0',
                        borderRadius: '10px',
                        overflow: 'hidden',
                      }}>
                        <div style={{
                          width: `${Math.min(100, Math.max(0, Number(result.match_score)))}%`,
                          height: '100%',
                          background: '#2563eb',
                        }} />
                      </div>

                      <h4 style={{ color: '#166534', marginTop: '20px' }}>
                        Matched Skills
                      </h4>

                      <div className="applicant-skills">
                        {(result.matched_skills || []).length
                          ? result.matched_skills.map(skill => (
                              <span key={skill} style={{
                                background: '#dcfce7',
                                color: '#166534',
                              }}>
                                {skill}
                              </span>
                            ))
                          : <p>No matched skills detected.</p>}
                      </div>

                      <h4 style={{ color: '#b91c1c', marginTop: '20px' }}>
                        Missing / Undetected Skills
                      </h4>

                      <div className="applicant-skills">
                        {(result.missing_skills || []).length
                          ? result.missing_skills.map(skill => (
                              <span key={skill} style={{
                                background: '#fee2e2',
                                color: '#b91c1c',
                              }}>
                                {skill}
                              </span>
                            ))
                          : <p>No required skill gaps detected.</p>}
                      </div>

                      {result.explanation && (
                        <>
                          <h4>Matching Explanation</h4>
                          <p>{result.explanation}</p>
                        </>
                      )}

                      {result.model_version && (
                        <p>Model: {result.model_version}</p>
                      )}

                      <small className="dashboard-muted">
                        This score is a screening aid, not a hiring
                        decision or proof of candidate proficiency.
                        Missing skills may simply be absent from the CV.
                      </small>

                    </>
                  )}

                </div>
              )}

            </article>
          )
        })}

      </section>

    </main>
  )
}

export default ReviewApplicants
