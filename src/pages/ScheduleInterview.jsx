
import { useEffect, useState } from 'react'
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { apiRequest } from '../services/api'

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

const initialForm = {
  application_id: '',
  interview_date: '',
  interview_time: '',
  duration_minutes: 30,
  interview_mode: 'online',
  interview_round: 1,
  meeting_link: '',
  location: '',
  instructions: '',
}

function ScheduleInterview() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const editId = searchParams.get('edit')
  const applicationId = searchParams.get('application')
  const isEditMode = Boolean(editId)

  const [token] = useState(getToken)
  const [applications, setApplications] = useState([])
  const [interview, setInterview] = useState(null)
  const [formData, setFormData] = useState({ ...initialForm })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      setLoading(true)
      setLoadError('')
      setError('')

      try {
        if (!token) {
          throw new Error('Please sign in as a recruiter.')
        }

        if (editId) {
          const result = await apiRequest(
            `/interviews/${editId}`,
            { token }
          )

          if (!['scheduled', 'rescheduled'].includes(result.status)) {
            throw new Error('This interview cannot be rescheduled.')
          }

          if (cancelled) return

          setInterview(result)

          setFormData({
            application_id: String(result.application_id),
            interview_date: result.interview_date,
            interview_time: String(result.interview_time).slice(0, 5),
            duration_minutes: result.duration_minutes,
            interview_mode: result.interview_mode,
            interview_round: result.interview_round,
            meeting_link: result.meeting_link || '',
            location: result.location || '',
            instructions: result.instructions || '',
          })

        } else {
          const [data, interviews] = await Promise.all([
            apiRequest('/applications/recruiter', { token }),
            apiRequest('/interviews/recruiter', { token }),
          ])

          if (!Array.isArray(data) || !Array.isArray(interviews)) {
            throw new Error('Invalid server response.')
          }

          const activeIds = new Set(
            interviews
              .filter(item =>
                ['scheduled', 'rescheduled'].includes(item.status)
              )
              .map(item => String(item.application_id))
          )

          const eligible = data
            .filter(app =>
              ['shortlisted', 'interview_scheduled'].includes(app.status) &&
              !activeIds.has(String(app.application_id))
            )
            .map(app => {
              const completedRounds = interviews
                .filter(item =>
                  String(item.application_id) === String(app.application_id) &&
                  item.status === 'completed'
                )
                .map(item => Number(item.interview_round))

              return {
                ...app,
                nextRound: Math.max(0, ...completedRounds) + 1,
              }
            })
            .filter(app => app.nextRound <= 20)

          if (cancelled) return

          setApplications(eligible)

          const selected = eligible.find(
            app => String(app.application_id) === applicationId
          )

          setFormData({
            ...initialForm,
            application_id: selected
              ? String(selected.application_id)
              : '',
            interview_round: selected?.nextRound || 1,
          })

          if (applicationId && !selected) {
            setError(
              'This application is not eligible or already has an active interview.'
            )
          }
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

    loadData()

    return () => {
      cancelled = true
    }
  }, [token, editId, applicationId])

  const selectedApplication = applications.find(
    app => String(app.application_id) === formData.application_id
  )

  function handleChange(event) {
    const { name, value } = event.target

    setError('')

    setFormData(previous => {
      if (name === 'application_id') {
        const selected = applications.find(
          app => String(app.application_id) === value
        )

        return {
          ...previous,
          application_id: value,
          interview_round: selected?.nextRound || 1,
        }
      }

      return {
        ...previous,
        [name]: value,
      }
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (saving || !token) return

    setError('')

    if (!formData.application_id) {
      setError('Please select an eligible candidate.')
      return
    }

    const scheduledAt = new Date(
      `${formData.interview_date}T${formData.interview_time}:00+06:00`
    )

    if (
      Number.isNaN(scheduledAt.getTime()) ||
      scheduledAt.getTime() <= Date.now()
    ) {
      setError('Please select a future interview date and time.')
      return
    }

    if (formData.interview_mode === 'online') {
      try {
        const url = new URL(formData.meeting_link.trim())

        if (url.protocol !== 'https:') {
          throw new Error('Invalid link')
        }
      } catch {
        setError('Please provide a valid HTTPS meeting link.')
        return
      }
    }

    if (
      formData.interview_mode === 'onsite' &&
      !formData.location.trim()
    ) {
      setError('Please enter the interview location.')
      return
    }

    const payload = {
      interview_date: formData.interview_date,
      interview_time: `${formData.interview_time}:00`,
      duration_minutes: Number(formData.duration_minutes),
      interview_mode: formData.interview_mode,
      meeting_link: formData.interview_mode === 'online'
        ? formData.meeting_link.trim()
        : null,
      location: formData.interview_mode === 'onsite'
        ? formData.location.trim()
        : null,
      instructions: formData.instructions.trim() || null,
    }

    if (!isEditMode) {
      payload.application_id = Number(formData.application_id)
      payload.interview_round = Number(formData.interview_round)
    }

    setSaving(true)

    try {
      await apiRequest(
        isEditMode
          ? `/interviews/${editId}`
          : '/interviews',
        {
          method: isEditMode ? 'PUT' : 'POST',
          token,
          body: payload,
        }
      )

      navigate('/interviews', {
        replace: true,
        state: {
          message: isEditMode
            ? 'Interview rescheduled successfully!'
            : 'Interview scheduled successfully!',
        },
      })

    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const dateParts = Object.fromEntries(
    today.map(part => [part.type, part.value])
  )

  const minimumDate =
    `${dateParts.year}-${dateParts.month}-${dateParts.day}`

  return (
    <main className="schedule-interview-page">

      <div className="schedule-interview-header">
        <div>
          <span className="section-label">Recruitment</span>

          <h1>
            {isEditMode
              ? 'Reschedule Interview'
              : 'Schedule Interview'}
          </h1>

          <p>
            Schedule candidate interviews and manage
            interview information.
          </p>
        </div>

        <Link
          to="/interviews"
          className="dashboard-secondary-btn"
        >
          Back to Interviews
        </Link>
      </div>

      {loading ? (
        <section className="schedule-interview-card">
          <h2>Loading interview information...</h2>
        </section>
      ) : loadError ? (
        <section className="schedule-interview-card">
          <h2>Unable to load information</h2>
          <p role="alert">{loadError}</p>

          <Link
            to="/interviews"
            className="dashboard-secondary-btn"
          >
            Back to Interviews
          </Link>
        </section>
      ) : !isEditMode && applications.length === 0 ? (
        <section className="schedule-interview-card">
          <h2>No eligible candidates</h2>

          <p>
            Shortlist a candidate first, or manage an
            existing active interview.
          </p>

          <Link
            to="/review-applicants"
            className="dashboard-primary-btn"
          >
            Review Applicants
          </Link>
        </section>
      ) : (

        <form
          className="schedule-interview-form"
          onSubmit={handleSubmit}
        >

          <section className="schedule-interview-card">

            <div className="schedule-section-heading">
              <h2>Candidate Information</h2>
              <p>Select an eligible application.</p>
            </div>

            <div className="schedule-form-grid">

              <div className="schedule-field">

                <label htmlFor="application_id">
                  Candidate
                </label>

                {isEditMode ? (
                  <input
                    id="application_id"
                    value={interview?.candidate_name || ''}
                    readOnly
                  />
                ) : (
                  <select
                    id="application_id"
                    name="application_id"
                    value={formData.application_id}
                    onChange={handleChange}
                    disabled={saving}
                    required
                  >
                    <option value="">Select candidate</option>

                    {applications.map(app => (
                      <option
                        key={app.application_id}
                        value={app.application_id}
                      >
                        {app.candidate_name} — {app.job_title}
                      </option>
                    ))}
                  </select>
                )}

              </div>

              <div className="schedule-field">
                <label>Job Position</label>

                <input
                  value={
                    isEditMode
                      ? interview?.job_title || ''
                      : selectedApplication?.job_title || ''
                  }
                  placeholder="Select a candidate first"
                  readOnly
                />
              </div>

              <div className="schedule-field">
                <label>Candidate Email</label>

                <input
                  value={
                    isEditMode
                      ? interview?.candidate_email || ''
                      : selectedApplication?.candidate_email || ''
                  }
                  readOnly
                />
              </div>

              <div className="schedule-field">
                <label htmlFor="interview_round">
                  Interview Round
                </label>

                <input
                  id="interview_round"
                  type="number"
                  name="interview_round"
                  min={1}
                  max={20}
                  value={formData.interview_round}
                  onChange={handleChange}
                  readOnly={isEditMode}
                  disabled={saving}
                  required
                />
              </div>

            </div>

          </section>

          <section className="schedule-interview-card">

            <div className="schedule-section-heading">
              <h2>Interview Schedule</h2>
              <p>All interview times use Bangladesh time (UTC+6).</p>
            </div>

            <div className="schedule-form-grid">

              <div className="schedule-field">
                <label htmlFor="interview_date">
                  Interview Date
                </label>

                <input
                  id="interview_date"
                  type="date"
                  name="interview_date"
                  min={minimumDate}
                  value={formData.interview_date}
                  onChange={handleChange}
                  disabled={saving}
                  required
                />
              </div>

              <div className="schedule-field">
                <label htmlFor="interview_time">
                  Interview Time
                </label>

                <input
                  id="interview_time"
                  type="time"
                  name="interview_time"
                  value={formData.interview_time}
                  onChange={handleChange}
                  disabled={saving}
                  required
                />
              </div>

              <div className="schedule-field">
                <label htmlFor="duration_minutes">
                  Duration (Minutes)
                </label>

                <input
                  id="duration_minutes"
                  type="number"
                  name="duration_minutes"
                  min={5}
                  max={480}
                  value={formData.duration_minutes}
                  onChange={handleChange}
                  disabled={saving}
                  required
                />
              </div>

              <div className="schedule-field">
                <label htmlFor="interview_mode">
                  Interview Type
                </label>

                <select
                  id="interview_mode"
                  name="interview_mode"
                  value={formData.interview_mode}
                  onChange={handleChange}
                  disabled={saving}
                >
                  <option value="online">Video Interview</option>
                  <option value="onsite">In-Person Interview</option>
                  <option value="phone">Phone Interview</option>
                </select>
              </div>

            </div>

          </section>

          <section className="schedule-interview-card">

            <div className="schedule-section-heading">
              <h2>Interview Details</h2>
              <p>Add meeting information and candidate instructions.</p>
            </div>

            <div className="schedule-form-grid">

              {formData.interview_mode === 'online' && (
                <div className="schedule-field full-width">

                  <label htmlFor="meeting_link">
                    Meeting Link
                  </label>

                  <input
                    id="meeting_link"
                    type="url"
                    name="meeting_link"
                    placeholder="https://meet.google.com/..."
                    value={formData.meeting_link}
                    onChange={handleChange}
                    maxLength={500}
                    disabled={saving}
                    required
                  />

                </div>
              )}

              {formData.interview_mode === 'onsite' && (
                <div className="schedule-field full-width">

                  <label htmlFor="location">
                    Interview Location
                  </label>

                  <input
                    id="location"
                    name="location"
                    placeholder="Enter office address"
                    value={formData.location}
                    onChange={handleChange}
                    maxLength={255}
                    disabled={saving}
                    required
                  />

                </div>
              )}

              {formData.interview_mode === 'phone' && (
                <p className="dashboard-muted">
                  Add phone contact instructions below.
                </p>
              )}

              <div className="schedule-field full-width">

                <label htmlFor="instructions">
                  Interview Instructions
                </label>

                <textarea
                  id="instructions"
                  name="instructions"
                  rows={6}
                  maxLength={5000}
                  placeholder="Add preparation instructions, interviewer name or meeting details..."
                  value={formData.instructions}
                  onChange={handleChange}
                  disabled={saving}
                />

                <small>
                  These instructions are visible to the candidate.
                </small>

              </div>

            </div>

          </section>

          {error && (
            <p role="alert" style={{ color: '#dc2626' }}>
              {error}
            </p>
          )}

          <div className="schedule-interview-actions">

            <Link
              to="/interviews"
              className="schedule-cancel-btn"
            >
              Cancel
            </Link>

            <button
              type="submit"
              className="schedule-submit-btn"
              disabled={saving}
            >
              {saving
                ? 'Saving...'
                : isEditMode
                  ? 'Update Interview'
                  : 'Schedule Interview'}
            </button>

          </div>

        </form>
      )}

    </main>
  )
}

export default ScheduleInterview
