
import { Link } from 'react-router-dom'

const SESSION_KEY = 'hireai_current_user'

function getCurrentUser() {
  try {
    const savedUser =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY)

    if (!savedUser) return null

    const user = JSON.parse(savedUser)

    if (
      !user ||
      !user.id ||
      !user.email ||
      !['candidate', 'recruiter'].includes(
        user.accountType
      )
    ) {
      return null
    }

    return user
  } catch {
    return null
  }
}

const RECRUITER_ROUTES = [
  '/post-job',
  '/manage-jobs',
  '/review-applicants',
  '/schedule-interview',
  '/interviews',
  '/recruiter-dashboard',
]

const CANDIDATE_ROUTES = [
  '/candidate-dashboard',
  '/my-profile',
]

function resolvePath(path) {
  const user = getCurrentUser()

  const publicRoutes = [
    '/',
    '/login',
    '/register',
    '/platform-features',
  ]

  if (!user) {
    return publicRoutes.includes(path)
      ? path
      : '/login'
  }

  const dashboard =
    user.accountType === 'recruiter'
      ? '/recruiter-dashboard'
      : '/candidate-dashboard'

  if (
    path === '/login' ||
    path === '/register'
  ) {
    return dashboard
  }

  if (
    RECRUITER_ROUTES.includes(path) &&
    user.accountType !== 'recruiter'
  ) {
    return dashboard
  }

  if (
    CANDIDATE_ROUTES.includes(path) &&
    user.accountType !== 'candidate'
  ) {
    return dashboard
  }

  return path
}

function Primary({
  children,
  to = '/register',
}) {
  return (
    <Link
      className="hs-btn hs-btn-pink"
      to={resolvePath(to)}
    >
      {children}{' '}
      <span aria-hidden="true">{'\u2192'}</span>
    </Link>
  )
}

function Secondary({
  children,
  to = '/jobs',
}) {
  return (
    <Link
      className="hs-btn hs-btn-outline"
      to={resolvePath(to)}
    >
      {children}
    </Link>
  )
}

/* =================================
   HIRING WORKFLOW VISUAL
================================= */

export function HiringVisual() {
  return (
    <div
      className="hs-orbit"
      aria-label="Illustrative job posting workflow"
    >
      <div className="hs-orbit-ring hs-orbit-ring-one" />
      <div className="hs-orbit-ring hs-orbit-ring-two" />

      <div className="hs-orbit-card hs-orbit-main">
        <span className="hs-job-icon">H</span>

        <div>
          <strong>Frontend Engineer</strong>
          <small>Sample job listing · Remote</small>
        </div>

        <div className="hs-job-tags">
          <span>FULL TIME</span>
          <span>REACT</span>
          <span>REMOTE</span>
        </div>
      </div>

      <div className="hs-orbit-card hs-orbit-note hs-orbit-a">
        ✦ Job posted
      </div>

      <div className="hs-orbit-card hs-orbit-note hs-orbit-b">
        ◎ Candidates apply
      </div>

      <div className="hs-orbit-card hs-orbit-note hs-orbit-c">
        ✓ Review applications
      </div>

      <div className="hs-orbit-card hs-orbit-note hs-orbit-d">
        ↗ Schedule interviews
      </div>
    </div>
  )
}

/* =================================
   GLOBAL HIRING VISUAL
================================= */

export function GlobeVisual() {
  return (
    <div className="hs-globe-panel">
      <div className="hs-globe-top">
        <strong>Work without borders</strong>
        <span>GLOBAL HIRING</span>
      </div>

      <div className="hs-globe">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="hs-region-tags">
        <span>North America</span>
        <span>Europe</span>
        <span>Asia</span>
        <span>Remote</span>
      </div>
    </div>
  )
}

/* =================================
   SHOWCASE SECTION
================================= */

export function Showcase() {
  const user = getCurrentUser()
  const isCandidate =
    user?.accountType === 'candidate'

  return (
    <section className="hs-section hs-showcase">
      <div className="hs-two-col">

        <div>
          <p className="hs-kicker">
            A SIMPLER HIRING WORKFLOW
          </p>

          <h2>
            Post a job.
            <br />
            <em>Find the right</em>
            <br />
            people.
          </h2>

          <p>
            Publish openings, manage applicants,
            and coordinate interviews in one place.
            HireSense brings the recruitment
            workflow together.
          </p>

          <div className="hs-actions">
            <Primary
              to={isCandidate ? '/jobs' : '/post-job'}
            >
              {isCandidate
                ? 'Explore jobs'
                : 'Post a job'}
            </Primary>

            <Secondary to="/platform-features">
              Explore platform
            </Secondary>
          </div>

          <div className="hs-checks">
            <span>✓ Job listings</span>
            <span>✓ Applicant tracking</span>
            <span>✓ Interview scheduling</span>
          </div>
        </div>

        <HiringVisual />

      </div>
    </section>
  )
}

