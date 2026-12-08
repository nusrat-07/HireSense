
import { useEffect, useState } from 'react'
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { apiRequest } from '../services/api'

const SESSION_KEY = 'hireai_current_user'
const TOKEN_KEY = 'hireai_access_token'

const emptyForm = {
  title: '',
  category: '',
  location: '',
  jobType: 'full_time',
  workMode: 'onsite',
  experience: '',
  education: '',
  salaryMin: '',
  salaryMax: '',
  vacancies: '1',
  deadline: '',
  skills: '',
  description: '',
  requirements: '',
  responsibilities: '',
  status: 'active',
}

function getSession() {
  try {
    const storage = sessionStorage.getItem(SESSION_KEY)
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem(SESSION_KEY) || 'null'
    )

    if (!user) return null

    const role = user.role || user.accountType

    const token =
      user.access_token ||
      user.accessToken ||
      user.token ||
      storage.getItem(TOKEN_KEY)

    if (!token || role !== 'recruiter') {
      return null
    }

    return { user, token }
  } catch {
    return null
  }
}

function getToday() {
  const now = new Date()

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

function PostJob() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const editId = searchParams.get('edit')
  const isEditMode = Boolean(editId)

  const [formData, setFormData] = useState({
    ...emptyForm,
  })

  const [company, setCompany] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadPage() {
      setLoading(true)
      setError('')
      setLoadError('')
      setFormData({ ...emptyForm })
      setCompany('')

      const session = getSession()

      if (!session) {
        navigate('/login', { replace: true })
        return
      }

      try {
        const account = await apiRequest('/auth/me', {
          token: session.token,
        })

        if (cancelled) return

        if (account.role !== 'recruiter') {
          navigate('/candidate-dashboard', {
            replace: true,
          })
          return
        }

        const jobs = await apiRequest('/jobs/my-jobs', {
          token: session.token,
        })

        if (cancelled) return

        if (!Array.isArray(jobs)) {
          throw new Error('Invalid job list response.')
        }

        setCompany(
          jobs[0]?.company_name ||
          session.user.company ||
          session.user.company_name ||
          ''
        )

        if (isEditMode) {
          const job = jobs.find(
            (item) =>
              String(item.job_id) === String(editId)
          )

          if (!job) {
            throw new Error(
              'Job not found or you do not own this job.'
            )
          }

          setCompany(job.company_name || '')

          setFormData({
            title: job.job_title || '',
            category: job.category || '',
            location: job.location || '',
            jobType: job.job_type || 'full_time',
            workMode: job.work_mode || 'onsite',
            experience: job.experience_required || '',
            education: job.education_required || '',
            salaryMin: job.salary_min ?? '',
            salaryMax: job.salary_max ?? '',
            vacancies: String(job.vacancies ?? 1),
            deadline: job.deadline || '',
            skills: Array.isArray(job.skills)
              ? job.skills.join(', ')
              : '',
            description: job.description || '',
            requirements: job.requirements || '',
            responsibilities: job.responsibilities || '',
            status: job.status || 'active',
          })
        }
      } catch (err) {
        if (cancelled) return

        if (err.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        setLoadError(
          err.message || 'Unable to load job information.'
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadPage()

    return () => {
      cancelled = true
    }
  }, [editId, isEditMode, navigate])

  function handleChange(e) {
    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))

    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()

    if (submitting || loading || loadError) return

    setError('')

    const session = getSession()

    if (!session) {
      navigate('/login', { replace: true })
      return
    }

    const salaryMin =
      formData.salaryMin === ''
        ? null
        : Number(formData.salaryMin)

    const salaryMax =
      formData.salaryMax === ''
        ? null
        : Number(formData.salaryMax)

    if (
      salaryMin !== null &&
      (!Number.isFinite(salaryMin) || salaryMin < 0)
    ) {
      setError('Enter a valid minimum salary.')
      return
    }

    if (
      salaryMax !== null &&
      (!Number.isFinite(salaryMax) || salaryMax < 0)
    ) {
      setError('Enter a valid maximum salary.')
      return
    }

    if (
      salaryMin !== null &&
      salaryMax !== null &&
      salaryMin > salaryMax
    ) {
      setError(
        'Maximum salary must be greater than or equal to minimum salary.'
      )
      return
    }

    const vacancies = Number(formData.vacancies)

    if (
      !Number.isInteger(vacancies) ||
      vacancies < 1 ||
      vacancies > 10000
    ) {
      setError('Vacancies must be between 1 and 10000.')
      return
    }

    if (
      formData.status === 'active' &&
      formData.deadline &&
      formData.deadline < getToday()
    ) {
      setError('Application deadline cannot be in the past.')
      return
    }

    const skills = [
      ...new Map(
        formData.skills
          .split(',')
          .map((skill) => skill.trim())
          .filter(Boolean)
          .map((skill) => [skill.toLowerCase(), skill])
      ).values(),
    ]

    if (skills.length === 0) {
      setError('Enter at least one required skill.')
      return
    }

    if (
      skills.length > 100 ||
      skills.some((skill) => skill.length > 100)
    ) {
      setError('Too many skills or a skill name is too long.')
      return
    }

    if (
      formData.title.trim().length < 2 ||
      formData.category.trim().length < 2 ||
      formData.location.trim().length < 2 ||
      formData.description.trim().length < 10 ||
      formData.requirements.trim().length < 2
    ) {
      setError('Please enter valid job information.')
      return
    }

    const payload = {
      job_title: formData.title.trim(),
      category: formData.category.trim(),
      location: formData.location.trim(),
      job_type: formData.jobType,
      work_mode: formData.workMode,
      experience_required:
        formData.experience.trim() || null,
      education_required:
        formData.education.trim() || null,
      salary_min: salaryMin,
      salary_max: salaryMax,
      vacancies,
      deadline: formData.deadline || null,
      skills,
      description: formData.description.trim(),
      requirements: formData.requirements.trim(),
      responsibilities:
        formData.responsibilities.trim() || null,
      status: formData.status,
    }

    setSubmitting(true)

    try {
      const result = await apiRequest(
        isEditMode
          ? `/jobs/${encodeURIComponent(editId)}`
          : '/jobs',
        {
          method: isEditMode ? 'PUT' : 'POST',
          token: session.token,
          body: payload,
        }
      )

      if (!result?.job_id) {
        throw new Error(
          'The server returned an unexpected response. Check Manage Jobs before retrying.'
        )
      }

      alert(
        isEditMode
          ? 'Job updated successfully!'
          : formData.status === 'draft'
            ? 'Job draft saved successfully!'
            : 'Job published successfully!'
      )

      navigate('/manage-jobs', {
        replace: true,
        state: {
          jobSaved: true,
          jobId: result.job_id,
        },
      })
    } catch (err) {
      if (err.status === 401) {
        navigate('/login', { replace: true })
        return
      }

      setError(err.message || 'Unable to save the job.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || loadError) {
    return (
      <main className="post-job-page">
        <section className="post-job-card">
          <span className="section-label">
            Job Management
          </span>

          <h2>
            {loading
              ? 'Loading Job Information...'
              : 'Unable to Load Job'}
          </h2>

          {loadError && (
            <p role="alert">{loadError}</p>
          )}

          <Link
            to="/manage-jobs"
            className="dashboard-secondary-btn"
          >
            Back to Manage Jobs
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="post-job-page">

      <div className="post-job-header">
        <div>
          <span className="section-label">
            Job Management
          </span>

          <h1>
            {isEditMode ? 'Edit Job' : 'Post a New Job'}
          </h1>

          <p>
            {isEditMode
              ? 'Update the job information, requirements and application details.'
              : 'Create a job listing and find the right candidates with HireSense.'}
          </p>
        </div>

        <Link
          to="/manage-jobs"
          className="dashboard-secondary-btn"
        >
          Back to Manage Jobs
        </Link>
      </div>

      <form
        className="post-job-form"
        onSubmit={handleSubmit}
      >

        {/* JOB INFORMATION */}

        <section className="post-job-card">

          <div className="post-job-section-heading">
            <h2>Job Information</h2>
            <p>
              Enter the basic information about the position.
            </p>
          </div>

          <div className="post-job-grid">

            <div className="post-job-field full-width">
              <label>Job Title</label>

              <input
                type="text"
                name="title"
                placeholder="e.g. Frontend Developer"
                value={formData.title}
                onChange={handleChange}
                minLength={2}
                maxLength={150}
                required
              />
            </div>

            <div className="post-job-field">
              <label>Company Name</label>

              <input
                type="text"
                value={
                  company ||
                  'Your registered company'
                }
                readOnly
              />

              <small>
                Company is assigned by your recruiter account.
              </small>
            </div>

            <div className="post-job-field">
              <label>Job Category</label>

              <input
                type="text"
                name="category"
                placeholder="e.g. Software Development"
                value={formData.category}
                onChange={handleChange}
                minLength={2}
                maxLength={100}
                required
              />
            </div>

            <div className="post-job-field">
              <label>Location</label>

              <input
                type="text"
                name="location"
                placeholder="e.g. Dhaka, Bangladesh"
                value={formData.location}
                onChange={handleChange}
                minLength={2}
                maxLength={150}
                required
              />
            </div>

            <div className="post-job-field">
              <label>Job Type</label>

              <select
                name="jobType"
                value={formData.jobType}
                onChange={handleChange}
              >
                <option value="full_time">
                  Full-time
                </option>

                <option value="part_time">
                  Part-time
                </option>

                <option value="contract">
                  Contract
                </option>

                <option value="internship">
                  Internship
                </option>

                <option value="temporary">
                  Temporary
                </option>
              </select>
            </div>

            <div className="post-job-field">
              <label>Work Mode</label>

              <select
                name="workMode"
                value={formData.workMode}
                onChange={handleChange}
              >
                <option value="onsite">On-site</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>

            <div className="post-job-field">
              <label>Experience Required</label>

              <input
                type="text"
                name="experience"
                placeholder="e.g. 0-1 years"
                value={formData.experience}
                onChange={handleChange}
                maxLength={100}
              />
            </div>

            <div className="post-job-field">
              <label>Education Required</label>

              <input
                type="text"
                name="education"
                placeholder="e.g. BSc in CSE"
                value={formData.education}
                onChange={handleChange}
                maxLength={150}
              />
            </div>

            <div className="post-job-field">
              <label>Number of Vacancies</label>

              <input
                type="number"
                name="vacancies"
                value={formData.vacancies}
                onChange={handleChange}
                min="1"
                max="10000"
                step="1"
                required
              />
            </div>

            <div className="post-job-field">
              <label>Application Deadline</label>

              <input
                type="date"
                name="deadline"
                value={formData.deadline}
                onChange={handleChange}
                min={
                  formData.status === 'active'
                    ? getToday()
                    : undefined
                }
                required
              />
            </div>

            <div className="post-job-field">
              <label>Job Status</label>

              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="active">
                  Active — Publish Job
                </option>

                <option value="draft">
                  Draft — Save for Later
                </option>

                {isEditMode && (
                  <option value="closed">
                    Closed
                  </option>
                )}
              </select>
            </div>

          </div>
        </section>

        {/* SALARY INFORMATION */}

        <section className="post-job-card">

          <div className="post-job-section-heading">
            <h2>Salary Information</h2>
            <p>
              Add an estimated salary range for this position.
            </p>
          </div>

          <div className="post-job-grid">

            <div className="post-job-field">
              <label>Minimum Salary</label>

              <input
                type="number"
                name="salaryMin"
                placeholder="e.g. 25000"
                value={formData.salaryMin}
                onChange={handleChange}
                min="0"
                max="9999999999.99"
                step="0.01"
              />
            </div>

            <div className="post-job-field">
              <label>Maximum Salary</label>

              <input
                type="number"
                name="salaryMax"
                placeholder="e.g. 40000"
                value={formData.salaryMax}
                onChange={handleChange}
                min="0"
                max="9999999999.99"
                step="0.01"
              />
            </div>

          </div>
        </section>

        {/* SKILLS AND DESCRIPTION */}

        <section className="post-job-card">

          <div className="post-job-section-heading">
            <h2>Skills & Description</h2>
            <p>
              Describe what you are looking for in a candidate.
            </p>
          </div>

          <div className="post-job-field">
            <label>Required Skills</label>

            <input
              type="text"
              name="skills"
              placeholder="e.g. Python, React, JavaScript, MySQL"
              value={formData.skills}
              onChange={handleChange}
              required
            />

            <small>
              Separate multiple skills with commas.
            </small>
          </div>

          <div className="post-job-field">
            <label>Job Description</label>

            <textarea
              name="description"
              rows="6"
              placeholder="Describe the position and company..."
              value={formData.description}
              onChange={handleChange}
              minLength={10}
              maxLength={15000}
              required
            />
          </div>

          <div className="post-job-field">
            <label>Job Requirements</label>

            <textarea
              name="requirements"
              rows="5"
              placeholder="Enter the required qualifications and technical knowledge..."
              value={formData.requirements}
              onChange={handleChange}
              minLength={2}
              maxLength={15000}
              required
            />
          </div>

          <div className="post-job-field">
            <label>Job Responsibilities</label>

            <textarea
              name="responsibilities"
              rows="5"
              placeholder="Describe the main duties and responsibilities..."
              value={formData.responsibilities}
              onChange={handleChange}
              maxLength={15000}
            />
          </div>

        </section>

        {error && (
          <div
            role="alert"
            style={{
              padding: '14px 18px',
              background: '#fef2f2',
              color: '#b91c1c',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              marginBottom: '16px',
            }}
          >
            {error}
          </div>
        )}

        {/* FORM ACTIONS */}

        <div className="post-job-actions">

          <Link
            to="/manage-jobs"
            className="post-job-cancel-btn"
          >
            Cancel
          </Link>

          <button
            type="submit"
            className="post-job-submit-btn"
            disabled={submitting}
            style={{
              opacity: submitting ? 0.6 : 1,
              cursor: submitting ? 'wait' : 'pointer',
            }}
          >
            {submitting
              ? 'Saving...'
              : isEditMode
                ? 'Update Job'
                : formData.status === 'draft'
                  ? 'Save Draft'
                  : 'Publish Job'}
          </button>

        </div>

      </form>
    </main>
  )
}

export default PostJob
