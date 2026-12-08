
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../services/api'

const SESSION_KEY = 'hireai_current_user'
const TOKEN_KEY = 'hireai_access_token'

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  location: '',
  jobTitle: '',
  bio: '',
  skills: '',
  experience: '',
  education: '',
}

function getSession() {
  try {
    const storage = sessionStorage.getItem(SESSION_KEY)
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem(SESSION_KEY) || 'null'
    )

    if (
      !user ||
      (user.accountType || user.role) !== 'candidate'
    ) {
      return null
    }

    const token =
      user.access_token ||
      user.accessToken ||
      user.token ||
      storage.getItem(TOKEN_KEY)

    if (!token) return null

    return { user, token, storage }

  } catch {
    return null
  }
}

function mapProfile(profile) {
  return {
    name: profile.name || '',
    email: profile.email || '',
    phone: profile.phone || '',
    location: profile.location || '',
    jobTitle: profile.job_title || '',
    bio: profile.bio || '',
    skills: Array.isArray(profile.skills)
      ? profile.skills.join(', ')
      : '',
    experience: profile.experience || '',
    education: profile.education || '',
  }
}

function formatDate(value) {
  if (!value) return 'Not available'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not available'
  }

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatFileSize(bytes) {
  const size = Number(bytes || 0)

  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(2)} MB`
  }

  return `${(size / 1024).toFixed(1)} KB`
}

function getParsedSkills(cv) {
  try {
    const data =
      typeof cv.parsed_data === 'string'
        ? JSON.parse(cv.parsed_data)
        : cv.parsed_data

    return Array.isArray(data?.skills)
      ? data.skills
      : []

  } catch {
    return []
  }
}

function MyProfile() {
  const [session] = useState(getSession)

  const [formData, setFormData] =
    useState({ ...emptyForm })

  const [savedForm, setSavedForm] =
    useState({ ...emptyForm })

  const [hasSavedProfile, setHasSavedProfile] =
    useState(false)

  const [isEditing, setIsEditing] =
    useState(false)

  const [isLoading, setIsLoading] =
    useState(true)

  const [isSaving, setIsSaving] =
    useState(false)

  const [loadError, setLoadError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const [messageType, setMessageType] =
    useState('success')

  // CV MANAGEMENT STATE

  const [cvs, setCvs] = useState([])

  const [cvFile, setCvFile] = useState(null)

  const [fileInputKey, setFileInputKey] =
    useState(0)

  const [isUploading, setIsUploading] =
    useState(false)

  const [cvLoading, setCvLoading] =
    useState(true)

  const [cvMessage, setCvMessage] =
    useState('')

  const [cvError, setCvError] =
    useState('')

  const [expandedCV, setExpandedCV] =
    useState(null)

  const [downloading, setDownloading] =
    useState(null)

  // LOAD PROFILE

  useEffect(() => {
    let cancelled = false

    async function loadProfile() {
      if (!session) {
        setLoadError(
          'Please sign in again to access your profile.'
        )
        setIsLoading(false)
        return
      }

      try {
        const profile = await apiRequest(
          '/candidate/profile',
          {
            method: 'GET',
            token: session.token,
          }
        )

        if (cancelled) return

        const loadedForm = mapProfile(profile)

        const profileCompleted = [
          loadedForm.phone,
          loadedForm.location,
          loadedForm.jobTitle,
          loadedForm.bio,
          loadedForm.skills,
          loadedForm.experience,
          loadedForm.education,
        ].some(value => value.trim())

        setFormData(loadedForm)
        setSavedForm({ ...loadedForm })
        setHasSavedProfile(profileCompleted)
        setIsEditing(!profileCompleted)
        setLoadError('')

      } catch (error) {
        if (cancelled) return

        setLoadError(
          error.status === 401
            ? 'Your session has expired. Please sign in again.'
            : error.message ||
              'Unable to load your profile.'
        )

      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      cancelled = true
    }
  }, [session])

  // LOAD UPLOADED CVS

  useEffect(() => {
    let cancelled = false

    async function loadCVs() {
      if (!session) {
        setCvLoading(false)
        return
      }

      try {
        const result = await apiRequest(
          '/cv/my-cvs',
          {
            method: 'GET',
            token: session.token,
          }
        )

        if (cancelled) return

        setCvs(
          Array.isArray(result) ? result : []
        )

        setCvError('')

      } catch (error) {
        if (!cancelled) {
          setCvError(
            error.message || 'Unable to load CVs.'
          )
        }

      } finally {
        if (!cancelled) {
          setCvLoading(false)
        }
      }
    }

    loadCVs()

    return () => {
      cancelled = true
    }
  }, [session])

  // PROFILE EDITING

  function handleEdit() {
    setIsEditing(true)
    setMessage('')
  }

  function handleCancel() {
    if (isSaving) return

    setFormData({ ...savedForm })
    setIsEditing(false)
    setMessage('')
  }

  function handleChange(event) {
    if (!isEditing || isSaving) return

    const { name, value } = event.target

    setFormData(previous => ({
      ...previous,
      [name]: value,
    }))

    setMessage('')
  }

  // SAVE PROFILE

  async function handleSubmit(event) {
    event.preventDefault()

    if (!session || !isEditing || isSaving) {
      return
    }

    const name = formData.name.trim()

    if (name.length < 2) {
      setMessageType('error')
      setMessage('Please enter your full name.')
      return
    }

    const skills = [
      ...new Set(
        formData.skills
          .split(',')
          .map(skill => skill.trim())
          .filter(Boolean)
      ),
    ]

    if (skills.length > 100) {
      setMessageType('error')
      setMessage('You can add up to 100 skills.')
      return
    }

    if (skills.some(skill => skill.length > 100)) {
      setMessageType('error')
      setMessage(
        'Each skill must be 100 characters or fewer.'
      )
      return
    }

    setIsSaving(true)
    setMessage('')

    try {
      const profile = await apiRequest(
        '/candidate/profile',
        {
          method: 'PUT',
          token: session.token,
          body: {
            name,
            phone: formData.phone.trim() || null,
            location: formData.location.trim() || null,
            job_title: formData.jobTitle.trim() || null,
            bio: formData.bio.trim() || null,
            experience: formData.experience.trim() || null,
            education: formData.education.trim() || null,
            skills,
          },
        }
      )

      const updatedForm = mapProfile(profile)

      const wasUpdating = hasSavedProfile

      setFormData(updatedForm)
      setSavedForm({ ...updatedForm })
      setHasSavedProfile(true)
      setIsEditing(false)

      setMessageType('success')

      setMessage(
        wasUpdating
          ? 'Profile updated successfully!'
          : 'Profile saved successfully!'
      )

      // UPDATE NAVBAR NAME

      try {
        const activeUser = JSON.parse(
          session.storage.getItem(SESSION_KEY) ||
          'null'
        )

        if (
          activeUser &&
          String(activeUser.id) ===
            String(profile.user_id)
        ) {
          const updatedUser = {
            ...activeUser,
            name: profile.name,
            firstName: profile.name
              .trim()
              .split(/\s+/)[0],
          }

          session.storage.setItem(
            SESSION_KEY,
            JSON.stringify(updatedUser)
          )

          window.dispatchEvent(
            new Event('hireai-auth-change')
          )
        }

      } catch {
        setMessage(
          'Profile saved. Sign in again to refresh your account name.'
        )
      }

    } catch (error) {
      setMessageType('error')

      setMessage(
        error.status === 401
          ? 'Your session has expired. Please sign in again.'
          : error.message ||
            'Could not save your profile.'
      )

    } finally {
      setIsSaving(false)
    }
  }

  // SELECT CV FILE

  function handleCVSelect(event) {
    setCvError('')
    setCvMessage('')

    const file = event.target.files?.[0]

    if (!file) {
      setCvFile(null)
      return
    }

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setCvError(
        'Only PDF and DOCX files are supported.'
      )

      setCvFile(null)
      setFileInputKey(previous => previous + 1)
      return
    }

    if (file.size === 0) {
      setCvError('The selected file is empty.')
      setCvFile(null)
      setFileInputKey(previous => previous + 1)
      return
    }

    setCvFile(file)
  }

  // UPLOAD AND PARSE CV

  async function handleCVUpload() {
    if (!session || isUploading) return

    if (!cvFile) {
      setCvError('Please select a CV file first.')
      return
    }

    setIsUploading(true)
    setCvError('')
    setCvMessage('')

    try {
      const formData = new FormData()

      formData.append('file', cvFile)

      const result = await apiRequest(
        '/cv/upload',
        {
          method: 'POST',
          token: session.token,
          body: formData,
        }
      )

      setCvs(previous => [
        result,
        ...previous.filter(
          cv => cv.cv_id !== result.cv_id
        ),
      ])

      if (result.parsing_status === 'completed') {
        setCvMessage(
          'CV uploaded and parsed successfully!'
        )

        setExpandedCV(result.cv_id)

      } else {
        setCvMessage(
          `CV uploaded. Parsing status: ${result.parsing_status}`
        )
      }

      setCvFile(null)
      setFileInputKey(previous => previous + 1)

    } catch (error) {
      setCvError(
        error.status === 401
          ? 'Session expired. Please sign in again.'
          : error.message || 'CV upload failed.'
      )

    } finally {
      setIsUploading(false)
    }
  }

  // REFRESH CV LIST

  async function refreshCVs() {
    if (!session || cvLoading) return

    setCvLoading(true)
    setCvError('')

    try {
      const result = await apiRequest(
        '/cv/my-cvs',
        {
          token: session.token,
        }
      )

      setCvs(
        Array.isArray(result) ? result : []
      )

    } catch (error) {
      setCvError(error.message)

    } finally {
      setCvLoading(false)
    }
  }

  // DOWNLOAD ORIGINAL CV

  async function downloadCV(cv) {
    if (!session || downloading !== null) return

    setDownloading(cv.cv_id)
    setCvError('')

    let objectURL

    try {
      const baseURL =
        import.meta.env.VITE_API_BASE_URL ||
        'http://127.0.0.1:8001/api'

      const response = await fetch(
        `${baseURL}/cv/${cv.cv_id}/download`,
        {
          headers: {
            Authorization: `Bearer ${session.token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? 'Session expired. Please sign in again.'
            : 'Unable to download CV.'
        )
      }

      const blob = await response.blob()

      objectURL = URL.createObjectURL(blob)

      const link = document.createElement('a')

      link.href = objectURL
      link.download = cv.file_name || 'resume'

      document.body.appendChild(link)
      link.click()
      link.remove()

    } catch (error) {
      setCvError(error.message)

    } finally {
      if (objectURL) {
        setTimeout(
          () => URL.revokeObjectURL(objectURL),
          1000
        )
      }

      setDownloading(null)
    }
  }

  // PROFILE COMPLETION

  const latestCV = [...cvs]
    .sort((a, b) => b.cv_id - a.cv_id)
    .find(cv => cv.parsing_status === 'completed')

  const completionFields = [
    savedForm.name,
    savedForm.phone,
    savedForm.location,
    savedForm.jobTitle,
    savedForm.bio,
    savedForm.skills,
    savedForm.experience,
    savedForm.education,
    latestCV?.file_name,
  ]

  const completedFields = completionFields.filter(
    value => String(value || '').trim()
  ).length

  const completion = Math.round(
    completedFields /
    completionFields.length * 100
  )

  const textFields = [
    {
      name: 'name',
      label: 'Full Name',
      type: 'text',
      placeholder: 'Enter your full name',
      required: true,
      maxLength: 100,
    },
    {
      name: 'phone',
      label: 'Phone Number',
      type: 'tel',
      placeholder: 'Enter phone number',
      maxLength: 20,
    },
    {
      name: 'location',
      label: 'Location',
      type: 'text',
      placeholder: 'Example: Dhaka, Bangladesh',
      maxLength: 150,
    },
    {
      name: 'jobTitle',
      label: 'Professional Title',
      type: 'text',
      placeholder: 'Example: Frontend Developer',
      maxLength: 150,
    },
    {
      name: 'skills',
      label: 'Skills',
      type: 'text',
      placeholder: 'React, JavaScript, CSS...',
    },
  ]

  const longFields = [
    {
      name: 'bio',
      label: 'Professional Summary',
      rows: 5,
      maxLength: 5000,
      placeholder: 'Write a professional summary...',
    },
    {
      name: 'experience',
      label: 'Work Experience',
      rows: 5,
      maxLength: 10000,
      placeholder: 'Describe your work experience...',
    },
    {
      name: 'education',
      label: 'Education',
      rows: 4,
      maxLength: 10000,
      placeholder: 'Add your education...',
    },
  ]

  const readOnlyStyle = !isEditing
    ? {
        backgroundColor: '#f8fafc',
        cursor: 'default',
        color: '#334155',
      }
    : {}

  if (isLoading) {
    return (
      <main className="candidate-dashboard">
        <section className="dashboard-panel">
          <h2>Loading your profile...</h2>
          <p className="dashboard-muted">
            Retrieving your information.
          </p>
        </section>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="candidate-dashboard">
        <section className="dashboard-panel">

          <h2>Profile unavailable</h2>

          <p role="alert">{loadError}</p>

          <Link
            to="/login"
            className="dashboard-secondary-btn"
          >
            Sign in again
          </Link>

        </section>
      </main>
    )
  }

  return (
    <main className="candidate-dashboard">

      {/* PAGE HEADER */}

      <div className="dashboard-header">

        <div>
          <span className="section-label">
            Candidate Profile
          </span>

          <h1>My Profile</h1>

          <p>
            Keep your professional information
            and CV up to date.
          </p>
        </div>

        <Link
          to="/candidate-dashboard"
          className="dashboard-secondary-btn"
        >
          Back to Dashboard
        </Link>

      </div>

      {/* PROFILE STATISTICS */}

      <section className="dashboard-stats">

        <div className="dashboard-stat-card">
          <span>Profile Completion</span>
          <h2>{completion}%</h2>

          <p>
            {completion === 100
              ? 'Your candidate profile is complete'
              : 'Complete your candidate profile'}
          </p>
        </div>

        <div className="dashboard-stat-card">
          <span>Uploaded CVs</span>
          <h2>{cvLoading ? '...' : cvError && !cvs.length ? '—' : cvs.length}</h2>

          <p>
            {latestCV
              ? 'Parsed CV available'
              : 'Upload your professional CV'}
          </p>
        </div>

        <div className="dashboard-stat-card">
          <span>CV Parsing</span>

          <h2 style={{ fontSize: '24px' }}>
            {cvLoading
              ? 'Loading'
              : latestCV
                ? 'Completed'
                : 'Not Ready'}
          </h2>

          <p>Resume analysis status</p>
        </div>

        <div className="dashboard-stat-card">
          <span>Detected Skills</span>

          <h2>
            {latestCV
              ? getParsedSkills(latestCV).length
              : 0}
          </h2>

          <p>Skills detected in your CV</p>
        </div>

      </section>

      {/* PROFESSIONAL PROFILE */}

      <section className="dashboard-panel">

        <div className="dashboard-panel-header">

          <div>
            <span className="section-label">
              Information
            </span>

            <h2>Professional Profile</h2>

            <p className="dashboard-muted">
              {!hasSavedProfile
                ? 'Create your professional profile.'
                : isEditing
                  ? 'Update your professional information.'
                  : 'View your saved professional information.'}
            </p>
          </div>

          <strong>{completion}% Complete</strong>

        </div>

        <div
          role="progressbar"
          aria-label="Profile completion"
          aria-valuenow={completion}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{
            height: '8px',
            background: '#e5e7eb',
            borderRadius: '20px',
            overflow: 'hidden',
            marginBottom: '25px',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${completion}%`,
              background: '#2563eb',
              borderRadius: '20px',
              transition: 'width 0.3s ease',
            }}
          />
        </div>

        <form
          className="application-form"
          onSubmit={handleSubmit}
        >

          {/* FULL NAME */}

          <div className="form-group">

            <label htmlFor="profile-name">
              Full Name
            </label>

            <input
              id="profile-name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              required
              maxLength={100}
              readOnly={!isEditing || isSaving}
              style={readOnlyStyle}
            />

          </div>

          {/* EMAIL */}

          <div className="form-group">

            <label htmlFor="profile-email">
              Email Address
            </label>

            <input
              id="profile-email"
              type="email"
              value={formData.email}
              readOnly
              style={{
                backgroundColor: '#f8fafc',
                color: '#64748b',
                cursor: 'default',
              }}
            />

          </div>

          {/* PERSONAL INFORMATION */}

          {textFields.slice(1).map(field => (

            <div
              className="form-group"
              key={field.name}
            >

              <label htmlFor={`profile-${field.name}`}>
                {field.label}
              </label>

              <input
                id={`profile-${field.name}`}
                name={field.name}
                type={field.type}
                placeholder={field.placeholder}
                value={formData[field.name]}
                onChange={handleChange}
                maxLength={field.maxLength}
                readOnly={!isEditing || isSaving}
                style={readOnlyStyle}
              />

              {field.name === 'skills' && isEditing && (
                <small className="dashboard-muted">
                  Separate each skill with a comma.
                </small>
              )}

            </div>

          ))}

          {/* PROFESSIONAL INFORMATION */}

          {longFields.map(field => (

            <div
              className="form-group"
              key={field.name}
            >

              <label htmlFor={`profile-${field.name}`}>
                {field.label}
              </label>

              <textarea
                id={`profile-${field.name}`}
                name={field.name}
                rows={field.rows}
                placeholder={field.placeholder}
                value={formData[field.name]}
                onChange={handleChange}
                maxLength={field.maxLength}
                readOnly={!isEditing || isSaving}
                style={{
                  ...readOnlyStyle,
                  resize: isEditing ? 'vertical' : 'none',
                }}
              />

            </div>

          ))}

          {message && (
            <div
              className={`hs-profile-save-message ${messageType}`}
              role={
                messageType === 'error'
                  ? 'alert'
                  : 'status'
              }
              aria-live="polite"
            >
              <span>
                {messageType === 'success' ? '✓' : '✕'}
              </span>

              {message}
            </div>
          )}

          {isEditing ? (

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px',
                marginTop: '15px',
              }}
            >

              <button
                type="submit"
                className="submit-application-btn"
                disabled={isSaving}
                style={{ flex: '1 1 180px' }}
              >
                {isSaving
                  ? 'Saving...'
                  : hasSavedProfile
                    ? 'Update Profile'
                    : 'Save Profile'}
              </button>

              {hasSavedProfile && (
                <button
                  type="button"
                  className="dashboard-secondary-btn"
                  onClick={handleCancel}
                  disabled={isSaving}
                >
                  Cancel
                </button>
              )}

            </div>

          ) : (

            <button
              type="button"
              className="submit-application-btn"
              onClick={handleEdit}
              style={{
                width: '100%',
                marginTop: '15px',
              }}
            >
              Edit Profile
            </button>

          )}

        </form>

      </section>

      {/* CV MANAGEMENT */}

      <section
        className="dashboard-section"
        style={{ marginTop: '30px' }}
      >

        <div className="dashboard-section-heading">

          <div>
            <span className="section-label">
              Resume Management
            </span>

            <h2>My CV / Resume</h2>
          </div>

          <button
            type="button"
            className="dashboard-secondary-btn"
            onClick={refreshCVs}
            disabled={cvLoading}
          >
            {cvLoading ? 'Loading...' : 'Refresh'}
          </button>

        </div>

        {/* UPLOAD CV */}

        <div className="dashboard-panel">

          <h3>Upload Your CV</h3>

          <p className="dashboard-muted">
            Upload a PDF or DOCX resume. HireSense
            will extract text and detect relevant skills.
          </p>

          <div
            style={{
              border: '2px dashed #cbd5e1',
              borderRadius: '12px',
              padding: '25px',
              marginTop: '20px',
              textAlign: 'center',
              background: '#f8fafc',
            }}
          >

            <div
              style={{
                fontSize: '36px',
                marginBottom: '10px',
              }}
            >
              📄
            </div>

            <h3>Select CV File</h3>

            <p className="dashboard-muted">
              Supported formats: PDF and DOCX
            </p>

            <input
              key={fileInputKey}
              type="file"
              accept=".pdf,.docx"
              aria-label="Select CV file"
              onChange={handleCVSelect}
              disabled={isUploading}
              style={{
                maxWidth: '100%',
                marginTop: '15px',
              }}
            />

            {cvFile && (
              <p style={{ marginTop: '15px' }}>
                <strong>{cvFile.name}</strong>
                {' — '}
                {formatFileSize(cvFile.size)}
              </p>
            )}

          </div>

          {cvError && (
            <p
              role="alert"
              style={{
                color: '#dc2626',
                marginTop: '15px',
              }}
            >
              {cvError}
            </p>
          )}

          {cvMessage && (
            <p
              role="status"
              style={{
                color: '#166534',
                marginTop: '15px',
              }}
            >
              {cvMessage}
            </p>
          )}

          <button
            type="button"
            className="submit-application-btn"
            onClick={handleCVUpload}
            disabled={isUploading || !cvFile}
            style={{
              width: '100%',
              marginTop: '20px',
              opacity:
                isUploading || !cvFile ? 0.65 : 1,
            }}
          >
            {isUploading
              ? 'Uploading and Parsing CV...'
              : 'Upload & Parse CV'}
          </button>

        </div>

        {/* UPLOADED CVS */}

        <div
          className="dashboard-section-heading"
          style={{ marginTop: '30px' }}
        >

          <div>
            <span className="section-label">
              Uploaded Documents
            </span>

            <h2>My Uploaded CVs</h2>
          </div>

          <span>{cvs.length} total</span>

        </div>

        {cvLoading ? (

          <div className="dashboard-panel">
            <p>Loading uploaded CVs...</p>
          </div>

        ) : cvs.length === 0 ? (

          <div className="dashboard-panel">

            <h3>
              {cvError
                ? 'CV list unavailable'
                : 'No CV uploaded yet'}
            </h3>

            <p className="dashboard-muted">
              {cvError
                ? 'Use Refresh to try again.'
                : 'Upload your resume to start applying for jobs.'}
            </p>

          </div>

        ) : (

          [...cvs]
            .sort((a, b) => b.cv_id - a.cv_id)
            .map(cv => {

              const parsedSkills = getParsedSkills(cv)

              const completed =
                cv.parsing_status === 'completed'

              return (

                <div
                  className="dashboard-panel"
                  key={cv.cv_id}
                  style={{ marginBottom: '18px' }}
                >

                  <div className="dashboard-panel-header">

                    <div>

                      <h3 style={{ overflowWrap: 'anywhere' }}>
                        {cv.file_name}
                      </h3>

                      <p className="dashboard-muted">
                        {formatFileSize(cv.file_size)}
                        {' · '}
                        {String(cv.file_type || '').toUpperCase()}
                      </p>

                    </div>

                    <strong
                      style={{
                        color: completed
                          ? '#16a34a'
                          : cv.parsing_status === 'failed'
                            ? '#dc2626'
                            : '#d97706',
                        textTransform: 'capitalize',
                      }}
                    >
                      {cv.parsing_status}
                    </strong>

                  </div>

                  <div className="profile-checklist">

                    <div>
                      <span>CV ID</span>
                      <strong>#{cv.cv_id}</strong>
                    </div>

                    <div>
                      <span>Uploaded On</span>
                      <strong>
                        {formatDate(cv.uploaded_at)}
                      </strong>
                    </div>

                    <div>
                      <span>Parsing Status</span>
                      <strong>
                        {completed
                          ? 'Successfully parsed'
                          : cv.parsing_status}
                      </strong>
                    </div>

                    <div>
                      <span>Detected Skills</span>
                      <strong>
                        {parsedSkills.length}
                      </strong>
                    </div>

                  </div>

                  {completed && (
                    <p
                      style={{
                        color: '#16a34a',
                        fontWeight: 600,
                      }}
                    >
                      ✓ Ready for job applications
                    </p>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '12px',
                      marginTop: '15px',
                    }}
                  >

                    <button
                      type="button"
                      className="dashboard-secondary-btn"
                      onClick={() =>
                        downloadCV(cv)
                      }
                      disabled={downloading !== null}
                    >
                      {downloading === cv.cv_id
                        ? 'Downloading...'
                        : 'Download CV'}
                    </button>

                    {completed && (
                      <button
                        type="button"
                        className="dashboard-secondary-btn"
                        onClick={() =>
                          setExpandedCV(
                            expandedCV === cv.cv_id
                              ? null
                              : cv.cv_id
                          )
                        }
                      >
                        {expandedCV === cv.cv_id
                          ? 'Hide Analysis'
                          : 'View CV Analysis'}
                      </button>
                    )}

                  </div>

                  {expandedCV === cv.cv_id && completed && (

                    <div
                      style={{
                        marginTop: '20px',
                        padding: '18px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                      }}
                    >

                      <h3>CV Analysis</h3>

                      <h4 style={{ marginTop: '15px' }}>
                        Detected Skills
                      </h4>

                      {parsedSkills.length > 0 ? (

                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '8px',
                            marginTop: '12px',
                          }}
                        >

                          {parsedSkills.map((skill, index) => (

                            <span
                              key={`${skill}-${index}`}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '20px',
                                background: '#dbeafe',
                                color: '#1d4ed8',
                                fontSize: '13px',
                                fontWeight: 600,
                              }}
                            >
                              {skill}
                            </span>

                          ))}

                        </div>

                      ) : (

                        <p className="dashboard-muted">
                          No skills detected automatically.
                        </p>

                      )}

                      <h4 style={{ marginTop: '20px' }}>
                        Extracted Resume Text
                      </h4>

                      <pre
                        style={{
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'anywhere',
                          fontFamily: 'inherit',
                          fontSize: '13px',
                          lineHeight: 1.7,
                          maxHeight: '280px',
                          overflowY: 'auto',
                          background: '#ffffff',
                          padding: '15px',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                        }}
                      >
                        {cv.extracted_text ||
                          'Extracted text is not available.'}
                      </pre>

                      <small className="dashboard-muted">
                        Automatically detected skills
                        do not verify professional proficiency.
                      </small>

                    </div>

                  )}

                </div>

              )
            })

        )}

      </section>

      {/* FIND JOBS */}

      <section
        className="dashboard-panel"
        style={{ marginTop: '25px' }}
      >

        <h2>Ready for Your Next Opportunity?</h2>

        <p className="dashboard-muted">
          Explore available jobs and submit your
          professional CV to recruiters.
        </p>

        <Link
          to="/jobs"
          className="dashboard-primary-btn"
        >
          Browse Jobs
        </Link>

      </section>

    </main>
  )
}

export default MyProfile
