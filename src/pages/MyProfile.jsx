
import { useState } from 'react'
import { Link } from 'react-router-dom'

const SESSION_KEY = 'hireai_current_user'
const PROFILES_KEY = 'hireai_candidate_profiles'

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

/* =================================
   LOAD SAVED PROFILE
================================= */

function readProfiles() {
  const saved = JSON.parse(
    localStorage.getItem(PROFILES_KEY) || '[]'
  )

  if (!Array.isArray(saved)) {
    throw new Error('Invalid profile data')
  }

  return saved
}

function loadProfile() {
  try {
    const savedUser =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY)

    const user = savedUser
      ? JSON.parse(savedUser)
      : null

    if (!user || user.id == null) {
      return {
        user: null,
        form: { ...emptyForm },
        cvName: '',
        exists: false,
        error: 'Please sign in to access your profile.',
      }
    }

    const profiles = readProfiles()

    const profile = profiles.find(
      (item) =>
        item &&
        String(item.userId) === String(user.id)
    )

    return {
      user,
      form: {
        name: profile?.name || user.name || '',
        email: user.email || '',
        phone: profile?.phone || '',
        location: profile?.location || '',
        jobTitle: profile?.jobTitle || '',
        bio: profile?.bio || '',
        skills: profile?.skills || '',
        experience: profile?.experience || '',
        education: profile?.education || '',
      },
      cvName: profile?.cvName || '',
      exists: Boolean(profile),
      error: '',
    }
  } catch (error) {
    console.error('Could not load profile:', error)

    return {
      user: null,
      form: { ...emptyForm },
      cvName: '',
      exists: false,
      error: 'Could not load your saved profile.',
    }
  }
}

/* =================================
   PROFILE COMPONENT
================================= */

