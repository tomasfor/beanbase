import { useEffect, useMemo, useState } from 'react'
import {
  Archive,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Coffee,
  Grid2X2,
  Plus,
  Settings,
  SlidersHorizontal,
  Timer,
  Droplets,
  Scale,
  Star,
  Package,
  ArrowUpRight,
  Search,
  MoreHorizontal,
  RotateCcw,
  Check,
  X,
} from 'lucide-react'
import { coffees as initialCoffees, sessions as initialSessions } from './data'
import { dataClient, isAmplifyConfigured } from './amplify'

function parseTime(value) {
  const [minutes = 0, seconds = 0] = String(value).split(':').map(Number)
  return minutes * 60 + seconds
}

function formatSeconds(value) {
  if (!Number.isFinite(value)) return '—'
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`
}

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: Grid2X2 },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'brew', label: 'Brew', icon: Coffee },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
]

function Rating({ value, small = false }) {
  return (
    <div className={`rating ${small ? 'rating-small' : ''}`}>
      <Star size={small ? 13 : 15} fill="currentColor" />
      <span>{value}</span>
    </div>
  )
}

function App({ user, onSignOut } = {}) {
  const [page, setPage] = useState('dashboard')
  const [coffees, setCoffees] = useState(initialCoffees)
  const [sessions, setSessions] = useState(initialSessions)
  const [filter, setFilter] = useState('active')
  const [modal, setModal] = useState(null)
  const [backendError, setBackendError] = useState('')

  useEffect(() => {
    if (!isAmplifyConfigured || !dataClient) return

    let active = true
    async function loadRecords() {
      try {
        const [coffeeResult, sessionResult] = await Promise.all([
          dataClient.models.Coffee.list({ limit: 1000 }),
          dataClient.models.BrewingSession.list({ limit: 1000 }),
        ])
        const errors = [...(coffeeResult.errors ?? []), ...(sessionResult.errors ?? [])]
        if (errors.length) throw new Error(errors.map((error) => error.message).join('; '))

        const loadedCoffees = (coffeeResult.data ?? []).map((coffee) => ({
          id: coffee.id,
          name: coffee.name,
          roaster: coffee.roaster,
          origin: coffee.originCountry ?? '',
          region: coffee.originRegion ?? '',
          process: coffee.processingMethod ?? 'Unknown',
          roastLevel: coffee.roastLevel ?? 'Light',
          weight: coffee.initialWeightGrams,
          remaining: coffee.initialWeightGrams,
          price: coffee.purchasePrice ?? 0,
          currency: coffee.currency ?? 'SEK',
          status: coffee.status ?? 'active',
          notes: coffee.notes ?? '',
        }))
        const coffeeById = new Map(loadedCoffees.map((coffee) => [String(coffee.id), coffee]))
        const loadedSessions = (sessionResult.data ?? []).map((session) => ({
          id: session.id,
          coffeeId: session.coffeeId,
          coffee: coffeeById.get(String(session.coffeeId))?.name ?? 'Unknown coffee',
          method: session.brewingMethod,
          dose: session.coffeeDoseGrams,
          water: session.waterAmountGrams ?? 0,
          ratio: session.waterAmountGrams
            ? `1:${(session.waterAmountGrams / session.coffeeDoseGrams).toFixed(1)}`
            : '—',
          time: formatSeconds(session.brewTimeSeconds),
          rating: session.rating ?? 0,
          date: session.createdAt ? new Date(session.createdAt).toLocaleString() : '',
          temp: session.waterTemperatureCelsius ?? 0,
          notes: session.tastingNotes ?? '',
        }))

        if (active) {
          setCoffees(loadedCoffees.map((coffee) => ({
            ...coffee,
            remaining: Math.max(
              0,
              coffee.weight - loadedSessions
                .filter((session) => String(session.coffeeId) === String(coffee.id))
                .reduce((sum, session) => sum + session.dose, 0),
            ),
          })))
          setSessions(loadedSessions)
        }
      } catch (error) {
        if (active) setBackendError(`Could not load BeanBase data: ${error.message}`)
      }
    }

    loadRecords()
    return () => { active = false }
  }, [])

  const remaining = coffees.reduce((sum, coffee) => sum + coffee.remaining, 0)
  const consumed = coffees.reduce((sum, coffee) => sum + coffee.weight - coffee.remaining, 0)
  const avgRating = (sessions.reduce((sum, session) => sum + session.rating, 0) / sessions.length).toFixed(1)
  const accountName = user?.signInDetails?.loginId ?? user?.username ?? 'Personal account'
  const accountInitials = accountName.slice(0, 2).toUpperCase()

  async function saveCoffee(coffee) {
    setBackendError('')
    try {
      let savedCoffee = { ...coffee, id: Date.now() }
      if (isAmplifyConfigured && dataClient) {
        const result = await dataClient.models.Coffee.create({
          name: coffee.name,
          roaster: coffee.roaster,
          originCountry: coffee.origin,
          originRegion: coffee.region,
          processingMethod: coffee.process,
          initialWeightGrams: Number(coffee.weight),
          purchasePrice: Number(coffee.price) || undefined,
          currency: 'SEK',
          status: 'active',
          notes: coffee.notes,
        })
        if (result.errors?.length || !result.data) {
          throw new Error(result.errors?.map((error) => error.message).join('; ') || 'Coffee record was not created.')
        }
        savedCoffee = {
          ...coffee,
          id: result.data.id,
          weight: result.data.initialWeightGrams,
        }
      }
      setCoffees((items) => [{ ...savedCoffee, remaining: Number(savedCoffee.weight), status: 'active' }, ...items])
      setModal(null)
      return true
    } catch (error) {
      setBackendError(`Could not save coffee: ${error.message}`)
      return false
    }
  }

  async function saveSession(session) {
    setBackendError('')
    try {
      let savedSession = session
      if (isAmplifyConfigured && dataClient) {
        const result = await dataClient.models.BrewingSession.create({
          coffeeId: String(session.coffeeId),
          coffeeDoseGrams: Number(session.dose),
          brewingMethod: session.method,
          waterAmountGrams: Number(session.water),
          waterTemperatureCelsius: Number(session.temp),
          brewTimeSeconds: parseTime(session.time),
          rating: Number(session.rating),
          tastingNotes: session.notes,
        })
        if (result.errors?.length || !result.data) {
          throw new Error(result.errors?.map((error) => error.message).join('; ') || 'Brew session was not saved.')
        }
        savedSession = { ...session, id: result.data.id, createdAt: result.data.createdAt }
      }
      setSessions((items) => [savedSession, ...items])
      setCoffees((items) => items.map((coffee) =>
        String(coffee.id) === String(session.coffeeId)
          ? { ...coffee, remaining: Math.max(0, coffee.remaining - Number(session.dose)) }
          : coffee
      ))
      setModal(null)
      setPage('journal')
      return true
    } catch (error) {
      setBackendError(`Could not save brew: ${error.message}`)
      return false
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setPage('dashboard')} aria-label="BeanBase dashboard">
          <div className="brand-mark"><Coffee size={21} /></div>
          <span>BeanBase</span>
        </button>
        <nav className="nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              <item.icon size={18} strokeWidth={1.8} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')}>
            <Settings size={18} strokeWidth={1.8} /><span>Settings</span>
          </button>
          <button className="profile">
            <div className="avatar">{accountInitials}</div>
            <div className="profile-copy"><strong>{accountName}</strong><span>Personal account</span></div>
            <ChevronRight size={16} />
          </button>
        </div>
      </aside>

      <main className="main">
        {backendError && <div className="error-banner" role="alert">{backendError}</div>}
        {page === 'dashboard' && (
          <Dashboard
            coffees={coffees}
            sessions={sessions}
            remaining={remaining}
            consumed={consumed}
            avgRating={avgRating}
            onPage={setPage}
            onModal={setModal}
          />
        )}
        {page === 'inventory' && (
          <Inventory coffees={coffees} filter={filter} setFilter={setFilter} onModal={setModal} />
        )}
        {page === 'brew' && (
          <Brew coffees={coffees} onSave={saveSession} />
        )}
        {page === 'journal' && (
          <Journal sessions={sessions} onModal={setModal} setSessions={setSessions} />
        )}
        {page === 'insights' && (
          <Insights sessions={sessions} remaining={remaining} consumed={consumed} />
        )}
        {page === 'settings' && <SettingsPage user={user} onSignOut={onSignOut} />}
      </main>

      {modal === 'coffee' && <CoffeeModal onClose={() => setModal(null)} onSave={saveCoffee} />}
      {modal === 'session' && <BrewModal coffees={coffees} onClose={() => setModal(null)} onSave={saveSession} />}
    </div>
  )
}

function PageHeader({ eyebrow, title, action, onAction }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      {action && (
        <button className="primary-button" onClick={onAction}><Plus size={17} />{action}</button>
      )}
    </header>
  )
}

function Dashboard({ coffees, sessions, remaining, consumed, avgRating, onPage, onModal }) {
  return (
    <>
      <PageHeader eyebrow="Sunday, November 29" title="Good morning, Alex" action="Log a brew" onAction={() => onModal('session')} />

      <section className="stats-grid">
        <StatCard label="Coffee remaining" value={`${remaining} g`} detail={`${coffees.filter((c) => c.status === 'active').length} active bags`} accent="sage" />
        <StatCard label="Coffee consumed" value={`${consumed} g`} detail="+42 g this month" accent="clay" />
        <StatCard label="Average rating" value={avgRating} detail="Across 12 brews" accent="gold" />
        <StatCard label="Spent this month" value="806 kr" detail="3 coffee purchases" accent="blue" />
      </section>

      <div className="dashboard-grid">
        <section className="panel inventory-panel">
          <div className="panel-header">
            <div><p className="panel-kicker">INVENTORY</p><h2>Current coffees</h2></div>
            <button className="text-button" onClick={() => onPage('inventory')}>View all <ChevronRight size={15} /></button>
          </div>
          <div className="coffee-list">
            {coffees.slice(0, 3).map((coffee) => <CoffeeRow key={coffee.id} coffee={coffee} />)}
          </div>
        </section>

        <section className="panel recent-panel">
          <div className="panel-header">
            <div><p className="panel-kicker">BREWING JOURNAL</p><h2>Recent sessions</h2></div>
            <button className="icon-button" onClick={() => onPage('journal')}><ArrowUpRight size={17} /></button>
          </div>
          <div className="recent-list">
            {sessions.slice(0, 3).map((session) => (
              <button className="recent-item" key={session.id} onClick={() => onPage('journal')}>
                <div className="method-icon"><Coffee size={16} /></div>
                <div className="recent-copy">
                  <strong>{session.coffee}</strong>
                  <span>{session.method} · {session.dose} g · {session.date}</span>
                </div>
                <Rating value={session.rating} small />
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="panel monthly-panel">
        <div className="panel-header">
          <div><p className="panel-kicker">NOVEMBER 2026</p><h2>Brew activity</h2></div>
          <div className="legend"><span><i className="dot consumption" /> Consumption</span><span><i className="dot brews" /> Brew count</span></div>
        </div>
        <div className="chart">
          {[38, 52, 44, 66, 48, 72, 58, 82, 64, 76, 54, 88].map((height, index) => (
            <div className="bar-column" key={index}>
              <div className="bar" style={{ height: `${height}%` }} />
              {index % 2 === 0 && <span>{index + 18}</span>}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

function StatCard({ label, value, detail, accent }) {
  return (
    <article className={`stat-card ${accent}`}>
      <div className="stat-accent" />
      <p>{label}</p>
      <strong>{value}</strong>
      <span>{detail}</span>
    </article>
  )
}

function CoffeeRow({ coffee }) {
  const percent = Math.round((coffee.remaining / coffee.weight) * 100)
  return (
    <div className="coffee-row">
      <div className="coffee-bag" style={{ '--bag-color': coffee.id === 1 ? '#8da58a' : coffee.id === 2 ? '#c69a70' : '#a9b7b0' }}>
        <span>{coffee.roastLevel[0]}</span>
      </div>
      <div className="coffee-info">
        <div className="coffee-name-line"><strong>{coffee.name}</strong><span>{coffee.roaster}</span></div>
        <div className="coffee-meta"><span>{coffee.origin}</span><i /><span>{coffee.process}</span></div>
      </div>
      <div className="coffee-remaining">
        <div className="remaining-line"><strong>{coffee.remaining} g</strong><span>{percent}%</span></div>
        <div className="progress"><div style={{ width: `${percent}%` }} /></div>
      </div>
    </div>
  )
}

function Inventory({ coffees, filter, setFilter, onModal }) {
  const visible = coffees.filter((coffee) => filter === 'all' || coffee.status === filter)
  return (
    <>
      <PageHeader eyebrow="Inventory" title="Coffee bags" action="Add coffee" onAction={() => onModal('coffee')} />
      <div className="toolbar">
        <div className="segmented">
          {['active', 'finished', 'archived', 'all'].map((item) => (
            <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </div>
        <button className="filter-button"><SlidersHorizontal size={16} /> Filter</button>
      </div>
      <div className="inventory-grid">
        {visible.map((coffee) => (
          <article className="coffee-card" key={coffee.id}>
            <div className="coffee-card-top">
              <div className="large-bag" style={{ '--bag-color': coffee.id === 1 ? '#7f9a82' : coffee.id === 2 ? '#c59b70' : '#9dafaa' }}>
                <div className="bag-label"><Coffee size={15} /><span>{coffee.roaster}</span></div>
              </div>
              <button className="icon-button"><MoreHorizontal size={18} /></button>
            </div>
            <div className="coffee-card-body">
              <p>{coffee.roaster}</p>
              <h3>{coffee.name}</h3>
              <div className="tag-row"><span>{coffee.origin}</span><span>{coffee.process}</span></div>
              <div className="card-progress">
                <div><span>Remaining</span><strong>{coffee.remaining} g</strong></div>
                <div className="progress"><div style={{ width: `${(coffee.remaining / coffee.weight) * 100}%` }} /></div>
              </div>
            </div>
          </article>
        ))}
        {visible.length === 0 && <EmptyState title="No bags here" copy="Coffees marked as finished or archived will appear here." />}
      </div>
    </>
  )
}

function Brew({ coffees, onSave }) {
  return (
    <>
      <PageHeader eyebrow="New session" title="Record a brew" />
      <BrewForm coffees={coffees} onSave={onSave} />
    </>
  )
}

function BrewForm({ coffees, onSave, compact = false }) {
  const [coffeeId, setCoffeeId] = useState(String(coffees[0]?.id || ''))
  const [dose, setDose] = useState('18')
  const [water, setWater] = useState('300')
  const [time, setTime] = useState('03:12')
  const [temperature, setTemperature] = useState('94')
  const [notes, setNotes] = useState('')
  const [rating, setRating] = useState(8)
  const [method, setMethod] = useState('V60')
  const ratio = dose && water ? `1:${(Number(water) / Number(dose)).toFixed(1)}` : '—'

  function submit(event) {
    event.preventDefault()
    const coffee = coffees.find((item) => String(item.id) === String(coffeeId))
    onSave({
      id: Date.now(),
      coffeeId,
      coffee: coffee?.name || 'Coffee',
      method,
      dose: Number(dose),
      water: Number(water),
      ratio,
      time,
      rating,
      date: 'Just now',
      temp: Number(temperature),
      notes,
    })
  }

  return (
    <form className={`brew-layout ${compact ? 'compact' : ''}`} onSubmit={submit}>
      <section className="brew-main panel">
        <div className="form-section">
          <h2>Coffee & method</h2>
          <label>COFFEE BAG
            <div className="select-wrap"><select value={coffeeId} onChange={(e) => setCoffeeId(e.target.value)}>
              {coffees.map((coffee) => <option value={coffee.id} key={coffee.id}>{coffee.name} · {coffee.roaster}</option>)}
            </select><ChevronDown size={15} /></div>
          </label>
          <label>BREWING METHOD
            <div className="method-options">
              {['V60', 'AeroPress', 'Espresso', 'French Press'].map((item) => (
                <button type="button" key={item} className={method === item ? 'active' : ''} onClick={() => setMethod(item)}>{item}</button>
              ))}
            </div>
          </label>
        </div>

        <div className="form-section">
          <h2>Parameters</h2>
          <div className="form-grid">
            <label><Scale size={16} /> COFFEE DOSE
              <div className="input-unit"><input type="number" value={dose} onChange={(e) => setDose(e.target.value)} /><span>g</span></div>
            </label>
            <label><Droplets size={16} /> WATER
              <div className="input-unit"><input type="number" value={water} onChange={(e) => setWater(e.target.value)} /><span>g</span></div>
            </label>
            <label><Timer size={16} /> BREW TIME
              <div className="input-unit"><input value={time} onChange={(event) => setTime(event.target.value)} /><span>mm:ss</span></div>
            </label>
            <label><Scale size={16} /> TEMPERATURE
              <div className="input-unit"><input type="number" value={temperature} onChange={(event) => setTemperature(event.target.value)} /><span>°C</span></div>
            </label>
          </div>
          <div className="ratio-banner"><span>Coffee-to-water ratio</span><strong>{ratio}</strong></div>
        </div>

        <div className="form-section">
          <h2>Tasting</h2>
          <label>RATING
            <div className="rating-picker">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((item) => (
                <button type="button" key={item} className={item <= rating ? 'active' : ''} onClick={() => setRating(item)}>{item}</button>
              ))}
            </div>
          </label>
          <label>NOTES<textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="How did it taste? What would you change?" /></label>
        </div>
      </section>

      <aside className="brew-summary panel">
        <p className="panel-kicker">CURRENT SETUP</p>
        <h2>Brewing setup</h2>
        <div className="setup-list">
          <div><span>Grinder</span><strong>Comandante C40</strong></div>
          <div><span>Brewer</span><strong>Hario V60 02</strong></div>
          <div><span>Kettle</span><strong>Fellow Stagg EKG</strong></div>
          <div><span>Scale</span><strong>Acaia Pearl</strong></div>
          <div><span>Water</span><strong>Filter 2:1</strong></div>
        </div>
        <button className="primary-button full" type="submit"><Check size={17} />Save brew</button>
        {!compact && <button className="secondary-button full" type="button"><Archive size={16} />Save as recipe</button>}
      </aside>
    </form>
  )
}

function Journal({ sessions, onModal, setSessions }) {
  const [query, setQuery] = useState('')
  const filtered = sessions.filter((session) => session.coffee.toLowerCase().includes(query.toLowerCase()) || session.method.toLowerCase().includes(query.toLower()))
  return (
    <>
      <PageHeader eyebrow="Brewing journal" title="Sessions" action="Log a brew" onAction={() => onModal('session')} />
      <div className="toolbar">
        <div className="search-field"><Search size={16} /><input placeholder="Search sessions..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <button className="filter-button"><SlidersHorizontal size={16} /> Filters</button>
      </div>
      <div className="journal-list panel">
        {filtered.map((session) => (
          <article className="journal-row" key={session.id}>
            <div className="journal-date"><strong>{session.date.split(',')[0]}</strong><span>{session.date.includes(',') ? session.date.split(',')[1].trim() : ''}</span></div>
            <div className="journal-method"><Coffee size={17} /><span>{session.method}</span></div>
            <div className="journal-coffee"><strong>{session.coffee}</strong><span>{session.ratio} · {session.dose} g coffee</span></div>
            <div className="journal-params"><span><Timer size={14} /> {session.time}</span><span><Droplets size={14} /> {session.water} g</span></div>
            <Rating value={session.rating} />
            <button className="icon-button" title="Duplicate session" onClick={() => setSessions((items) => [{ ...session, id: Date.now(), date: 'Just now' }, ...items])}><RotateCcw size={16} /></button>
          </article>
        ))}
      </div>
    </>
  )
}

function Insights({ sessions, remaining, consumed }) {
  const methodRatings = useMemo(() => {
    const methods = {}
    sessions.forEach((session) => {
      if (!methods[session.method]) methods[session.method] = { total: 0, count: 0 }
      methods[session.method].total += session.rating
      methods[session.method].count += 1
    })
    return Object.entries(methods).map(([name, data]) => ({ name, rating: (data.total / data.count).toFixed(1), count: data.count }))
  }, [sessions])

  return (
    <>
      <PageHeader eyebrow="Analytics" title="Brewing insights" />
      <div className="insight-stats">
        <StatCard label="Total remaining" value={`${remaining} g`} detail="Across active bags" accent="sage" />
        <StatCard label="Consumed" value={`${consumed} g`} detail="Last 30 days" accent="clay" />
        <StatCard label="Brew count" value={sessions.length} detail="This month" accent="gold" />
      </div>
      <div className="insights-grid">
        <section className="panel comparison-panel">
          <div className="panel-header"><div><p className="panel-kicker">PERFORMANCE</p><h2>Average rating by method</h2></div></div>
          <div className="comparison-list">
            {methodRatings.map((item) => (
              <div className="comparison-row" key={item.name}>
                <div><strong>{item.name}</strong><span>{item.count} session{item.count !== 1 ? 's' : ''}</span></div>
                <div className="comparison-bar"><div style={{ width: `${item.rating * 10}%` }} /></div>
                <Rating value={item.rating} small />
              </div>
            ))}
          </div>
        </section>
        <section className="panel spend-panel">
          <div className="panel-header"><div><p className="panel-kicker">PURCHASES</p><h2>Monthly spend</h2></div></div>
          <div className="donut-wrap">
            <div className="donut"><div><strong>806 kr</strong><span>November</span></div></div>
            <div className="spend-legend">
              <div><i style={{ background: '#879b80' }} /><span>Ethiopia</span><strong>269 kr</strong></div>
              <div><i style={{ background: '#c8a77b' }} /><span>Colombia</span><strong>235 kr</strong></div>
              <div><i style={{ background: '#9faeaa' }} /><span>Kenya</span><strong>302 kr</strong></div>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

function SettingsPage({ user, onSignOut }) {
  const accountName = user?.signInDetails?.loginId ?? user?.username ?? 'Local preview'
  return (
    <>
      <PageHeader eyebrow="Preferences" title="Settings" />
      <div className="settings-layout">
        <section className="panel settings-panel">
          <h2>Default brew setup</h2>
          <p>These defaults prefill new brewing sessions.</p>
          <div className="settings-grid">
            {['Grinder', 'Brewer', 'Kettle', 'Scale', 'Water type'].map((label) => (
              <label key={label}>{label.toUpperCase()}<div className="select-wrap"><select defaultValue={label === 'Grinder' ? 'Comandante C40' : label === 'Brewer' ? 'Hario V60 02' : label === 'Kettle' ? 'Fellow Stagg EKG' : label === 'Scale' ? 'Acaia Pearl' : 'Filtered'}>
                <option>{label === 'Grinder' ? 'Comandante C40' : label === 'Brewer' ? 'Hario V60 02' : label === 'Kettle' ? 'Fellow Stagg EKG' : label === 'Scale' ? 'Acaia Pearl' : 'Filtered'}</option>
              </select><ChevronDown size={15} /></div></label>
            ))}
          </div>
          <button className="primary-button"><Check size={17} />Save changes</button>
        </section>
        <section className="panel settings-panel">
          <h2>Account</h2>
          <div className="account-row"><div className="avatar">{accountName.slice(0, 2).toUpperCase()}</div><div><strong>{accountName}</strong><span>{user ? 'Signed in with Cognito' : 'Preview mode'}</span></div></div>
          {onSignOut && <button className="secondary-button" onClick={onSignOut}>Sign out</button>}
        </section>
      </div>
    </>
  )
}

function CoffeeModal({ onClose, onSave }) {
  const [form, setForm] = useState({ name: '', roaster: '', origin: '', region: '', process: 'Washed', weight: 250, price: '', notes: '' })
  function submit(event) {
    event.preventDefault()
    onSave(form)
  }
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal panel" onSubmit={submit}>
        <div className="modal-header"><div><p className="panel-kicker">INVENTORY</p><h2>Add coffee bag</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={18} /></button></div>
        <div className="form-grid modal-grid">
          <label>COFFEE NAME<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Konga" /></label>
          <label>ROASTER<input required value={form.roaster} onChange={(e) => setForm({ ...form, roaster: e.target.value })} placeholder="Roaster name" /></label>
          <label>ORIGIN<input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} placeholder="Country" /></label>
          <label>REGION<input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="Region" /></label>
          <label>PROCESS<select value={form.process} onChange={(e) => setForm({ ...form, process: e.target.value })}><option>Washed</option><option>Natural</option><option>Honey</option></select></label>
          <label>BAG WEIGHT<div className="input-unit"><input type="number" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /><span>g</span></div></label>
          <label>PURCHASE PRICE<div className="input-unit"><input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /><span>kr</span></div></label>
        </div>
        <label>NOTES<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Tasting notes, farm, variety..." /></label>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit"><Plus size={17} />Add coffee</button></div>
      </form>
    </div>
  )
}

function BrewModal({ coffees, onClose, onSave }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal brew-modal">
        <div className="modal-header"><div><p className="panel-kicker">BREWING JOURNAL</p><h2>Log a brew</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={18} /></button></div>
        <BrewForm coffees={coffees} onSave={onSave} compact />
      </div>
    </div>
  )
}

function EmptyState({ title, copy }) {
  return <div className="empty-state"><Archive size={28} /><h3>{title}</h3><p>{copy}</p></div>
}

export default App
