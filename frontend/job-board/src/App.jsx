import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from './api'

function Icon({ name, size = 20 }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    location: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    moon: <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/></>,
    briefcase: <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    close: <path d="M18 6 6 18M6 6l12 12"/>,
    menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
    building: <><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3"/></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function formatSalary(salary) {
  if (!salary || (!salary.min && !salary.max)) return 'Salary not listed'
  const currency = salary.currency || 'NGN'
  const format = (value) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value)
  }
  if (!salary.min) return `Up to ${format(salary.max)}`
  if (!salary.max) return `From ${format(salary.min)}`
  return `${format(salary.min)} - ${format(salary.max)}`
}

function timeAgo(date) {
  if (!date) return 'Recently'
  const days = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000))
  if (days === 0) return 'Today'
  if (days === 1) return '1 day ago'
  return `${days} days ago`
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')
  const [jobs, setJobs] = useState([])
  const [companies, setCompanies] = useState([])
  const [jobsLoading, setJobsLoading] = useState(true)
  const [companiesLoading, setCompaniesLoading] = useState(true)
  const [jobsError, setJobsError] = useState('')
  const [companiesError, setCompaniesError] = useState('')
  const [jobsRetry, setJobsRetry] = useState(0)
  const [companiesRetry, setCompaniesRetry] = useState(0)
  const [showAllCompanies, setShowAllCompanies] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [location, setLocation] = useState('')
  const [category, setCategory] = useState('All roles')
  const [companyFilter, setCompanyFilter] = useState('')
  const [selectedJob, setSelectedJob] = useState(null)
  const [pendingApplicationJob, setPendingApplicationJob] = useState(null)
  const [authMode, setAuthMode] = useState(null)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [notice, setNotice] = useState('')
  const [dashboardOpen, setDashboardOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')) } catch { return null }
  })
  const syncUser = useCallback((nextUser) => {
    setUser(nextUser)
    localStorage.setItem('user', JSON.stringify(nextUser))
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    let active = true
    apiRequest('/auth/me')
      .then(({ user: currentUser }) => {
        if (!active) return
        setUser(currentUser)
        localStorage.setItem('user', JSON.stringify(currentUser))
      })
      .catch((error) => {
        if (error.status === 401 && active) {
          setUser(null)
          localStorage.removeItem('user')
          localStorage.removeItem('token')
        }
      })

    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      setJobsLoading(true)
      setJobsError('')
      try {
        const query = new URLSearchParams()
        if (keyword.trim()) query.set('search', keyword.trim())
        if (location.trim()) query.set('location', location.trim())
        if (category !== 'All roles') query.set('category', category)
        const suffix = query.size ? `?${query}` : ''
        const path = companyFilter
          ? `/companies/${encodeURIComponent(companyFilter)}/jobs`
          : `/jobs${suffix}`
        const data = await apiRequest(path)
        if (active) setJobs(data.jobs || [])
      } catch (error) {
        if (active) setJobsError(error.message)
      } finally {
        if (active) setJobsLoading(false)
      }
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [keyword, location, category, companyFilter, jobsRetry])

  useEffect(() => {
    let active = true
    apiRequest('/companies')
      .then((data) => {
        if (active) setCompanies(data.companies || [])
      })
      .catch((error) => {
        if (active) setCompaniesError(error.message)
      })
      .finally(() => {
        if (active) setCompaniesLoading(false)
      })

    return () => { active = false }
  }, [companiesRetry])

  const featuredJob = jobs[0]

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    setMobileMenu(false)
  }

  const applyToJob = async (coverLetter, cvUrl) => {
    if (!user) {
      setPendingApplicationJob(selectedJob)
      setSelectedJob(null)
      setAuthMode('signin')
      return
    }
    if (user.role !== 'candidate') {
      setNotice('Only candidate accounts can apply for jobs.')
      return
    }
    try {
      const profileData = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: { cv: cvUrl },
      })
      setUser(profileData.user)
      localStorage.setItem('user', JSON.stringify(profileData.user))
      await apiRequest(`/jobs/${selectedJob._id}/apply`, {
        method: 'POST',
        body: { coverLetter },
      })
      setNotice('Your application has been submitted.')
      setSelectedJob(null)
    } catch (error) {
      setNotice(error.message)
    }
  }

  const signOut = async () => {
    setSigningOut(true)
    let signOutError = ''
    try {
      await apiRequest('/auth/signout', { method: 'POST' })
    } catch (error) {
      signOutError = error.message
    } finally {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      setUser(null)
      setDashboardOpen(false)
      setSigningOut(false)
      setNotice(signOutError
        ? `Local session cleared, but the server sign-out request failed: ${signOutError}`
        : 'You have been signed out.')
    }
  }

  const handleAuthSuccess = (nextUser) => {
    setUser(nextUser)
    localStorage.setItem('user', JSON.stringify(nextUser))
    setAuthMode(null)
    if (nextUser.role === 'company') {
      setDashboardOpen(true)
    } else if (nextUser.role === 'candidate' && pendingApplicationJob) {
      setSelectedJob(pendingApplicationJob)
      setPendingApplicationJob(null)
    } else if (nextUser.role === 'candidate') {
      setDashboardOpen(true)
    } else if (nextUser.role === 'admin') {
      setDashboardOpen(true)
    }
  }

  return (
    <div className="app-shell min-h-screen bg-canvas font-sans text-foreground">
      <header className="topbar">
        <button className="brand" onClick={() => scrollTo('home')} aria-label="Go home">
          <span className="brand-mark"><span /></span>
          <span>jobboard</span>
        </button>

        <nav className={`main-nav ${mobileMenu ? 'open' : ''}`} aria-label="Main navigation">
          {user
            ? <button onClick={() => { setDashboardOpen(true); setMobileMenu(false) }}>{user.role === 'admin' ? 'Admin dashboard' : user.role === 'company' ? 'Company dashboard' : 'My applications'}</button>
            : <button onClick={() => scrollTo('jobs')}>Find jobs</button>}
          {!user && <button onClick={() => scrollTo('companies')}>Companies</button>}
          {!user && <button onClick={() => scrollTo('insights')}>Career resources</button>}
          {!user && <div className="mobile-nav-actions"><button className="primary-button" onClick={() => { setAuthMode('signup'); setMobileMenu(false) }}>Create account</button></div>}
          {user && <div className="mobile-nav-actions"><button onClick={signOut} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button></div>}
        </nav>

        <div className="header-actions">
          <button className="theme-toggle" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
            <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
          </button>
          {user ? (
            <>
              <span className="profile-button"><span>{user.name?.[0]?.toUpperCase()}</span>{user.name}</span>
              <button className="text-button signout-button" onClick={signOut} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
            </>
          ) : (
            <>
              <button className="text-button" onClick={() => setAuthMode('signin')}>Sign in</button>
              <button className="primary-button small" onClick={() => setAuthMode('signup')}>Get started</button>
            </>
          )}
          <button className="menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Open menu">
            <Icon name={mobileMenu ? 'close' : 'menu'} />
          </button>
        </div>
      </header>

      <main>
        {user && dashboardOpen ? (
          user.role === 'admin'
            ? <AdminDashboard onBack={() => setDashboardOpen(false)} onNotice={setNotice} />
            : user.role === 'company'
              ? <CompanyDashboard user={user} onBack={() => setDashboardOpen(false)} onNotice={setNotice} />
              : <CandidateDashboard onBack={() => setDashboardOpen(false)} onNotice={setNotice} onUserUpdate={syncUser} />
        ) : (
          <>
        <section className="hero" id="home">
          <div className="hero-glow" />
          <div className="hero-copy">
            <div className="eyebrow"><span className="pulse" /> Opportunities across Nigeria</div>
            <h1>Find work that<br /><em>fits your life.</em></h1>
            <p>Discover roles from ambitious teams, explore companies you believe in, and take the next step in your career.</p>

            <form className="search-panel" onSubmit={(event) => { event.preventDefault(); scrollTo('jobs') }}>
              <label>
                <Icon name="search" size={19} />
                <span>
                  <small>What</small>
                  <input value={keyword} onChange={(event) => { setCompanyFilter(''); setKeyword(event.target.value) }} placeholder="Job title or keyword" />
                </span>
              </label>
              <label>
                <Icon name="location" size={19} />
                <span>
                  <small>Where</small>
                  <input value={location} onChange={(event) => { setCompanyFilter(''); setLocation(event.target.value) }} placeholder="Lagos or remote" />
                </span>
              </label>
              <button type="submit" className="search-button" aria-label="Search jobs"><Icon name="search" /></button>
            </form>

            <div className="popular-searches">
              <span>Popular:</span>
              {['Design', 'Engineering', 'Fintech'].map((item) => (
                <button key={item} onClick={() => { setCompanyFilter(''); setCategory(item); scrollTo('jobs') }}>{item}</button>
              ))}
            </div>
          </div>

          <div className="hero-visual" aria-label="Featured job preview">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="floating-card card-top">
              <span className="success-icon"><Icon name="check" size={16} /></span>
              <div><strong>Local opportunities</strong><small>Built around your next move</small></div>
            </div>
            <div className="featured-card">
              {featuredJob ? (
                <>
                  <div className="featured-card-head">
                      <div className="company-logo violet">{featuredJob.company?.logo ? <img src={featuredJob.company.logo} alt="" /> : featuredJob.company?.name?.[0]?.toUpperCase() || <Icon name="building" size={20} />}</div>
                    <span className="match-badge">Now hiring</span>
                  </div>
                  <small>{featuredJob.company?.name || 'Company name not listed'}</small>
                  <h3>{featuredJob.title}</h3>
                  <div className="featured-meta"><span><Icon name="location" size={14} /> {featuredJob.location || 'Location not listed'}</span><span>{featuredJob.type || 'Type not listed'}</span></div>
                  <div className="featured-footer">
                    <strong>{formatSalary(featuredJob.salary)}</strong>
                    <button aria-label={`View ${featuredJob.title}`} onClick={() => setSelectedJob(featuredJob)}><Icon name="arrow" size={18} /></button>
                  </div>
                </>
              ) : (
                <div className="featured-empty">
                  <div className="company-logo violet"><Icon name="briefcase" size={20} /></div>
                  <small>Featured opportunity</small>
                  <h3>{jobsLoading ? 'Finding your next role...' : 'Your next role starts here'}</h3>
                  <p>{jobsLoading ? 'Loading the latest jobs from the board.' : 'New openings from Nigerian employers will show here.'}</p>
                </div>
              )}
            </div>
            <div className="floating-card card-bottom">
              <span className="success-icon"><Icon name="check" size={16} /></span>
              <div><strong>Find your fit</strong><small>Explore verified employers</small></div>
            </div>
          </div>
        </section>

        <section className="trust-strip" aria-label="Trusted companies">
          <span>{companies.length ? 'EMPLOYERS ON THE BOARD' : 'LOCAL TEAMS. REAL OPPORTUNITIES.'}</span>
          <div>{companies.slice(0, 5).map((company) => <b key={company._id}>{company.name}</b>)}</div>
        </section>

        <section className="jobs-section" id="jobs">
          <div className="section-heading">
          <div><span className="section-kicker">EXPLORE OPPORTUNITIES</span><h2>{companyFilter ? `Open roles at ${companies.find((company) => company._id === companyFilter)?.name || 'this company'}` : 'Jobs worth applying to'}</h2></div>
            <div className="filter-tabs" role="tablist">
              {['All roles', 'Design', 'Engineering', 'Fintech', 'Marketing'].map((item) => (
              <button key={item} className={category === item ? 'active' : ''} onClick={() => { setCompanyFilter(''); setCategory(item) }}>{item}</button>
              ))}
            </div>
          </div>

          <div className="job-grid">
            {jobsLoading ? (
              <div className="empty-state"><Icon name="briefcase" size={28} /><h3>Loading jobs</h3><p>Getting the latest openings from the board.</p></div>
            ) : jobsError ? (
              <div className="empty-state"><Icon name="briefcase" size={28} /><h3>Jobs are temporarily unavailable</h3><p>{jobsError}</p><button className="primary-button" onClick={() => setJobsRetry((retry) => retry + 1)}>Try again</button></div>
            ) : jobs.length ? jobs.map((job) => (
              <article className="job-card" key={job._id}>
                <div className="job-card-top">
                  <div className={`company-logo ${job.category === 'Design' ? 'violet' : job.category === 'Marketing' ? 'orange' : 'green'}`}>{job.company?.name?.[0]?.toUpperCase() || <Icon name="building" size={20} />}</div>
                  <button className="bookmark" aria-label={`Save ${job.title}`}><Icon name="bookmark" size={18} /></button>
                </div>
                <div className="job-company">{job.company?.name || 'Company name not listed'} {job.company?.isVerified && <span className="verified"><Icon name="check" size={10} /></span>}</div>
                <h3>{job.title}</h3>
                <div className="job-meta"><span><Icon name="location" size={14} /> {job.location || 'Location not listed'}</span><span>{job.type || 'Type not listed'}</span></div>
                <div className="job-skills">{job.skills?.slice(0, 3).map((skill) => <span key={skill}>{skill}</span>)}</div>
                <div className="job-card-footer">
                  <div><strong>{formatSalary(job.salary)}</strong><small>{timeAgo(job.createdAt)}</small></div>
                  <button onClick={() => setSelectedJob(job)}>View role <Icon name="arrow" size={15} /></button>
                </div>
              </article>
            )) : (
              <div className="empty-state"><Icon name="briefcase" size={28} /><h3>No matching jobs</h3><p>Try changing your search or filters.</p><button className="primary-button" onClick={() => { setKeyword(''); setLocation(''); setCategory('All roles'); setCompanyFilter('') }}>Clear filters</button></div>
            )}
          </div>
        </section>

        <section className="companies-section" id="companies">
          <div className="section-heading">
            <div><span className="section-kicker">TOP EMPLOYERS</span><h2>Companies hiring now</h2></div>
            {companies.length > 4 && <button className="outline-button" onClick={() => setShowAllCompanies(!showAllCompanies)}>{showAllCompanies ? 'Show fewer' : 'View all companies'} <Icon name="arrow" size={16} /></button>}
          </div>
          <div className="company-grid">
            {companiesLoading ? (
              <div className="empty-state"><Icon name="building" size={28} /><h3>Loading companies</h3><p>Fetching verified employers.</p></div>
            ) : companiesError ? (
              <div className="empty-state"><Icon name="building" size={28} /><h3>Companies are temporarily unavailable</h3><p>{companiesError}</p><button className="primary-button" onClick={() => setCompaniesRetry((retry) => retry + 1)}>Try again</button></div>
            ) : companies.length ? companies.slice(0, showAllCompanies ? companies.length : 4).map((company, index) => (
              <article className="company-card" key={company._id}>
                <div className={`company-logo large ${['violet', 'green', 'orange', 'blue'][index % 4]}`}>{company.logo ? <img src={company.logo} alt="" /> : company.name?.[0]?.toUpperCase()}</div>
                <h3>{company.name}</h3>
                <p>{[company.industry, company.location].filter(Boolean).join(' · ') || 'Verified employer'}</p>
                <div className="company-card-footer"><span>{company.isVerified ? 'Verified employer' : 'Employer'}</span><button aria-label={`Find jobs at ${company.name}`} onClick={() => { setKeyword(''); setLocation(''); setCategory('All roles'); setCompanyFilter(company._id); scrollTo('jobs') }}><Icon name="arrow" size={16} /></button></div>
              </article>
            )) : <div className="empty-state"><Icon name="building" size={28} /><h3>No verified companies yet</h3><p>Verified employer profiles will appear here once they join the board.</p></div>}
          </div>
        </section>

        <section className="insights-section" id="insights">
          <div className="insight-card">
            <div>
              <span className="section-kicker">CAREER INSIGHTS</span>
              <h2>Make your next move with confidence.</h2>
              <p>Practical guides, market insights, and tools to help you find work that matches where you want to go.</p>
              <button className="primary-button">Explore resources <Icon name="arrow" size={16} /></button>
            </div>
            <div className="insight-stat"><strong>68%</strong><span>of candidates find a better role within 3 months</span></div>
          </div>
        </section>
          </>
        )}
      </main>

      <footer>
        <button className="brand footer-brand" onClick={() => scrollTo('home')}><span className="brand-mark"><span /></span><span>jobboard</span></button>
        <p>Build a career you believe in.</p>
        <div><button>Privacy</button><button>Terms</button><button>Contact</button></div>
      </footer>

      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><Icon name="close" size={16} /></button></div>}
      {selectedJob && <JobModal job={selectedJob} initialCv={user?.cv || ''} onClose={() => setSelectedJob(null)} onApply={applyToJob} />}
      {authMode && <AuthModal mode={authMode} setMode={setAuthMode} onClose={() => setAuthMode(null)} onSuccess={handleAuthSuccess} />}
    </div>
  )
}