function MyProfile() {
  const [initialData] = useState(loadProfile)

  const [currentUser, setCurrentUser] =
    useState(initialData.user)

  const [formData, setFormData] =
    useState(initialData.form)

  const [cvName, setCvName] =
    useState(initialData.cvName)

  const [hasSavedProfile, setHasSavedProfile] =
    useState(initialData.exists)

  const [isEditing, setIsEditing] =
    useState(!initialData.exists)

  const [savedForm, setSavedForm] =
    useState({ ...initialData.form })

  const [savedCvName, setSavedCvName] =
    useState(initialData.cvName)

  const [message, setMessage] =
    useState(initialData.error)

  const [messageType, setMessageType] =
    useState(initialData.error ? 'error' : 'success')

  const [isSaving, setIsSaving] =
    useState(false)

  /* =================================
     EDIT PROFILE
  ================================= */

  function handleEdit() {
    setIsEditing(true)
    setMessage('')
  }

  /* =================================
     CANCEL EDITING
  ================================= */

  function handleCancel() {
    setFormData({ ...savedForm })
    setCvName(savedCvName)
    setIsEditing(false)
    setMessage('')
  }

  /* =================================
     HANDLE INPUT CHANGES
  ================================= */

  function handleChange(e) {
    if (!isEditing) return

    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))

    setMessage('')
  }

  /* =================================
     CV FILE VALIDATION
  ================================= */

  function handleCvChange(e) {
    if (!isEditing) return

    const file = e.target.files?.[0]

    if (!file) return

    const allowedExtensions =
      /\.(pdf|doc|docx)$/i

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
      setMessageType('error')

      setMessage(
        'Please select a PDF, DOC or DOCX file.'
      )

      e.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessageType('error')

      setMessage(
        'CV file must be 5 MB or smaller.'
      )

      e.target.value = ''
      return
    }

    // Frontend prototype:
    // Only the selected filename is stored.
    setCvName(file.name)
    setMessage('')
  }

  /* =================================
     SAVE OR UPDATE PROFILE
  ================================= */

  function handleSubmit(e) {
    e.preventDefault()

    if (
      !currentUser ||
      !isEditing ||
      isSaving
    ) {
      return
    }

    if (!formData.name.trim()) {
      setMessageType('error')
      setMessage('Please enter your full name.')
      return
    }

    setIsSaving(true)
    setMessage('')

    try {
      const profiles = readProfiles()

      const cleanedForm = {
        name: formData.name.trim(),
        email: currentUser.email,
        phone: formData.phone.trim(),
        location: formData.location.trim(),
        jobTitle: formData.jobTitle.trim(),
        bio: formData.bio.trim(),
        skills: formData.skills.trim(),
        experience: formData.experience.trim(),
        education: formData.education.trim(),
      }

      const existingIndex = profiles.findIndex(
        (item) =>
          item &&
          String(item.userId) ===
            String(currentUser.id)
      )

      const previousProfile =
        existingIndex >= 0
          ? profiles[existingIndex]
          : {}

      const profile = {
        ...previousProfile,
        ...cleanedForm,
        userId: currentUser.id,
        cvName,
        updatedAt: new Date().toISOString(),
      }

      const updatedProfiles = [...profiles]

      if (existingIndex >= 0) {
        updatedProfiles[existingIndex] = profile
      } else {
        updatedProfiles.push(profile)
      }

      localStorage.setItem(
        PROFILES_KEY,
        JSON.stringify(updatedProfiles)
      )

      const wasUpdating = hasSavedProfile

      // Save the latest version for Cancel.
      setFormData(cleanedForm)
      setSavedForm({ ...cleanedForm })
      setSavedCvName(cvName)

      // Switch to read-only mode.
      setHasSavedProfile(true)
      setIsEditing(false)

      setMessageType('success')

      setMessage(
        wasUpdating
          ? 'Profile updated successfully!'
          : 'Profile saved successfully!'
      )

      // Synchronize the displayed account name.
      try {
        const updatedUser = {
          ...currentUser,
          name: profile.name,
          firstName:
            profile.name.split(/\s+/)[0],
        }

        const storage =
          sessionStorage.getItem(SESSION_KEY)
            ? sessionStorage
            : localStorage

        const activeUser = JSON.parse(
          storage.getItem(SESSION_KEY) || 'null'
        )

        if (
          activeUser &&
          String(activeUser.id) ===
            String(currentUser.id)
        ) {
          storage.setItem(
            SESSION_KEY,
            JSON.stringify(updatedUser)
          )

          setCurrentUser(updatedUser)

          window.dispatchEvent(
            new Event('hireai-auth-change')
          )
        }
      } catch (error) {
        console.error(
          'Could not synchronize account name:',
          error
        )

        setMessageType('error')
        setMessage(
          'Profile saved, but the account name could not be synchronized.'
        )
      }
    } catch (error) {
      console.error(
        'Could not save profile:',
        error
      )

      setMessageType('error')

      setMessage(
        'Could not save your profile. Please try again.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  /* =================================
     PROFILE COMPLETION
  ================================= */

  const completionFields = [
    formData.name,
    formData.phone,
    formData.location,
    formData.jobTitle,
    formData.bio,
    formData.skills,
    formData.experience,
    formData.education,
    cvName,
  ]

  const completedFields =
    completionFields.filter(
      (value) =>
        String(value || '').trim()
    ).length

  const completion = Math.round(
    (
      completedFields /
      completionFields.length
    ) * 100
  )

  /* =================================
     FORM FIELD CONFIGURATION
  ================================= */

  const textFields = [
    {
      name: 'name',
      label: 'Full Name',
      type: 'text',
      placeholder: 'Enter your full name',
      required: true,
    },
    {
      name: 'phone',
      label: 'Phone Number',
      type: 'tel',
      placeholder: 'Enter phone number',
    },
    {
      name: 'location',
      label: 'Location',
      type: 'text',
      placeholder: 'Example: Dhaka, Bangladesh',
    },
    {
      name: 'jobTitle',
      label: 'Professional Title',
      type: 'text',
      placeholder: 'Example: Frontend Developer',
    },
    {
      name: 'skills',
      label: 'Skills',
      type: 'text',
      placeholder: 'React, JavaScript, CSS, Figma...',
    },
  ]

  const longFields = [
    {
      name: 'bio',
      label: 'Professional Summary',
      rows: 5,
      placeholder:
        'Write a short professional summary...',
    },
    {
      name: 'experience',
      label: 'Work Experience',
      rows: 5,
      placeholder:
        'Describe your work experience...',
    },
    {
      name: 'education',
      label: 'Education',
      rows: 4,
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

  /* =================================
     LOAD ERROR
  ================================= */

  if (!currentUser) {
    return (
      <main className="candidate-dashboard">
        <section className="dashboard-panel">
          <h2>Profile unavailable</h2>

          <p role="alert">
            {message || 'Please sign in again.'}
          </p>

          <Link
            to="/candidate-dashboard"
            className="dashboard-secondary-btn"
          >
            Back to Dashboard
          </Link>
        </section>
      </main>
    )
  }

  /* =================================
     PROFILE INTERFACE
  ================================= */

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
              ? 'All profile fields completed'
              : 'Complete your candidate profile'}
          </p>

        </div>

        <div className="dashboard-stat-card">

          <span>CV</span>

          <h2>{cvName ? '✓' : '—'}</h2>

          <p>
            {cvName
              ? 'CV filename added'
              : 'No CV added'}
          </p>

        </div>

      </section>

      {/* PROFILE INFORMATION */}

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

          <strong>
            {completion}% Complete
          </strong>

        </div>

        {/* PROFILE PROGRESS BAR */}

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

        {/* PROFILE FORM */}

        <form
          className="application-form"
          onSubmit={handleSubmit}
        >

          {/* FULL NAME */}

          {textFields.slice(0, 1).map((field) => (

            <div
              className="form-group"
              key={field.name}
            >

              <label
                htmlFor={`profile-${field.name}`}
              >
                {field.label}
              </label>

              <input
                id={`profile-${field.name}`}
                name={field.name}
                type={field.type}
                placeholder={field.placeholder}
                value={formData[field.name]}
                onChange={handleChange}
                required={field.required || false}
                readOnly={!isEditing}
                style={readOnlyStyle}
              />

            </div>

          ))}

          {/* EMAIL ADDRESS */}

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

          {textFields.slice(1).map((field) => (

            <div
              className="form-group"
              key={field.name}
            >

              <label
                htmlFor={`profile-${field.name}`}
              >
                {field.label}
              </label>

              <input
                id={`profile-${field.name}`}
                name={field.name}
                type={field.type}
                placeholder={field.placeholder}
                value={formData[field.name]}
                onChange={handleChange}
                readOnly={!isEditing}
                style={readOnlyStyle}
              />

            </div>

          ))}

          {/* PROFESSIONAL INFORMATION */}

          {longFields.map((field) => (

            <div
              className="form-group"
              key={field.name}
            >

              <label
                htmlFor={`profile-${field.name}`}
              >
                {field.label}
              </label>

              <textarea
                id={`profile-${field.name}`}
                name={field.name}
                rows={field.rows}
                placeholder={field.placeholder}
                value={formData[field.name]}
                onChange={handleChange}
                readOnly={!isEditing}
                style={{
                  ...readOnlyStyle,
                  resize: isEditing
                    ? 'vertical'
                    : 'none',
                }}
              />

            </div>

          ))}

          {/* CV / RESUME */}

          <div className="form-group">

            <label htmlFor="profile-cv">
              CV / Resume
            </label>

            {isEditing ? (

              <>

                <input
                  id="profile-cv"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleCvChange}
                />

                <small
                  className="dashboard-muted"
                  style={{
                    display: 'block',
                    marginTop: '8px',
                  }}
                >
                  Accepted formats: PDF, DOC,
                  DOCX. Maximum size: 5 MB.
                </small>

                {cvName && (

                  <small
                    className="selected-cv-name"
                    style={{
                      display: 'block',
                      marginTop: '8px',
                    }}
                  >
                    Current CV: {cvName}
                  </small>

                )}

              </>

            ) : (

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '16px',
                  border: '1px solid #dbe2ea',
                  borderRadius: '8px',
                  background: '#f8fafc',
                }}
              >

                <span aria-hidden="true">
                  📄
                </span>

                <div>

                  <strong>
                    {cvName || 'No CV added'}
                  </strong>

                  {cvName && (

                    <p
                      style={{
                        margin: '4px 0 0',
                        color: '#64748b',
                        fontSize: '12px',
                      }}
                    >
                      Saved CV filename
                    </p>

                  )}

                </div>

              </div>

            )}

            <small
              className="dashboard-muted"
              style={{
                display: 'block',
                marginTop: '8px',
              }}
            >
              CV file storage and AI parsing
              are pending backend integration.
            </small>

          </div>

          {/* SUCCESS OR ERROR MESSAGE */}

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
                {messageType === 'success'
                  ? '✓'
                  : '✕'}
              </span>

              {message}

            </div>

          )}

          {/* PROFILE ACTION BUTTONS */}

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
                style={{
                  flex: '1 1 180px',
                  opacity: isSaving ? 0.75 : 1,
                  cursor: isSaving
                    ? 'wait'
                    : 'pointer',
                }}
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
                  style={{
                    flex: '0 1 140px',
                  }}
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

    </main>
  )
}

export default MyProfile
