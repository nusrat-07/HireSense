
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../services/api'

const SESSION_KEY = 'hireai_current_user'
const TOKEN_KEY = 'hireai_access_token'

function getSession() {
  try {
    const storage = sessionStorage.getItem(SESSION_KEY)
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem(SESSION_KEY) || 'null'
    )

    if (!user) return null

    const token =
      user.access_token ||
      user.accessToken ||
      user.token ||
      storage.getItem(TOKEN_KEY)

    const role = user.role || user.accountType

    if (!token || !['candidate', 'recruiter'].includes(role)) {
      return null
    }

    return { user, token, role }
  } catch {
    return null
  }
}

function normalize(value) {
  return String(value ?? '').trim().toLowerCase()
}

function formatJobType(value) {
  const labels = {
    full_time: 'Full-time',
    part_time: 'Part-time',
    contract: 'Contract',
    internship: 'Internship',
    temporary: 'Temporary',
  }

  return labels[value] || value || 'Not specified'
}

function formatWorkMode(value) {
  const labels = {
    onsite: 'On-site',
    remote: 'Remote',
    hybrid: 'Hybrid',
  }

  return labels[value] || value || 'Not specified'
}

function getOptions(jobs, key) {
  return [
    ...new Set(
      jobs.map((job) => job[key]).filter(Boolean)
    ),
  ].sort()
}

function formatSalary(min, max) {
  const hasMin = min != null && min !== ''
  const hasMax = max != null && max !== ''

  const format = (value) =>
    Number(value).toLocaleString('en-US')

  if (hasMin && hasMax) {
    return `${format(min)} - ${format(max)}`
  }

  if (hasMin) return `From ${format(min)}`
  if (hasMax) return `Up to ${format(max)}`

  return 'Not specified'
}