function ApplicationStatus({ status }) {
  const labels = {
    pending: 'Submitted',
    reviewing: 'In review',
    accepted: 'Accepted',
    rejected: 'Not selected',
  }
  return <span className={`application-status status-${status}`}>{labels[status] || status}</span>
}

function CandidateDashboard({ onBack, onNotice, onUserUpdate }) {
  const [applications, setApplications] = useState([])
  const [cvUrl, setCvUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [withdrawingId, setWithdrawingId] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [savingCv, setSavingCv] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/jobs/applications/me'),
      apiRequest('/auth/me'),
    ])
      .then(([applicationData, profileData]) => {
        if (!active) return
        setApplications(applicationData.applications || [])
        setCvUrl(profileData.user.cv || '')
        onUserUpdate(profileData.user)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [retry, onUserUpdate])

  const saveCv = async (event) => {
    event.preventDefault()
    setSavingCv(true)
    try {
      const data = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: { cv: cvUrl },
      })
      setCvUrl(data.user.cv || '')
      onUserUpdate(data.user)
      onNotice(data.user.cv ? 'Your CV link has been saved.' : 'Your CV link has been removed.')
    } catch (requestError) {
      onNotice(requestError.message)
    } finally {
      setSavingCv(false)
    }
  }

  const withdraw = async (application) => {
    if (!application.job?._id) return
    setWithdrawingId(application._id)
    try {
      await apiRequest(`/jobs/applications/${application.job._id}/withdraw`, { method: 'DELETE' })
      setApplications((current) => current.filter((item) => item._id !== application._id))
      onNotice('Application withdrawn.')
    } catch (requestError) {
      onNotice(requestError.message)
    } finally {
      setWithdrawingId('')
    }
  }

  const filteredApplications = statusFilter === 'all'
    ? applications
    : applications.filter((application) => application.status === statusFilter)

  return (
    <section className="dashboard-section application-dashboard">
      <div className="dashboard-header">
        <div>
          <button className="dashboard-back" onClick={onBack}>← Back to jobs</button>
          <span className="section-kicker">YOUR CAREER SPACE</span>
          <h1>My applications</h1>
          <p>Keep track of every opportunity and see when employers update your application.</p>
        </div>
        <div className="application-summary"><strong>{applications.length}</strong><span>applications</span></div>
      </div>

      <div className="application-toolbar">
        <div className="application-filters" aria-label="Filter applications">
          {[['all', 'All'], ['pending', 'Submitted'], ['reviewing', 'In review'], ['accepted', 'Accepted'], ['rejected', 'Not selected']].map(([value, label]) => (
            <button key={value} className={statusFilter === value ? 'active' : ''} onClick={() => setStatusFilter(value)}>{label}</button>
          ))}
        </div>
      </div>

      <form className="dashboard-panel candidate-cv-panel" onSubmit={saveCv}>
        <div className="candidate-cv-copy">
          <div className="empty-illustration"><Icon name="briefcase" size={23} /></div>
          <div><span className="section-kicker">YOUR APPLICATION PROFILE</span><h2>CV / résumé link</h2><p>Save a shareable link to your CV so it can be included with your job applications. Use a public or link-accessible PDF URL.</p></div>
        </div>
        <div className="candidate-cv-form">
          <input type="url" disabled={loading || savingCv} value={cvUrl} onChange={(event) => setCvUrl(event.target.value)} placeholder="https://drive.google.com/... or https://..." aria-label="CV URL" />
          <button className="primary-button" disabled={savingCv}>{savingCv ? 'Saving…' : 'Save CV link'}</button>
          {cvUrl && <button className="outline-button" type="button" disabled={loading || savingCv} onClick={() => setCvUrl('')}>Remove link</button>}
        </div>
        {safeHttpUrl(cvUrl) && <a className="candidate-cv-preview" href={safeHttpUrl(cvUrl)} target="_blank" rel="noopener noreferrer">Open current CV in a new tab ↗</a>}
      </form>

      {loading ? (
        <div className="dashboard-panel dashboard-loading"><Icon name="briefcase" size={28} /><h2>Loading your applications</h2><p>Fetching your latest application updates.</p></div>
      ) : error ? (
        <div className="dashboard-panel dashboard-error" role="alert">{error}<button onClick={() => { setError(''); setLoading(true); setRetry((value) => value + 1) }}>Retry</button></div>
      ) : filteredApplications.length ? (
        <div className="candidate-applications">
          {filteredApplications.map((application) => {
            const job = application.job
            return (
              <article className="application-card" key={application._id}>
                <div className="application-company-logo">{job?.company?.logo ? <img src={job.company.logo} alt="" /> : job?.company?.name?.[0]?.toUpperCase() || <Icon name="building" size={21} />}</div>
                <div className="application-main">
                  <div className="application-title-row"><div><h2>{job?.title || 'Job listing no longer available'}</h2><p>{job?.company?.name || 'Company name unavailable'}</p></div><ApplicationStatus status={application.status} /></div>
                  <div className="application-meta">
                    {job?.location && <span><Icon name="location" size={14} />{job.location}</span>}
                    {job?.type && <span>{job.type}</span>}
                    <span>Applied {application.createdAt?.slice(0, 10) || 'recently'}</span>
                  </div>
                  {application.coverLetter && <p className="application-letter">{application.coverLetter}</p>}
                </div>
                {job?._id && (
                  <button className="danger-button withdraw-button" disabled={withdrawingId === application._id} onClick={() => withdraw(application)}>
                    {withdrawingId === application._id ? 'Withdrawing…' : 'Withdraw'}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="dashboard-panel application-empty">
          <div className="empty-illustration"><Icon name="briefcase" size={28} /></div>
          <h2>{applications.length ? 'No applications in this stage' : 'Your next opportunity starts here'}</h2>
          <p>{applications.length ? 'Choose another status filter to see more applications.' : 'When you apply for a role, it will appear here with status updates from the employer.'}</p>
          {!applications.length && <button className="primary-button" onClick={onBack}>Explore open jobs <Icon name="arrow" size={16} /></button>}
        </div>
      )}
    </section>
  )
}

function AdminDashboard({ onBack, onNotice }) {
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [approvingId, setApprovingId] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/companies/admin/unverified')
      .then((data) => {
        if (active) setCompanies(data.companies || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [retry])

  const approveCompany = async (company) => {
    setApprovingId(company._id)
    try {
      const data = await apiRequest(`/companies/${company._id}/verify`, { method: 'PATCH' })
      setCompanies((current) => current.filter((item) => item._id !== company._id))
      onNotice(`${data.company.name} is approved and can now publish jobs.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setApprovingId('')
    }
  }

  const retryLoad = () => {
    setError('')
    setLoading(true)
    setRetry((value) => value + 1)
  }

  return (
    <section className="dashboard-section">
      <div className="dashboard-header">
        <div>
          <button className="dashboard-back" onClick={onBack}>← Back to job board</button>
          <span className="section-kicker">PLATFORM ADMINISTRATION</span>
          <h1>Admin dashboard</h1>
          <p>Review company profiles and approve employers to publish jobs.</p>
        </div>
        <span className="company-status pending">{companies.length} pending</span>
      </div>

      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <div><span className="section-kicker">EMPLOYER VERIFICATION</span><h2>Companies awaiting approval</h2><p>Approving a company unlocks job publishing for its account.</p></div>
        </div>
        {loading ? (
          <div className="dashboard-loading"><Icon name="building" size={28} /><h2>Loading pending companies</h2><p>Fetching employer profiles for review.</p></div>
        ) : error ? (
          <div className="dashboard-error" role="alert">{error}<button onClick={retryLoad}>Retry</button></div>
        ) : companies.length ? (
          <div className="managed-jobs">
            {companies.map((company) => (
              <article className="managed-job approval-company" key={company._id}>
                <div className="company-logo large violet">{company.logo ? <img src={company.logo} alt="" /> : company.name?.[0]?.toUpperCase()}</div>
                <div className="approval-company-details">
                  <h3>{company.name}</h3>
                  <p>{[company.industry, company.location].filter(Boolean).join(' · ') || 'Company details not provided'}</p>
                  <p>{company.owner?.name || 'Unknown owner'}{company.owner?.email ? ` · ${company.owner.email}` : ''}</p>
                  {company.website && <a href={company.website} target="_blank" rel="noreferrer">{company.website}</a>}
                  {company.description && <p>{company.description}</p>}
                </div>
                <button className="primary-button approve-button" disabled={approvingId === company._id} onClick={() => approveCompany(company)}>
                  {approvingId === company._id ? 'Approving…' : 'Approve company'}
                  <Icon name="check" size={16} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty"><Icon name="check" size={24} /><p>All caught up. No companies are waiting for approval.</p></div>
        )}
      </section>
    </section>
  )
}

function CompanyDashboard({ user, onBack, onNotice }) {
  const [company, setCompany] = useState(null)
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [savingCompany, setSavingCompany] = useState(false)
  const [savingJob, setSavingJob] = useState(false)
  const [selectedApplicantsJob, setSelectedApplicantsJob] = useState(null)
  const [applicants, setApplicants] = useState([])
  const [applicantsLoading, setApplicantsLoading] = useState(false)
  const [applicantsError, setApplicantsError] = useState('')
  const [updatingApplicationId, setUpdatingApplicationId] = useState('')
  const [profile, setProfile] = useState({
    name: '',
    industry: '',
    location: '',
    website: '',
    description: '',
  })
  const [jobForm, setJobForm] = useState({
    title: '',
    description: '',
    location: '',
    type: 'full-time',
    category: '',
    experienceLevel: 'mid',
    skills: '',
    minSalary: '',
    maxSalary: '',
    deadline: '',
  })

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/companies/me').catch((error) => {
        if (error.status === 404) return { company: null }
        throw error
      }),
      apiRequest('/jobs/me'),
    ])
      .then(([companyData, jobsData]) => {
        if (!active) return
        const currentCompany = companyData.company || null
        setCompany(currentCompany)
        setJobs(jobsData.jobs || [])
        if (currentCompany) {
          setProfile({
            name: currentCompany.name || '',
            industry: currentCompany.industry || '',
            location: currentCompany.location || '',
            website: currentCompany.website || '',
            description: currentCompany.description || '',
          })
        }
      })
      .catch((error) => {
        if (active) setLoadError(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [refreshKey])

  const submitCompany = async (event) => {
    event.preventDefault()
    setSavingCompany(true)
    try {
      const data = await apiRequest('/companies', { method: 'POST', body: profile })
      setCompany(data.company)
      onNotice('Company profile created. It is now awaiting admin verification.')
    } catch (error) {
      onNotice(error.message)
    } finally {
      setSavingCompany(false)
    }
  }

  const submitJob = async (event) => {
    event.preventDefault()
    setSavingJob(true)
    try {
      const skills = jobForm.skills.split(',').map((skill) => skill.trim()).filter(Boolean)
      const salary = {
        min: jobForm.minSalary ? Number(jobForm.minSalary) : 0,
        max: jobForm.maxSalary ? Number(jobForm.maxSalary) : 0,
        currency: 'NGN',
      }
      const payload = {
        title: jobForm.title,
        description: jobForm.description,
        location: jobForm.location,
        type: jobForm.type,
        category: jobForm.category,
        experienceLevel: jobForm.experienceLevel,
        skills,
        salary,
        ...(jobForm.deadline ? { deadline: jobForm.deadline } : {}),
      }
      const data = await apiRequest('/jobs', { method: 'POST', body: payload })
      setJobs((currentJobs) => [data.job, ...currentJobs])
      setJobForm({
        title: '',
        description: '',
        location: '',
        type: 'full-time',
        category: '',
        experienceLevel: 'mid',
        skills: '',
        minSalary: '',
        maxSalary: '',
        deadline: '',
      })
      onNotice(data.message)
    } catch (error) {
      onNotice(error.message)
    } finally {
      setSavingJob(false)
    }
  }

  const updateJobStatus = async (job) => {
    const action = job.isOpen ? 'close' : 'reopen'
    try {
      const data = await apiRequest(`/jobs/${job._id}/${action}`, { method: 'PATCH' })
      setJobs((currentJobs) => currentJobs.map((item) => item._id === job._id ? data.job : item))
      onNotice(data.message)
    } catch (error) {
      onNotice(error.message)
    }
  }

  const deleteJob = async (job) => {
    try {
      await apiRequest(`/jobs/${job._id}`, { method: 'DELETE' })
      setJobs((currentJobs) => currentJobs.filter((item) => item._id !== job._id))
      onNotice('Job deleted.')
    } catch (error) {
      onNotice(error.message)
    }
  }

  const loadApplicants = async (job) => {
    setSelectedApplicantsJob(job)
    setApplicants([])
    setApplicantsError('')
    setApplicantsLoading(true)
    try {
      const data = await apiRequest(`/jobs/${job._id}/applicants`)
      setApplicants(data.applications || [])
    } catch (error) {
      setApplicantsError(error.message)
    } finally {
      setApplicantsLoading(false)
    }
  }

  const changeApplicationStatus = async (application, status) => {
    setUpdatingApplicationId(application._id)
    try {
      const data = await apiRequest(`/applications/${application._id}/status`, {
        method: 'PATCH',
        body: { status },
      })
      setApplicants((current) => current.map((item) => item._id === application._id ? data.application : item))
      onNotice(data.message)
    } catch (error) {
      onNotice(error.message)
    } finally {
      setUpdatingApplicationId('')
    }
  }

  return (
    <section className="dashboard-section">
      <div className="dashboard-header">
        <div>
          <button className="dashboard-back" onClick={onBack}>← Back to job board</button>
          <span className="section-kicker">EMPLOYER WORKSPACE</span>
          <h1>Company dashboard</h1>
          <p>Welcome, {user.name}. Manage your company profile and job listings.</p>
        </div>
        {company && <span className={`company-status ${company.isVerified ? 'approved' : 'pending'}`}>{company.isVerified ? 'Verified' : 'Verification pending'}</span>}
      </div>

      {loadError && <div className="dashboard-error" role="alert">{loadError}<button onClick={() => { setLoadError(''); setLoading(true); setRefreshKey((key) => key + 1) }}>Retry</button></div>}
      {loading ? (
        <div className="dashboard-panel dashboard-loading"><Icon name="building" size={28} /><h2>Loading your workspace</h2><p>Fetching your company profile and jobs.</p></div>
      ) : (
        <>
          {!company ? (
            <section className="dashboard-panel">
              <div className="dashboard-panel-heading"><div><span className="section-kicker">GET STARTED</span><h2>Create your company profile</h2><p>Set up your employer profile before posting roles.</p></div></div>
              <form className="dashboard-form" onSubmit={submitCompany}>
                <label>Company name<input required value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} placeholder="Your registered company name" /></label>
                <label>Industry<input value={profile.industry} onChange={(event) => setProfile({ ...profile, industry: event.target.value })} placeholder="e.g. Financial services" /></label>
                <label>Location<input value={profile.location} onChange={(event) => setProfile({ ...profile, location: event.target.value })} placeholder="e.g. Lagos, Nigeria" /></label>
                <label>Website<input type="url" value={profile.website} onChange={(event) => setProfile({ ...profile, website: event.target.value })} placeholder="https://example.com" /></label>
                <label className="wide">About your company<textarea rows="4" value={profile.description} onChange={(event) => setProfile({ ...profile, description: event.target.value })} placeholder="Tell candidates what your company does" /></label>
                <div className="wide"><button className="primary-button" disabled={savingCompany}>{savingCompany ? 'Creating profile…' : 'Create company profile'} <Icon name="arrow" size={16} /></button></div>
              </form>
            </section>
          ) : (
            <>
              <section className="dashboard-panel company-overview">
                <div className="company-logo large violet">{company.logo ? <img src={company.logo} alt="" /> : company.name?.[0]?.toUpperCase()}</div>
                <div className="company-overview-copy"><span className="section-kicker">YOUR COMPANY</span><h2>{company.name}</h2><p>{[company.industry, company.location].filter(Boolean).join(' · ') || 'Add company details to help candidates learn about you.'}</p>{company.description && <p>{company.description}</p>}</div>
                <span className={`company-status ${company.isVerified ? 'approved' : 'pending'}`}>{company.isVerified ? 'Verified' : 'Verification pending'}</span>
              </section>

              {!company.isVerified && (
                <div className="verification-notice"><Icon name="briefcase" size={20} /><div><strong>Your profile is under review</strong><p>You can save job drafts now. They remain closed and are not visible to candidates until an admin verifies your company.</p></div></div>
              )}

              <section className="dashboard-panel">
                <div className="dashboard-panel-heading"><div><span className="section-kicker">NEW OPPORTUNITY</span><h2>Post a job</h2><p>Share the role details and compensation in Nigerian naira.</p></div></div>
                <form className="dashboard-form" onSubmit={submitJob}>
                  <label>Job title<input required value={jobForm.title} onChange={(event) => setJobForm({ ...jobForm, title: event.target.value })} placeholder="e.g. Product Designer" /></label>
                  <label>Category<input value={jobForm.category} onChange={(event) => setJobForm({ ...jobForm, category: event.target.value })} placeholder="e.g. Design, Engineering" /></label>
                  <label>Location<input value={jobForm.location} onChange={(event) => setJobForm({ ...jobForm, location: event.target.value })} placeholder="e.g. Abuja or Remote" /></label>
                  <label>Employment type<select value={jobForm.type} onChange={(event) => setJobForm({ ...jobForm, type: event.target.value })}><option value="full-time">Full-time</option><option value="part-time">Part-time</option><option value="remote">Remote</option><option value="contract">Contract</option><option value="internship">Internship</option></select></label>
                  <label>Experience level<select value={jobForm.experienceLevel} onChange={(event) => setJobForm({ ...jobForm, experienceLevel: event.target.value })}><option value="entry">Entry</option><option value="mid">Mid-level</option><option value="senior">Senior</option><option value="lead">Lead</option></select></label>
                  <label>Application deadline<input type="date" value={jobForm.deadline} onChange={(event) => setJobForm({ ...jobForm, deadline: event.target.value })} /></label>
                  <label>Minimum salary (NGN)<input type="number" min="0" value={jobForm.minSalary} onChange={(event) => setJobForm({ ...jobForm, minSalary: event.target.value })} placeholder="e.g. 500000" /></label>
                  <label>Maximum salary (NGN)<input type="number" min="0" value={jobForm.maxSalary} onChange={(event) => setJobForm({ ...jobForm, maxSalary: event.target.value })} placeholder="e.g. 800000" /></label>
                  <label className="wide">Job description<textarea required rows="5" value={jobForm.description} onChange={(event) => setJobForm({ ...jobForm, description: event.target.value })} placeholder="Describe the role, responsibilities and what success looks like" /></label>
                  <label className="wide">Skills <span className="field-hint">Separate skills with commas</span><input value={jobForm.skills} onChange={(event) => setJobForm({ ...jobForm, skills: event.target.value })} placeholder="React, TypeScript, Communication" /></label>
                  <div className="wide"><button className="primary-button" disabled={savingJob}>{savingJob ? 'Saving job…' : company.isVerified ? 'Publish job' : 'Save job as draft'} <Icon name="arrow" size={16} /></button></div>
                </form>
              </section>
            </>
          )}

          <section className="dashboard-panel">
            <div className="dashboard-panel-heading"><div><span className="section-kicker">YOUR LISTINGS</span><h2>Manage jobs <span className="job-count">{jobs.length}</span></h2><p>Close, reopen or remove your job listings.</p></div></div>
            {jobs.length ? (
              <div className="managed-jobs">
                {jobs.map((job) => (
                  <article className="managed-job" key={job._id}>
                    <div><h3>{job.title}</h3><p>{[job.location, job.type, formatSalary(job.salary)].filter(Boolean).join(' · ')}</p></div>
                    <span className={`job-state ${job.isOpen ? 'open' : 'closed'}`}>{job.isOpen ? 'Open' : 'Closed'}</span>
                    <div className="managed-job-actions">
                      <button className="outline-button" onClick={() => loadApplicants(job)}>Applicants{job.applicationCount ? ` (${job.applicationCount})` : ''}</button>
                      <button className="outline-button" onClick={() => updateJobStatus(job)}>{job.isOpen ? 'Close job' : 'Reopen'}</button>
                      <button className="danger-button" onClick={() => deleteJob(job)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            ) : <div className="dashboard-empty"><Icon name="briefcase" size={24} /><p>You haven’t posted any jobs yet.</p></div>}
          </section>

          {selectedApplicantsJob && (
            <section className="dashboard-panel applicants-panel">
              <div className="dashboard-panel-heading applicants-heading">
                <div><span className="section-kicker">CANDIDATE PIPELINE</span><h2>Applicants for {selectedApplicantsJob.title}</h2><p>Review candidate details and update each application status.</p></div>
                <button className="outline-button" onClick={() => setSelectedApplicantsJob(null)}>Close</button>
              </div>
              {applicantsLoading ? (
                <div className="dashboard-loading"><Icon name="briefcase" size={24} /><h2>Loading applicants</h2><p>Fetching applications for this role.</p></div>
              ) : applicantsError ? (
                <div className="dashboard-error" role="alert">{applicantsError}<button onClick={() => loadApplicants(selectedApplicantsJob)}>Retry</button></div>
              ) : applicants.length ? (
                <div className="applicant-list">
                  {applicants.map((application) => (
                    <article className="applicant-card" key={application._id}>
                      <div className="applicant-avatar">{application.candidate?.name?.[0]?.toUpperCase() || 'C'}</div>
                      <div className="applicant-content">
                        <div className="applicant-title"><div><h3>{application.candidate?.name || 'Candidate'}</h3><a href={`mailto:${application.candidate?.email}`}>{application.candidate?.email || 'Email unavailable'}</a></div><ApplicationStatus status={application.status} /></div>
                        <div className="applicant-details">
                          {application.candidate?.phone && <span>{application.candidate.phone}</span>}
                          {application.candidate?.skills?.length > 0 && <span>{application.candidate.skills.join(' · ')}</span>}
                          {safeHttpUrl(application.candidate?.cv) && <a href={safeHttpUrl(application.candidate.cv)} target="_blank" rel="noopener noreferrer">View CV ↗</a>}
                        </div>
                        {application.coverLetter && <p className="applicant-cover-letter">{application.coverLetter}</p>}
                      </div>
                      <label className="status-control">Application status
                        <select
                          value={application.status}
                          disabled={updatingApplicationId === application._id}
                          onChange={(event) => changeApplicationStatus(application, event.target.value)}
                        >
                          <option value="pending">Submitted</option>
                          <option value="reviewing">In review</option>
                          <option value="accepted">Accepted</option>
                          <option value="rejected">Not selected</option>
                        </select>
                      </label>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="dashboard-empty"><Icon name="briefcase" size={24} /><p>No applications have been submitted for this role yet.</p></div>
              )}
            </section>
          )}
        </>
      )}
    </section>
  )
}

function JobModal({ job, initialCv = '', onClose, onApply }) {
  const [coverLetter, setCoverLetter] = useState('')
  const [cvUrl, setCvUrl] = useState(initialCv)
  const [submitting, setSubmitting] = useState(false)

  const submitApplication = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    try {
      await onApply(coverLetter, cvUrl)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal job-modal" role="dialog" aria-modal="true" aria-label={job.title}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <div className="modal-company"><div className="company-logo violet">{job.company?.name?.[0]?.toUpperCase() || 'J'}</div><div><small>{job.company?.name || 'Independent company'}</small><h2>{job.title}</h2></div></div>
        <div className="job-meta modal-meta"><span><Icon name="location" size={15} /> {job.location || 'Remote'}</span><span>{job.type || 'Full-time'}</span><span>{formatSalary(job.salary)}</span></div>
        <div className="job-description"><h3>About the role</h3><p>{job.description || 'Join a collaborative team building thoughtful products used by customers around the world. You will solve meaningful problems, contribute to a strong engineering culture, and help shape the next stage of the product.'}</p><h3>What you'll bring</h3><div className="job-skills">{job.skills?.map((skill) => <span key={skill}>{skill}</span>)}</div></div>
        <form className="apply-form" onSubmit={submitApplication}>
          <label htmlFor="application-cv-url">CV / résumé link <span>(optional; candidates can manage this in My applications)</span></label>
          <input id="application-cv-url" className="cv-url-input" type="url" value={cvUrl} onChange={(event) => setCvUrl(event.target.value)} placeholder="https://... (shareable PDF link)" />
          <p className="cv-privacy-note">Make sure the link can be opened by anyone with the link. Employers will see it with your application.</p>
          <label htmlFor="application-cover-letter">Cover letter <span>(optional, up to 2,000 characters)</span></label>
          <textarea id="application-cover-letter" rows="4" maxLength="2000" value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} placeholder="Introduce yourself and share why you're interested in this role." />
          <div className="apply-form-footer"><small>{coverLetter.length}/2000</small><button className="primary-button" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit application'} <Icon name="arrow" size={16} /></button></div>
        </form>
      </section>
    </div>
  )
}

function AuthModal({ mode, setMode, onClose, onSuccess }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'candidate' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await apiRequest(`/auth/${mode}`, {
        method: 'POST',
        body: form,
      })
      localStorage.setItem('token', data.token || '')
      onSuccess(data.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal auth-modal" role="dialog" aria-modal="true" aria-label={mode === 'signin' ? 'Sign in' : 'Create account'}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <div className="auth-heading"><div className="brand-mark"><span /></div><h2>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2><p>{mode === 'signin' ? 'Sign in to manage your applications.' : 'Find roles and companies that fit you.'}</p></div>
        <form onSubmit={submit}>
          {mode === 'signup' && <label>Full name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Alex Morgan" /></label>}
          <label>Email address<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
          <label>Password<input required type="password" minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="At least 8 characters" /></label>
          {mode === 'signup' && <label>I am a<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="candidate">Job seeker</option><option value="company">Company</option></select></label>}
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button full" disabled={loading}>{loading ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'} <Icon name="arrow" size={16} /></button>
        </form>
        <p className="auth-switch">{mode === 'signin' ? 'New here?' : 'Already have an account?'} <button onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>{mode === 'signin' ? 'Create account' : 'Sign in'}</button></p>
      </section>
    </div>
  )
}

export default App