/* =================================
   GLOBAL SECTION
================================= */

export function GlobalSection() {
  const user = getCurrentUser()
  const isCandidate =
    user?.accountType === 'candidate'

  return (
    <section className="hs-global">
      <div className="hs-two-col">

        <div>
          <p className="hs-kicker">
            BUILT FOR FLEXIBLE TEAMS
          </p>

          <h2>
            Go global. Or
            <br />
            local. <em>You pick.</em>
          </h2>

          <p>
            List remote, hybrid or on-site
            opportunities. Help candidates discover
            roles that fit their location and
            preferences.
          </p>

          <Primary
            to={isCandidate ? '/jobs' : '/post-job'}
          >
            {isCandidate
              ? 'Find opportunities'
              : 'Start hiring'}
          </Primary>
        </div>

        <GlobeVisual />

      </div>
    </section>
  )
}

/* =================================
   PLATFORM FEATURES
================================= */

export function HiringPlans() {
  const plans = [
    {
      title: 'Job posting',
      tag: 'CORE WORKFLOW',
      desc: 'Create listings and manage applications.',
      items: [
        'Create and edit jobs',
        'Review applicants',
        'Manage hiring status',
      ],
      to: '/post-job',
    },
    {
      title: 'Candidate screening',
      tag: 'WORKFLOW',
      desc: 'Review candidate profiles and CV details.',
      items: [
        'View applications',
        'Shortlist candidates',
        'Track interview stages',
      ],
      to: '/review-applicants',
    },
    {
      title: 'AI assistance',
      tag: 'AI-POWERED SCREENING',
      desc: 'AI-powered CV parsing and job matching to support recruitment decisions.',
      items: [
        'Automated CV skill extraction',
        'AI-based job match scoring',
        'Skill-gap analysis',
      ],
      to: '/platform-features',
      planned: false,
    },
  ]

  return (
    <section
      className="hs-section hs-plans"
      id="features"
    >
      <div className="hs-center">
        <p className="hs-kicker">
          OUR PLATFORM
        </p>

        <h2>
          Start with the essentials.
          <br />
          <em>Grow with intelligence.</em>
        </h2>

        <p>
          Explore the tools behind a smoother
          recruitment process.
        </p>
      </div>

      <div className="hs-plan-grid">
        {plans.map((plan, index) => (
          <article
            className={
              'hs-plan ' +
              (index === 1
                ? 'hs-plan-featured'
                : '')
            }
            key={plan.title}
          >
            <span className="hs-plan-tag">
              {plan.tag}
            </span>

            <h3>{plan.title}</h3>

            <p>{plan.desc}</p>

            <ul>
              {plan.items.map((item) => (
                <li key={item}>
                  <span>
                    {plan.planned ? '○' : '✓'}
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            {plan.planned ? (
              <span className="hs-plan-tag">
                Coming soon
              </span>
            ) : (
              <Primary to={plan.to}>
                Explore feature
              </Primary>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

/* =================================
   SAMPLE WORKSPACE PREVIEW
================================= */

export function CandidatePreview() {
  const sampleProfiles = [
    {
      initials: 'SJ',
      name: 'Sarah Johnson',
      position: 'Frontend Developer',
    },
    {
      initials: 'MC',
      name: 'Michael Chen',
      position: 'Backend Engineer',
    },
    {
      initials: 'ED',
      name: 'Emily Davis',
      position: 'Product Designer',
    },
  ]

  return (
    <div
      className="hs-preview"
      aria-label="Sample recruitment workspace"
    >
      <div className="hs-preview-top">
        <strong>HireSense / Workspace</strong>
        <span>DEMO PREVIEW</span>
      </div>

      <div className="hs-preview-body">
        <aside>
          <span>Overview</span>
          <span>Applicants</span>
          <span>Interviews</span>
          <span>Jobs</span>
        </aside>

        <div className="hs-preview-list">
          {sampleProfiles.map((profile) => (
            <div
              className="hs-preview-row"
              key={profile.initials}
            >
              <div className="hs-preview-avatar">
                {profile.initials}
              </div>

              <div>
                <strong>{profile.name}</strong>

                <small>
                  {profile.position} · Sample profile
                </small>
              </div>

              <b>PROFILE</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* =================================
   RECRUITMENT WORKSPACE
================================= */

export function ReachSection() {
  const user = getCurrentUser()
  const isCandidate =
    user?.accountType === 'candidate'

  return (
    <section className="hs-reach">
      <div className="hs-center">

        <p className="hs-kicker">
          RECRUITMENT WORKSPACE
        </p>

        <h2>
          Reach the right candidates.
          <br />
          <em>More efficiently.</em>
        </h2>

        <p>
          Bring candidate applications, CV reviews,
          and interview progress into one focused
          workspace.
        </p>

        <div className="hs-actions hs-center-actions">
          <Primary
            to={
              isCandidate
                ? '/candidate-dashboard'
                : '/review-applicants'
            }
          >
            {isCandidate
              ? 'My applications'
              : 'Review applicants'}
          </Primary>

          <Secondary to="/platform-features">
            See how it works
          </Secondary>
        </div>

      </div>

      <CandidatePreview />
    </section>
  )
}

/* =================================
   FOOTER
================================= */

export function SiteFooter() {
  const user = getCurrentUser()

  const dashboard =
    user?.accountType === 'recruiter'
      ? '/recruiter-dashboard'
      : '/candidate-dashboard'

  return (
    <footer className="hs-footer">
      <div className="hs-footer-grid">

        <div>
          <Link
            to="/"
            className="hs-footer-logo"
          >
            HireSense<span>:</span>
          </Link>

          <p>
            A recruitment and CV screening platform
            connecting candidates and companies
            through a simpler hiring experience.
          </p>
        </div>

        <div>
          <h4>PLATFORM</h4>

          <Link to="/">Home</Link>

          <Link to="/platform-features">
            Features
          </Link>

          <Link to={resolvePath('/jobs')}>
            Browse jobs
          </Link>
        </div>

        <div>
          <h4>ACCOUNT</h4>

          {user ? (
            <Link to={dashboard}>
              My dashboard
            </Link>
          ) : (
            <>
              <Link to="/login">
                Log in
              </Link>

              <Link to="/register">
                Create account
              </Link>
            </>
          )}
        </div>

        <div>
          <h4>ABOUT HIRESENSE</h4>

          <p>
            AI-Based Recruitment and
            CV Screening System
          </p>

          <p>
            Software Engineering Project
          </p>
        </div>

      </div>

      <div className="hs-footer-bottom">
        © {new Date().getFullYear()} HireSense ·
        Academic software project ·
        Preview features may require backend integration
      </div>
    </footer>
  )
}

/* =================================
   CALL TO ACTION
================================= */

export function DarkCTA({ candidate = false }) {
  const user = getCurrentUser()

  const isCandidate = user
    ? user.accountType === 'candidate'
    : candidate

  const dashboard =
    user?.accountType === 'recruiter'
      ? '/recruiter-dashboard'
      : '/candidate-dashboard'

  return (
    <section className="hs-dark-cta">

      <h2>
        {isCandidate
          ? 'Your next opportunity'
          : 'Build your team'}

        <br />

        <em>
          {isCandidate
            ? 'starts here.'
            : 'with HireSense.'}
        </em>
      </h2>

      <p>
        {isCandidate
          ? 'Discover roles and track your applications in one place.'
          : 'Bring job posting, candidate review, and interview scheduling together.'}
      </p>

      <div className="hs-actions hs-center-actions">

        <Primary
          to={user ? dashboard : '/register'}
        >
          {user
            ? 'Go to dashboard'
            : 'Get started'}
        </Primary>

        <Secondary
          to={
            isCandidate
              ? '/jobs'
              : '/platform-features'
          }
        >
          {isCandidate
            ? 'Explore jobs'
            : 'Explore platform'}
        </Secondary>

      </div>
    </section>
  )
}

/* =================================
   MARKETING PAGES
================================= */

export default function MarketingPage({
  type = 'overview',
}) {
  if (type === 'post') {
    return (
      <main className="hs-marketing">

        <section className="hs-intro">
          <p className="hs-kicker">
            JOB POSTING
          </p>

          <h1>
            Post jobs with ease.
            <br />
            <em>Find people who fit.</em>
          </h1>

          <p>
            Publish opportunities, manage applicants
            and move hiring forward.
          </p>
        </section>

        <Showcase />
        <GlobalSection />
        <HiringPlans />
        <DarkCTA />
        <SiteFooter />

      </main>
    )
  }

  if (type === 'reach') {
    return (
      <main className="hs-marketing">
        <ReachSection />
        <Showcase />
        <DarkCTA />
        <SiteFooter />
      </main>
    )
  }

  if (type === 'customers') {
    return (
      <main className="hs-marketing">

        <section className="hs-intro">
          <p className="hs-kicker">
            BUILT FOR PEOPLE
          </p>

          <h1>
            Better hiring.
            <br />
            <em>Better experiences.</em>
          </h1>

          <p>
            For candidates looking for the next
            step and recruiters building their teams.
          </p>
        </section>

        <Showcase />
        <DarkCTA candidate />
        <SiteFooter />

      </main>
    )
  }

  return (
    <main className="hs-marketing">

      <section className="hs-intro">
        <p className="hs-kicker">
          PLATFORM OVERVIEW
        </p>

        <h1>
          Everything in one place.
          <br />
          <em>Hiring made simpler.</em>
        </h1>

        <p>
          Discover the essential tools for candidates
          and recruiting teams.
        </p>
      </section>

      <HiringPlans />
      <GlobalSection />
      <ReachSection />
      <DarkCTA />
      <SiteFooter />

    </main>
  )
}
