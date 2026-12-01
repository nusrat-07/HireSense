
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

const JOBS_KEY = 'hireai_jobs'
const SESSION_KEY = 'hireai_current_user'

/* =================================
   READ CURRENT USER
================================= */

function readUser() {
  try {
    const saved =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY)

    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}

/* =================================
   READ SAVED JOBS
================================= */

function readJobs() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(JOBS_KEY) || '[]'
    )

    if (!Array.isArray(saved)) return []

    return saved.filter(
      (job) =>
        job &&
        job.id != null &&
        String(job.status || '')
          .trim()
          .toLowerCase() === 'active'
    )
  } catch {
    return []
  }
}

function normalize(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function getJobType(job) {
  return job.jobType || job.type || ''
}

function getOptions(jobs, getValue) {
  return [
    ...new Set(
      jobs
        .map(getValue)
        .map((value) => String(value || '').trim())
        .filter(Boolean)
    ),
  ].sort()
}

function getSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.map(String).filter(Boolean)
  }

  return String(skills || '')
    .split(/[,;\n]+/)
    .map((skill) => skill.trim())
    .filter(Boolean)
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

/* =================================
   JOBS PAGE
================================= */

function Jobs() {
  const currentUser = useMemo(readUser, [])
  const jobs = useMemo(readJobs, [])

  const [search, setSearch] = useState('')
  const [locationFilter, setLocationFilter] =
    useState('')

  const [typeFilter, setTypeFilter] =
    useState('')

  const [categoryFilter, setCategoryFilter] =
    useState('')

  const [sortBy, setSortBy] =
    useState('latest')

  /* =================================
     FILTER OPTIONS
  ================================= */

  const locations = getOptions(
    jobs,
    (job) => job.location
  )

  const jobTypes = getOptions(
    jobs,
    getJobType
  )

  const categories = getOptions(
    jobs,
    (job) => job.category
  )

  /* =================================
     SEARCH AND FILTER
  ================================= */

  const filteredJobs = useMemo(() => {
    const keyword = normalize(search)

    const results = jobs.filter((job) => {
      const searchableText = [
        job.title,
        job.company,
        job.location,
        job.category,
        job.description,
        job.requirements,
        getJobType(job),
        ...getSkills(job.skills),
      ]
        .map(normalize)
        .join(' ')

      const matchesSearch =
        !keyword ||
        searchableText.includes(keyword)

      const matchesLocation =
        !locationFilter ||
        normalize(job.location) ===
          normalize(locationFilter)

      const matchesType =
        !typeFilter ||
        normalize(getJobType(job)) ===
          normalize(typeFilter)

      const matchesCategory =
        !categoryFilter ||
        normalize(job.category) ===
          normalize(categoryFilter)

      return (
        matchesSearch &&
        matchesLocation &&
        matchesType &&
        matchesCategory
      )
    })

    return results.sort((a, b) => {
      if (sortBy === 'title') {
        return String(a.title || '')
          .localeCompare(String(b.title || ''))
      }

      const dateA =
        Date.parse(a.createdAt || a.postedAt || '') || 0

      const dateB =
        Date.parse(b.createdAt || b.postedAt || '') || 0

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

  /* =================================
     PAGE STYLES
  ================================= */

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

  /* =================================
     PAGE INTERFACE
  ================================= */

  return (
    <main className="candidate-dashboard">

      {/* PAGE HEADER */}

      <div className="dashboard-header">
        <div>
          <span className="section-label">
            Career Opportunities
          </span>

          <h1>Find your next opportunity.</h1>

          <p>
            Explore available jobs, discover
            new opportunities and take the
            next step in your career.
          </p>
        </div>

        <Link
          to={
            currentUser?.accountType === 'recruiter'
              ? '/recruiter-dashboard'
              : '/candidate-dashboard'
          }
          className="dashboard-secondary-btn"
        >
          Back to Dashboard
        </Link>
      </div>

      {/* SEARCH AND FILTER PANEL */}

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
            onChange={(e) =>
              setSearch(e.target.value)
            }
            style={inputStyle}
          />
        </div>

        {/* FILTERS */}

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
            <option value="">
              All Locations
            </option>

            {locations.map((location) => (
              <option
                key={location}
                value={location}
              >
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
            <option value="">
              All Job Types
            </option>

            {jobTypes.map((type) => (
              <option key={type} value={type}>
                {type}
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
            <option value="">
              All Categories
            </option>

            {categories.map((category) => (
              <option
                key={category}
                value={category}
              >
                {category}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort jobs"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value)
            }
            style={inputStyle}
          >
            <option value="latest">
              Latest Jobs
            </option>

            <option value="oldest">
              Oldest Jobs
            </option>

            <option value="title">
              Job Title A-Z
            </option>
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
            {filteredJobs.length}{' '}
            {filteredJobs.length === 1
              ? 'job'
              : 'jobs'} found
          </span>
        </div>

        {filteredJobs.length > 0 ? (

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: '20px',
            }}
          >

            {filteredJobs.map((job) => {
              const skills = getSkills(job.skills)

              const postedDate = formatDate(
                job.createdAt || job.postedAt
              )

              return (
                <article
                  className="dashboard-panel"
                  key={job.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >

                  {/* COMPANY AND STATUS */}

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
                        job.company || job.title || 'J'
                      ).charAt(0).toUpperCase()}
                    </div>

                    <span
                      className="job-active-status"
                    >
                      Active
                    </span>
                  </div>

                  {/* JOB INFORMATION */}

                  <div>
                    <h2
                      style={{
                        fontSize: '20px',
                        margin: '0 0 6px',
                      }}
                    >
                      {job.title || 'Job Opportunity'}
                    </h2>

                    <p className="dashboard-muted">
                      {job.company ||
                        'Company not specified'}
                    </p>
                  </div>

                  <div className="profile-checklist">

                    <div>
                      <span>Location</span>
                      <strong>
                        {job.location ||
                          'Not specified'}
                      </strong>
                    </div>

                    <div>
                      <span>Job Type</span>
                      <strong>
                        {getJobType(job) ||
                          'Not specified'}
                      </strong>
                    </div>

                    {job.category && (
                      <div>
                        <span>Category</span>
                        <strong>
                          {job.category}
                        </strong>
                      </div>
                    )}

                    {job.salary && (
                      <div>
                        <span>Salary</span>
                        <strong>{job.salary}</strong>
                      </div>
                    )}

                  </div>

                  {/* JOB DESCRIPTION */}

                  {job.description && (
                    <p
                      className="dashboard-muted"
                      style={{
                        lineHeight: 1.6,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {String(job.description)
                        .length > 150
                        ? String(job.description)
                            .slice(0, 150) + '...'
                        : job.description}
                    </p>
                  )}

                  {/* REQUIRED SKILLS */}

                  {skills.length > 0 && (
                    <div>
                      <strong
                        style={{ fontSize: '13px' }}
                      >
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
                        {skills.slice(0, 6).map(
                          (skill, index) => (
                            <span
                              key={`${skill}-${index}`}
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
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {postedDate && (
                    <small
                      className="dashboard-muted"
                    >
                      Posted {postedDate}
                    </small>
                  )}

                  {/* JOB ACTIONS */}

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
                      to={`/jobs/${job.id}?source=recruiter`}
                      className="dashboard-secondary-btn"
                    >
                      View Details
                    </Link>

                    {currentUser?.accountType ===
                      'candidate' && (
                      <Link
                        to={`/apply/${job.id}?source=recruiter`}
                        className="dashboard-primary-btn"
                      >
                        Apply Now
                      </Link>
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

            <div
              style={{
                fontSize: '38px',
                marginBottom: '12px',
              }}
            >
              🔍
            </div>

            <h3>
              {hasFilters
                ? 'No matching jobs found'
                : 'No active jobs available'}
            </h3>

            <p className="dashboard-muted">
              {hasFilters
                ? 'Try a different keyword or clear your filters.'
                : 'New opportunities will appear here when recruiters publish job listings.'}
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

            {!hasFilters &&
              currentUser?.accountType ===
                'recruiter' && (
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