function formatDate(value) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function Jobs() {
  const navigate = useNavigate()

  const session = useMemo(getSession, [])

  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [search, setSearch] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [sortBy, setSortBy] = useState('latest')

  /*
    LOAD ACTIVE JOBS FROM BACKEND
  */

  useEffect(() => {
    let cancelled = false

    async function loadJobs() {
      setLoading(true)
      setError('')

      if (!session) {
        navigate('/login', { replace: true })
        return
      }

      try {
        const data = await apiRequest('/jobs', {
          method: 'GET',
          token: session.token,
        })

        if (cancelled) return

        if (!Array.isArray(data)) {
          throw new Error('Invalid job list response.')
        }

        setJobs(
          data.filter((job) => job.status === 'active')
        )
      } catch (err) {
        if (cancelled) return

        if (err.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        setJobs([])
        setError(err.message || 'Unable to load jobs.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadJobs()

    return () => {
      cancelled = true
    }
  }, [session, navigate, reloadKey])

  /*
    SEARCH AND FILTER
  */

  const locations = getOptions(jobs, 'location')
  const jobTypes = getOptions(jobs, 'job_type')
  const categories = getOptions(jobs, 'category')

  const filteredJobs = useMemo(() => {
    const keyword = normalize(search)

    const results = jobs.filter((job) => {
      const searchableText = [
        job.job_title,
        job.company_name,
        job.location,
        job.category,
        job.description,
        job.requirements,
        formatJobType(job.job_type),
        formatWorkMode(job.work_mode),
        ...(Array.isArray(job.skills) ? job.skills : []),
      ]
        .map(normalize)
        .join(' ')

      return (
        searchableText.includes(keyword) &&
        (!locationFilter || job.location === locationFilter) &&
        (!typeFilter || job.job_type === typeFilter) &&
        (!categoryFilter || job.category === categoryFilter)
      )
    })

    return results.sort((a, b) => {
      if (sortBy === 'title') {
        return String(a.job_title || '').localeCompare(
          String(b.job_title || '')
        )
      }

      const dateA = Date.parse(a.created_at || '') || 0
      const dateB = Date.parse(b.created_at || '') || 0

      return sortBy === 'oldest'
        ? dateA - dateB
        : dateB - dateA
    })
  }, [
    jobs,
    search,
    locationFilter,
    typeFilter,
    categoryFilter,
    sortBy,
  ])

  const hasFilters = Boolean(
    search ||
    locationFilter ||
    typeFilter ||
    categoryFilter
  )

  function clearFilters() {
    setSearch('')
    setLocationFilter('')
    setTypeFilter('')
    setCategoryFilter('')
    setSortBy('latest')
  }

  const inputStyle = {
    width: '100%',
    minHeight: '46px',
    padding: '12px 14px',
    border: '1px solid #dbe2ea',
    borderRadius: '8px',
    background: '#ffffff',
    color: '#0f172a',
    fontSize: '14px',
    boxSizing: 'border-box',
  }

  return (
    <main className="candidate-dashboard">

      {/* HEADER */}

      <div className="dashboard-header">

        <div>
          <span className="section-label">
            Career Opportunities
          </span>

          <h1>Find your next opportunity.</h1>

          <p>
            Explore available jobs, discover new
            opportunities and take the next step
            in your career.
          </p>
        </div>

        <Link
          to={
            session?.role === 'recruiter'
              ? '/recruiter-dashboard'
              : '/candidate-dashboard'
          }
          className="dashboard-secondary-btn"
        >
          Back to Dashboard
        </Link>

      </div>

      {/* SEARCH PANEL */}

      <section
        className="dashboard-panel"
        style={{ marginBottom: '30px' }}
      >

        <div className="dashboard-panel-header">
          <div>
            <span className="section-label">
              Job Search
            </span>

            <h2>Explore Jobs</h2>
          </div>
        </div>

        <div style={{ marginBottom: '18px' }}>

          <label
            htmlFor="job-search"
            style={{
              display: 'block',
              fontWeight: 600,
              marginBottom: '8px',
            }}
          >
            Search jobs
          </label>

          <input
            id="job-search"
            type="search"
            placeholder="Search by job title, company or skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={inputStyle}
          />

        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '14px',
          }}
        >

          <select
            aria-label="Filter by location"
            value={locationFilter}
            onChange={(e) =>
              setLocationFilter(e.target.value)
            }
            style={inputStyle}
          >
            <option value="">All Locations</option>

            {locations.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by job type"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value)
            }
            style={inputStyle}
          >
            <option value="">All Job Types</option>

            {jobTypes.map((type) => (
              <option key={type} value={type}>
                {formatJobType(type)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value)
            }
            style={inputStyle}
          >
            <option value="">All Categories</option>

            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort jobs"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={inputStyle}
          >
            <option value="latest">Latest Jobs</option>
            <option value="oldest">Oldest Jobs</option>
            <option value="title">Job Title A-Z</option>
          </select>

        </div>

        {hasFilters && (
          <button
            type="button"
            className="dashboard-secondary-btn"
            onClick={clearFilters}
            style={{ marginTop: '16px' }}
          >
            Clear Filters
          </button>
        )}

      </section>

      {/* JOB RESULTS */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <div>
            <span className="section-label">
              Available Opportunities
            </span>

            <h2>Job Listings</h2>
          </div>

          <span>
            {loading
              ? 'Loading...'
              : error
                ? 'Unavailable'
                : `${filteredJobs.length} ${
                    filteredJobs.length === 1
                      ? 'job'
                      : 'jobs'
                  } found`}
          </span>

        </div>

        {loading ? (

          <div className="dashboard-panel">
            <h3>Loading jobs...</h3>
            <p>Retrieving available opportunities.</p>
          </div>

        ) : error ? (

          <div className="dashboard-panel">

            <h3>Unable to load jobs</h3>

            <p role="alert">{error}</p>

            <button
              type="button"
              className="dashboard-primary-btn"
              onClick={() =>
                setReloadKey((value) => value + 1)
              }
            >
              Try Again
            </button>

          </div>

        ) : filteredJobs.length > 0 ? (

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: '20px',
            }}
          >

            {filteredJobs.map((job) => {

              const skills = Array.isArray(job.skills)
                ? job.skills
                : []

              const postedDate = formatDate(job.created_at)

              return (
                <article
                  className="dashboard-panel"
                  key={job.job_id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >

                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        background: '#eef4ff',
                        color: '#2563eb',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: '22px',
                        fontWeight: 700,
                      }}
                    >
                      {String(
                        job.company_name || 'J'
                      ).charAt(0).toUpperCase()}
                    </div>

                    <span className="job-active-status">
                      Active
                    </span>

                  </div>

                  <div>

                    <h2
                      style={{
                        fontSize: '20px',
                        margin: '0 0 6px',
                      }}
                    >
                      {job.job_title}
                    </h2>

                    <p className="dashboard-muted">
                      {job.company_name}
                    </p>

                  </div>

                  <div className="profile-checklist">

                    <div>
                      <span>Location</span>
                      <strong>{job.location}</strong>
                    </div>

                    <div>
                      <span>Job Type</span>
                      <strong>
                        {formatJobType(job.job_type)}
                      </strong>
                    </div>

                    <div>
                      <span>Work Mode</span>
                      <strong>
                        {formatWorkMode(job.work_mode)}
                      </strong>
                    </div>

                    <div>
                      <span>Category</span>
                      <strong>{job.category}</strong>
                    </div>

                    <div>
                      <span>Salary</span>
                      <strong>
                        {formatSalary(
                          job.salary_min,
                          job.salary_max
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>Vacancies</span>
                      <strong>{job.vacancies}</strong>
                    </div>

                    <div>
                      <span>Deadline</span>
                      <strong>
                        {job.deadline || 'Not specified'}
                      </strong>
                    </div>

                  </div>

                  {job.description && (
                    <p
                      className="dashboard-muted"
                      style={{
                        lineHeight: 1.6,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {job.description.length > 150
                        ? job.description.slice(0, 150) + '...'
                        : job.description}
                    </p>
                  )}

                  {skills.length > 0 && (
                    <div>

                      <strong style={{ fontSize: '13px' }}>
                        Required Skills
                      </strong>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '7px',
                          marginTop: '9px',
                        }}
                      >

                        {skills.slice(0, 6).map((skill) => (
                          <span
                            key={skill}
                            style={{
                              background: '#eef4ff',
                              color: '#2563eb',
                              padding: '6px 10px',
                              borderRadius: '20px',
                              fontSize: '12px',
                            }}
                          >
                            {skill}
                          </span>
                        ))}

                      </div>

                    </div>
                  )}

                  {postedDate && (
                    <small className="dashboard-muted">
                      Posted {postedDate}
                    </small>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '10px',
                      marginTop: 'auto',
                      paddingTop: '10px',
                    }}
                  >

                    <Link
                      to={`/jobs/${job.job_id}`}
                      className="dashboard-secondary-btn"
                    >
                      View Details
                    </Link>

                    {session?.role === 'candidate' && (
                      <button
                        type="button"
                        className="dashboard-primary-btn"
                        disabled
                        title="Application integration is pending"
                        style={{
                          opacity: 0.6,
                          cursor: 'not-allowed',
                        }}
                      >
                        Apply Now
                      </button>
                    )}

                  </div>

                </article>
              )
            })}

          </div>

        ) : (

          <div
            className="no-applicants"
            style={{
              textAlign: 'center',
              padding: '45px 20px',
            }}
          >

            <h3>
              {hasFilters
                ? 'No matching jobs found'
                : 'No active jobs available'}
            </h3>

            <p className="dashboard-muted">
              {hasFilters
                ? 'Try a different keyword or clear your filters.'
                : 'New opportunities will appear when recruiters publish jobs.'}
            </p>

            {hasFilters && (
              <button
                type="button"
                className="dashboard-secondary-btn"
                onClick={clearFilters}
              >
                Clear All Filters
              </button>
            )}

            {!hasFilters && session?.role === 'recruiter' && (
              <Link
                to="/post-job"
                className="dashboard-primary-btn"
              >
                + Post a Job
              </Link>
            )}

          </div>

        )}

      </section>

    </main>
  )
}

export default Jobs
