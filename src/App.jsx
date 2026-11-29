import { useEffect, useMemo, useRef, useState } from 'react'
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
  Pencil,
  RotateCcw,
  Check,
  X,
} from 'lucide-react'
import { coffees as initialCoffees, sessions as initialSessions } from './data'
import { dataClient, isAmplifyConfigured } from './amplify'
import { getUrl, remove, uploadData } from 'aws-amplify/storage'

function parseTime(value) {
  const [minutes = 0, seconds = 0] = String(value).split(':').map(Number)
  return minutes * 60 + seconds
}

function formatSeconds(value) {
  if (!Number.isFinite(value)) return '—'
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`
}

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: Grid2X2 },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'brew', label: 'Brew', icon: Coffee },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
]

const emptyBrewSetup = {
  id: null,
  brewingMethod: '',
  grinderId: '',
  brewerId: '',
  kettleId: '',
  scaleId: '',
  waterType: '',
}

const brewingMethods = ['Siphon', 'Drip coffee']
const equipmentTypes = ['Grinder', 'Brewer', 'Kettle', 'Scale', 'Other']

function emptyBrewSetups() {
  return Object.fromEntries(brewingMethods.map((method) => [method, {
    ...emptyBrewSetup,
    brewingMethod: method,
  }]))
}

function Rating({ value, small = false }) {
  return (
    <div className={`rating ${small ? 'rating-small' : ''}`}>
      <Star size={small ? 13 : 15} fill="currentColor" />
      <span>{value}</span>
    </div>
  )
}

function App({ user, onSignOut } = {}) {
  const accountName = user?.signInDetails?.loginId ?? user?.username ?? 'Personal account'
  const [page, setPage] = useState('dashboard')
  const [coffees, setCoffees] = useState(initialCoffees)
  const [sessions, setSessions] = useState(initialSessions)
  const [equipment, setEquipment] = useState([])
  const [filter, setFilter] = useState('active')
  const [modal, setModal] = useState(null)
  const [editingCoffee, setEditingCoffee] = useState(null)
  const [backendError, setBackendError] = useState('')
  const [brewSetups, setBrewSetups] = useState(emptyBrewSetups)

  useEffect(() => {
    if (!isAmplifyConfigured || !dataClient) return

    let active = true
    async function loadRecords() {
      try {
        const [coffeeResult, originResult, sessionResult, equipmentResult, setupResult] = await Promise.all([
          dataClient.models.Coffee.list({ limit: 1000 }),
          dataClient.models.CoffeeOrigin.list({ limit: 1000 }),
          dataClient.models.BrewingSession.list({ limit: 1000 }),
          dataClient.models.Equipment.list({ limit: 1000 }),
          dataClient.models.DefaultBrewSetup.list({ limit: 1000 }),
        ])
        const errors = [
          ...(coffeeResult.errors ?? []),
          ...(originResult.errors ?? []),
          ...(sessionResult.errors ?? []),
          ...(equipmentResult.errors ?? []),
          ...(setupResult.errors ?? []),
        ]
        if (errors.length) throw new Error(errors.map((error) => error.message).join('; '))

        const originsByCoffeeId = new Map()
        for (const origin of originResult.data ?? []) {
          const origins = originsByCoffeeId.get(origin.coffeeId) ?? []
          origins.push({
            id: origin.id,
            farm: origin.farm,
            country: origin.originCountry ?? '',
            region: origin.originRegion ?? '',
            sharePercent: origin.sharePercent,
          })
          originsByCoffeeId.set(origin.coffeeId, origins)
        }
        const loadedCoffees = await Promise.all((coffeeResult.data ?? []).map(async (coffee) => {
          const imagePaths = coffee.imagePaths ?? []
          const images = await Promise.all(imagePaths.map(async (path) => {
            const result = await getUrl({ path, options: { validateObjectExistence: true } })
            return { path, url: result.url.toString() }
          }))
          return {
            id: coffee.id,
            name: coffee.name,
            roaster: coffee.roaster,
            process: coffee.processingMethod ?? 'Unknown',
            roastLevel: coffee.roastLevel ?? 'Light',
            weight: coffee.initialWeightGrams,
            remaining: coffee.initialWeightGrams,
            price: coffee.purchasePrice ?? 0,
            purchaseDate: coffee.purchaseDate ?? coffee.createdAt?.slice(0, 10) ?? '',
            currency: coffee.currency ?? 'SEK',
            status: coffee.status ?? 'active',
            notes: coffee.notes ?? '',
            imagePaths,
            images,
            origins: originsByCoffeeId.get(coffee.id) ?? [],
          }
        }))
        const loadedEquipment = equipmentResult.data ?? []
        const loadedSetups = Object.fromEntries(
          brewingMethods.map((method) => {
            const setup = setupResult.data?.find((record) => record.brewingMethod === method)
            return [method, setup ? {
              id: setup.id,
              brewingMethod: method,
              grinderId: setup.grinderId ?? '',
              brewerId: setup.brewerId ?? '',
              kettleId: setup.kettleId ?? '',
              scaleId: setup.scaleId ?? '',
              waterType: setup.waterType ?? '',
            } : { ...emptyBrewSetup, brewingMethod: method }]
          }),
        )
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
          grindSetting: session.grinderSetting ?? '',
          rating: session.rating ?? 0,
          createdAt: session.createdAt,
          date: session.createdAt ? new Date(session.createdAt).toLocaleString() : '',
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
          setEquipment(loadedEquipment)
          setBrewSetups(loadedSetups)
        }
      } catch (error) {
        if (active) setBackendError(`Could not load BeanBase data: ${error.message}`)
      }
    }

    loadRecords()
    return () => { active = false }
  }, [accountName])

  const remaining = coffees.reduce((sum, coffee) => sum + coffee.remaining, 0)
  const consumed = coffees.reduce((sum, coffee) => sum + coffee.weight - coffee.remaining, 0)
  const ratedSessions = sessions.filter((session) => Number.isFinite(Number(session.rating)) && Number(session.rating) > 0)
  const avgRating = ratedSessions.length
    ? (ratedSessions.reduce((sum, session) => sum + Number(session.rating), 0) / ratedSessions.length).toFixed(1)
    : '—'
  const ratingDetail = ratedSessions.length
    ? `Across ${ratedSessions.length} rated brew${ratedSessions.length === 1 ? '' : 's'}`
    : 'No rated brews yet'
  const accountInitials = accountName.slice(0, 2).toUpperCase()
  const currentMonth = getLocalDateString().slice(0, 7)
  const monthlyPurchases = coffees.filter((coffee) => coffee.purchaseDate?.slice(0, 7) === currentMonth)
  const spentThisMonth = monthlyPurchases.reduce((sum, coffee) => sum + (Number(coffee.price) || 0), 0)
  const now = new Date()
  const daysToShow = now.getDate()
  const monthlyActivity = Array.from({ length: daysToShow }, (_, index) => {
    const day = index + 1
    const date = new Date(now.getFullYear(), now.getMonth(), day)
    const dateKey = getLocalDateString(date)
    const daySessions = sessions.filter((session) => {
      if (!session.createdAt) return false
      const sessionDate = new Date(session.createdAt)
      return !Number.isNaN(sessionDate.getTime()) && getLocalDateString(sessionDate) === dateKey
    })
    return {
      day,
      consumption: daySessions.reduce((sum, session) => sum + (Number(session.dose) || 0), 0),
      brewCount: daySessions.length,
    }
  })
  const consumedThisMonth = monthlyActivity.reduce((sum, day) => sum + day.consumption, 0)
  const monthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' })

  function updateBrewSetup(method, field, value) {
    setBrewSetups((current) => ({
      ...current,
      [method]: { ...current[method], [field]: value },
    }))
  }

  async function saveBrewSetup(method) {
    setBackendError('')
    if (!dataClient || !isAmplifyConfigured) {
      setBackendError('Connect an Amplify backend to save the default brew setup.')
      return false
    }

    try {
      const brewSetup = brewSetups[method]
      const input = {
        brewingMethod: method,
        grinderId: brewSetup.grinderId || null,
        brewerId: brewSetup.brewerId || null,
        kettleId: brewSetup.kettleId || null,
        scaleId: brewSetup.scaleId || null,
        waterType: brewSetup.waterType.trim() || null,
      }
      const result = brewSetup.id
        ? await dataClient.models.DefaultBrewSetup.update({ id: brewSetup.id, ...input })
        : await dataClient.models.DefaultBrewSetup.create(input)
      if (result.errors?.length || !result.data) {
        throw new Error(result.errors?.map((error) => error.message).join('; ') || 'Default setup was not saved.')
      }
      setBrewSetups((current) => ({
        ...current,
        [method]: { ...current[method], id: result.data.id },
      }))
      return true
    } catch (error) {
      setBackendError(`Could not save default brew setup: ${error.message}`)
      return false
    }
  }

  async function addEquipment(input) {
    setBackendError('')
    if (!dataClient || !isAmplifyConfigured) {
      setBackendError('Connect an Amplify backend before adding equipment.')
      return false
    }
    try {
      const result = await dataClient.models.Equipment.create({
        name: input.name.trim(),
        equipmentType: input.equipmentType,
        grindSettingType: input.equipmentType === 'Grinder' ? input.grindSettingType : undefined,
      })
      if (result.errors?.length || !result.data) {
        throw new Error(result.errors?.map((error) => error.message).join('; ') || 'Equipment was not saved.')
      }
      setEquipment((items) => [...items, result.data])
      return true
    } catch (error) {
      setBackendError(`Could not add equipment: ${error.message}`)
      return false
    }
  }

  async function saveCoffee(coffee) {
    setBackendError('')
    const uploadedPaths = []
    let coffeeRecordCreated = false
    try {
      const origins = (coffee.origins ?? [])
        .filter((origin) => origin.farm.trim())
        .map((origin) => ({
          ...origin,
          farm: origin.farm.trim(),
          country: origin.country.trim(),
          region: origin.region.trim(),
          sharePercent: origin.sharePercent === '' ? undefined : Number(origin.sharePercent),
        }))
      let savedCoffee = { ...coffee, origins, id: Date.now(), images: [] }
      if (isAmplifyConfigured && dataClient) {
        const uploadResults = await Promise.allSettled((coffee.photos ?? []).map(async (file) => {
          const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
          let uploadedPath = ''
          const upload = uploadData({
            path: ({ identityId }) => {
              uploadedPath = `coffee-bags/${identityId}/${crypto.randomUUID()}.${extension}`
              return uploadedPath
            },
            data: file,
            options: {
              contentType: file.type,
              preventOverwrite: true,
            },
          })
          await upload.result
          uploadedPaths.push(uploadedPath)
          return uploadedPath
        }))
        const uploadErrors = uploadResults
          .filter((result) => result.status === 'rejected')
          .map((result) => result.reason.message)
        if (uploadErrors.length) {
          throw new Error(`One or more photos could not be uploaded: ${uploadErrors.join('; ')}`)
        }

        const photoPaths = uploadResults.map((result) => result.value)
        const result = await dataClient.models.Coffee.create({
          name: coffee.name,
          roaster: coffee.roaster,
          processingMethod: coffee.process,
          initialWeightGrams: Number(coffee.weight),
          purchasePrice: Number(coffee.price) || undefined,
          purchaseDate: coffee.purchaseDate || undefined,
          currency: 'SEK',
          status: 'active',
          notes: coffee.notes,
          imagePaths: photoPaths,
        })
        if (result.errors?.length || !result.data) {
          throw new Error(result.errors?.map((error) => error.message).join('; ') || 'Coffee record was not created.')
        }
        coffeeRecordCreated = true
        savedCoffee = {
          ...coffee,
          id: result.data.id,
          weight: result.data.initialWeightGrams,
          imagePaths: photoPaths,
          images: await Promise.all(photoPaths.map(async (path) => {
            const imageUrl = await getUrl({ path })
            return { path, url: imageUrl.url.toString() }
          })),
        }
        const originResults = await Promise.all(origins.map((origin) =>
          dataClient.models.CoffeeOrigin.create({
            coffeeId: result.data.id,
            farm: origin.farm,
            originCountry: origin.country || undefined,
            originRegion: origin.region || undefined,
            sharePercent: origin.sharePercent,
          })
        ))
        const originErrors = originResults.flatMap((originResult) => originResult.errors ?? [])
        if (originErrors.length) {
          throw new Error(`One or more farms could not be saved: ${originErrors.map((error) => error.message).join('; ')}`)
        }
        savedCoffee.origins = originResults.flatMap((originResult) => originResult.data ? [{
          id: originResult.data.id,
          farm: originResult.data.farm,
          country: originResult.data.originCountry ?? '',
          region: originResult.data.originRegion ?? '',
          sharePercent: originResult.data.sharePercent,
        }] : [])
      }
      setCoffees((items) => [{ ...savedCoffee, remaining: Number(savedCoffee.weight), status: 'active' }, ...items])
      setModal(null)
      return true
    } catch (error) {
      const cleanupResults = coffeeRecordCreated
        ? []
        : await Promise.allSettled(uploadedPaths.map((path) => remove({ path })))
      const cleanupErrors = cleanupResults
        .filter((result) => result.status === 'rejected')
        .map((result) => result.reason.message)
      const cleanupMessage = cleanupErrors.length
        ? ` Photo cleanup failed: ${cleanupErrors.join('; ')}`
        : ''
      const errorPrefix = coffeeRecordCreated
        ? 'Coffee was created, but a follow-up step failed'
        : 'Could not save coffee'
      setBackendError(`${errorPrefix}: ${error.message}${cleanupMessage}`)
      return false
    }
  }

  async function updateCoffee(coffee) {
    setBackendError('')
    const originalCoffee = coffees.find((item) => item.id === coffee.id)
    if (!originalCoffee) {
      setBackendError('Could not edit coffee: this bag is no longer available.')
      return false
    }

    const uploadedPaths = []
    let coffeeRecordUpdated = false
    try {
      const origins = coffee.origins
        .filter((origin) => origin.farm.trim())
        .map((origin) => ({
          ...origin,
          farm: origin.farm.trim(),
          country: origin.country.trim(),
          region: origin.region.trim(),
          sharePercent: origin.sharePercent === '' ? undefined : Number(origin.sharePercent),
        }))
      const photoPaths = [...(coffee.retainedImagePaths ?? [])]
      if (isAmplifyConfigured && dataClient) {
        const uploadResults = await Promise.allSettled((coffee.photos ?? []).map(async (file) => {
          const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
          let uploadedPath = ''
          const upload = uploadData({
            path: ({ identityId }) => {
              uploadedPath = `coffee-bags/${identityId}/${crypto.randomUUID()}.${extension}`
              return uploadedPath
            },
            data: file,
            options: { contentType: file.type, preventOverwrite: true },
          })
          await upload.result
          uploadedPaths.push(uploadedPath)
          return uploadedPath
        }))
        const uploadErrors = uploadResults
          .filter((result) => result.status === 'rejected')
          .map((result) => result.reason.message)
        if (uploadErrors.length) {
          throw new Error(`One or more photos could not be uploaded: ${uploadErrors.join('; ')}`)
        }
        photoPaths.push(...uploadResults.map((result) => result.value))
      }

      const images = await Promise.all(photoPaths.map(async (path) => {
        const imageUrl = await getUrl({ path })
        return { path, url: imageUrl.url.toString() }
      }))
      let updatedOrigins = origins

      if (isAmplifyConfigured && dataClient) {
        const result = await dataClient.models.Coffee.update({
          id: String(coffee.id),
          name: coffee.name,
          roaster: coffee.roaster,
          processingMethod: coffee.process,
          initialWeightGrams: Number(coffee.weight),
          purchasePrice: Number(coffee.price) || undefined,
          purchaseDate: coffee.purchaseDate || undefined,
          currency: coffee.currency ?? 'SEK',
          status: coffee.status,
          notes: coffee.notes,
          imagePaths: photoPaths,
        })
        if (result.errors?.length || !result.data) {
          throw new Error(result.errors?.map((error) => error.message).join('; ') || 'Coffee record was not updated.')
        }
        coffeeRecordUpdated = true

        const originsToKeep = new Set(origins.filter((origin) => origin.id).map((origin) => origin.id))
        const deletedOrigins = await Promise.all(originalCoffee.origins
          .filter((origin) => !originsToKeep.has(origin.id))
          .map((origin) => dataClient.models.CoffeeOrigin.delete({ id: String(origin.id) })))
        const deletionErrors = deletedOrigins.flatMap((originResult) => originResult.errors ?? [])
        if (deletionErrors.length) {
          throw new Error(deletionErrors.map((error) => error.message).join('; '))
        }

        updatedOrigins = await Promise.all(origins.map(async (origin) => {
          const originResult = origin.id
            ? await dataClient.models.CoffeeOrigin.update({
                id: String(origin.id),
                farm: origin.farm,
                originCountry: origin.country || undefined,
                originRegion: origin.region || undefined,
                sharePercent: origin.sharePercent,
              })
            : await dataClient.models.CoffeeOrigin.create({
                coffeeId: String(coffee.id),
                farm: origin.farm,
                originCountry: origin.country || undefined,
                originRegion: origin.region || undefined,
                sharePercent: origin.sharePercent,
              })
          if (originResult.errors?.length || !originResult.data) {
            throw new Error(originResult.errors?.map((error) => error.message).join('; ') || 'A farm origin could not be saved.')
          }
          return {
            id: originResult.data.id,
            farm: originResult.data.farm,
            country: originResult.data.originCountry ?? '',
            region: originResult.data.originRegion ?? '',
            sharePercent: originResult.data.sharePercent,
          }
        }))
      }

      const removedPaths = (originalCoffee.imagePaths ?? [])
        .filter((path) => !photoPaths.includes(path))
      if (isAmplifyConfigured && dataClient && removedPaths.length) {
        const removalResults = await Promise.allSettled(removedPaths.map((path) => remove({ path })))
        const removalErrors = removalResults
          .filter((result) => result.status === 'rejected')
          .map((result) => result.reason.message)
        if (removalErrors.length) {
          setBackendError(`Coffee was updated, but some old photos could not be removed: ${removalErrors.join('; ')}`)
        }
      }

      const usedWeight = Math.max(0, originalCoffee.weight - originalCoffee.remaining)
      const updatedCoffee = {
        ...originalCoffee,
        name: coffee.name,
        roaster: coffee.roaster,
        process: coffee.process,
        weight: Number(coffee.weight),
        remaining: Math.max(0, Number(coffee.weight) - usedWeight),
        price: Number(coffee.price) || 0,
        purchaseDate: coffee.purchaseDate,
        status: coffee.status,
        notes: coffee.notes,
        imagePaths: photoPaths,
        images,
        origins: updatedOrigins,
      }
      setCoffees((items) => items.map((item) => item.id === coffee.id ? updatedCoffee : item))
      setModal(null)
      setEditingCoffee(null)
      return true
    } catch (error) {
      const cleanupResults = coffeeRecordUpdated
        ? []
        : await Promise.allSettled(uploadedPaths.map((path) => remove({ path })))
      const cleanupErrors = cleanupResults
        .filter((result) => result.status === 'rejected')
        .map((result) => result.reason.message)
      const cleanupMessage = cleanupErrors.length
        ? ` Photo cleanup failed: ${cleanupErrors.join('; ')}`
        : ''
      setBackendError(`${coffeeRecordUpdated ? 'Coffee details were updated, but a related update failed' : 'Could not update coffee'}: ${error.message}${cleanupMessage}`)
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
          grinderSetting: session.grindSetting,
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
            consumedThisMonth={consumedThisMonth}
            avgRating={avgRating}
            ratingDetail={ratingDetail}
            spentThisMonth={spentThisMonth}
            monthlyPurchaseCount={monthlyPurchases.length}
            monthlyActivity={monthlyActivity}
            monthLabel={monthLabel}
            onPage={setPage}
            onModal={setModal}
          />
        )}
        {page === 'inventory' && (
          <Inventory
            coffees={coffees}
            filter={filter}
            setFilter={setFilter}
            onModal={setModal}
            onEdit={(coffee) => {
              setEditingCoffee(coffee)
              setModal('coffee')
            }}
          />
        )}
        {page === 'brew' && (
          <Brew coffees={coffees} onSave={saveSession} brewSetups={brewSetups} equipment={equipment} />
        )}
        {page === 'journal' && (
          <Journal sessions={sessions} onModal={setModal} setSessions={setSessions} />
        )}
        {page === 'insights' && (
          <Insights
            sessions={sessions}
            coffees={coffees}
            remaining={remaining}
            consumed={consumed}
            currentMonth={currentMonth}
            monthLabel={monthLabel}
          />
        )}
        {page === 'settings' && (
          <SettingsPage
            user={user}
            onSignOut={onSignOut}
            brewSetups={brewSetups}
            equipment={equipment}
            onBrewSetupChange={updateBrewSetup}
            onSaveBrewSetup={saveBrewSetup}
            onAddEquipment={addEquipment}
          />
        )}
      </main>

      {modal === 'coffee' && (
        <CoffeeModal
          key={editingCoffee?.id ?? 'new'}
          coffee={editingCoffee}
          onClose={() => {
            setModal(null)
            setEditingCoffee(null)
          }}
          onSave={editingCoffee ? updateCoffee : saveCoffee}
        />
      )}
      {modal === 'session' && <BrewModal coffees={coffees} brewSetups={brewSetups} equipment={equipment} onClose={() => setModal(null)} onSave={saveSession} />}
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

function Dashboard({ coffees, sessions, remaining, consumed, consumedThisMonth, avgRating, ratingDetail, spentThisMonth, monthlyPurchaseCount, monthlyActivity, monthLabel, onPage, onModal }) {
  const maxConsumption = Math.max(...monthlyActivity.map((day) => day.consumption), 1)
  const maxBrewCount = Math.max(...monthlyActivity.map((day) => day.brewCount), 1)

  return (
    <>
      <PageHeader eyebrow="Sunday, November 29" title="Good morning, Alex" action="Log a brew" onAction={() => onModal('session')} />

      <section className="stats-grid">
        <StatCard label="Coffee remaining" value={`${remaining} g`} detail={`${coffees.filter((c) => c.status === 'active').length} active bags`} accent="sage" />
        <StatCard
          label="Coffee consumed"
          value={`${consumed} g`}
          detail={consumedThisMonth ? `+${consumedThisMonth} g this month` : 'No coffee consumed this month'}
          accent="clay"
        />
        <StatCard label="Average rating" value={avgRating} detail={ratingDetail} accent="gold" />
        <StatCard
          label="Spent this month"
          value={new Intl.NumberFormat('sv-SE', {
            style: 'currency',
            currency: 'SEK',
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          }).format(spentThisMonth)}
          detail={monthlyPurchaseCount === 0 ? 'No coffee purchases this month' : `${monthlyPurchaseCount} coffee purchase${monthlyPurchaseCount === 1 ? '' : 's'}`}
          accent="blue"
        />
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
          <div><p className="panel-kicker">{monthLabel}</p><h2>Brew activity</h2></div>
          <div className="legend"><span><i className="dot consumption" /> Consumption</span><span><i className="dot brews" /> Brew count</span></div>
        </div>
        <div className="chart">
          {!monthlyActivity.some((day) => day.consumption || day.brewCount) && <p className="chart-empty">No brews recorded this month</p>}
          {monthlyActivity.map((day, index) => {
            const consumptionHeight = day.consumption ? Math.max(day.consumption / maxConsumption * 100, 4) : 0
            const brewHeight = day.brewCount ? Math.max(day.brewCount / maxBrewCount * 100, 4) : 0
            return (
              <div className="bar-column" key={day.day}>
                <div className="bar-pair">
                  <div className="bar consumption-bar" style={{ height: `${consumptionHeight}%` }} title={`${day.consumption} g consumed`} />
                  <div className="bar brews-bar" style={{ height: `${brewHeight}%` }} title={`${day.brewCount} brews`} />
                </div>
                {(index % 4 === 0 || index === monthlyActivity.length - 1) && <span>{day.day}</span>}
              </div>
            )
          })}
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
        {coffee.images?.[0]?.url
          ? <img src={coffee.images[0].url} alt={`${coffee.name} coffee bag`} />
          : <span>{coffee.roastLevel[0]}</span>}
      </div>
      <div className="coffee-info">
        <div className="coffee-name-line"><strong>{coffee.name}</strong><span>{coffee.roaster}</span></div>
        <div className="coffee-meta"><span>{coffee.process}</span></div>
        {coffee.origins?.length > 0 && (
          <div className="coffee-farms">
            {coffee.origins.map((origin) => [origin.farm, origin.region, origin.country].filter(Boolean).join(', ')).join(' · ')}
          </div>
        )}
      </div>
      <div className="coffee-remaining">
        <div className="remaining-line"><strong>{coffee.remaining} g</strong><span>{percent}%</span></div>
        <div className="progress"><div style={{ width: `${percent}%` }} /></div>
      </div>
    </div>
  )
}

function Inventory({ coffees, filter, setFilter, onModal, onEdit }) {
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
              {coffee.images?.length
                ? <div className={`coffee-photo-gallery ${coffee.images.length === 2 ? 'has-two' : ''} ${coffee.images.length > 2 ? 'has-many' : ''}`}>
                    {coffee.images.map((image, index) => <img src={image.url} alt={`${coffee.name} bag photo ${index + 1}`} key={image.path} />)}
                  </div>
                : <div className="large-bag" style={{ '--bag-color': coffee.id === 1 ? '#7f9a82' : coffee.id === 2 ? '#c59b70' : '#9dafaa' }}>
                    <div className="bag-label"><Coffee size={15} /><span>{coffee.roaster}</span></div>
                  </div>}
              <button className="icon-button" onClick={() => onEdit(coffee)} aria-label={`Edit ${coffee.name}`} title="Edit coffee bag"><Pencil size={16} /></button>
            </div>
            <div className="coffee-card-body">
              <p>{coffee.roaster}</p>
              <h3>{coffee.name}</h3>
              <div className="tag-row"><span>{coffee.process}</span></div>
              {coffee.origins?.length > 0 && (
                <div className="coffee-card-origins">
                  {coffee.origins.map((origin) => (
                    <span key={origin.id ?? `${origin.farm}-${origin.region}`}>
                      {[origin.farm, origin.region, origin.country].filter(Boolean).join(', ')}{origin.sharePercent != null ? ` · ${origin.sharePercent}%` : ''}
                    </span>
                  ))}
                </div>
              )}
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

function Brew({ coffees, onSave, brewSetups, equipment }) {
  return (
    <>
      <PageHeader eyebrow="New session" title="Record a brew" />
      <BrewForm coffees={coffees} onSave={onSave} brewSetups={brewSetups} equipment={equipment} />
    </>
  )
}

function BrewForm({ coffees, onSave, brewSetups, equipment, compact = false }) {
  const [coffeeId, setCoffeeId] = useState(String(coffees[0]?.id || ''))
  const [dose, setDose] = useState('18')
  const [water, setWater] = useState('300')
  const [time, setTime] = useState('03:12')
  const [grindSetting, setGrindSetting] = useState('')
  const [notes, setNotes] = useState('')
  const [rating, setRating] = useState(8)
  const [method, setMethod] = useState('Drip coffee')
  const brewSetup = brewSetups[method] ?? emptyBrewSetup
  const grinder = equipment.find((item) => item.id === brewSetup.grinderId)
  const isClickGrinder = grinder?.grindSettingType === 'clicks'
  const selectedEquipment = (id) => equipment.find((item) => item.id === id)?.name || 'Not set'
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
      grindSetting: grindSetting && grinder
        ? isClickGrinder ? `${grindSetting} clicks` : `${Number(grindSetting).toFixed(1)} dial`
        : '',
      rating,
      date: 'Just now',
      createdAt: new Date().toISOString(),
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
              {brewingMethods.map((item) => (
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
            <label><Scale size={16} /> GRIND SIZE
              <div className="input-unit">
                <input
                  type={grinder ? 'number' : 'text'}
                  min={isClickGrinder ? '1' : '0'}
                  max={isClickGrinder ? undefined : '9'}
                  step={isClickGrinder ? '1' : '0.1'}
                  disabled={!grinder}
                  value={grindSetting}
                  onChange={(event) => setGrindSetting(event.target.value)}
                  placeholder={!grinder ? 'Set a default grinder first' : isClickGrinder ? 'e.g. 24' : 'e.g. 3.5'}
                />
                <span>{!grinder ? '—' : isClickGrinder ? 'clicks' : '0.0–9.0'}</span>
              </div>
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
          <div><span>Grinder</span><strong>{selectedEquipment(brewSetup.grinderId)}{grinder ? ` · ${isClickGrinder ? 'clicks' : '0.0–9.0 dial'}` : ''}</strong></div>
          <div><span>Brewer</span><strong>{selectedEquipment(brewSetup.brewerId)}</strong></div>
          <div><span>Kettle</span><strong>{selectedEquipment(brewSetup.kettleId)}</strong></div>
          <div><span>Scale</span><strong>{selectedEquipment(brewSetup.scaleId)}</strong></div>
          <div><span>Water</span><strong>{brewSetup.waterType || 'Not set'}</strong></div>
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
            <div className="journal-params"><span><Timer size={14} /> {session.time}</span><span><Droplets size={14} /> {session.water} g</span>{session.grindSetting && <span>Grind {session.grindSetting}</span>}</div>
            <Rating value={session.rating} />
            <button className="icon-button" title="Duplicate session" onClick={() => setSessions((items) => [{ ...session, id: Date.now(), date: 'Just now' }, ...items])}><RotateCcw size={16} /></button>
          </article>
        ))}
      </div>
    </>
  )
}

function Insights({ sessions, coffees, remaining, consumed, currentMonth, monthLabel }) {
  const methodRatings = useMemo(() => {
    const methods = {}
    sessions.forEach((session) => {
      if (!methods[session.method]) methods[session.method] = { total: 0, count: 0 }
      methods[session.method].total += session.rating
      methods[session.method].count += 1
    })
    return Object.entries(methods).map(([name, data]) => ({ name, rating: (data.total / data.count).toFixed(1), count: data.count }))
  }, [sessions])
  const purchaseBreakdown = useMemo(() => {
    const monthlyCoffees = coffees.filter((coffee) => coffee.purchaseDate?.slice(0, 7) === currentMonth)
    const byOrigin = new Map()
    const colors = ['#879b80', '#c8a77b', '#9faeaa', '#b08d9b', '#d2ad71', '#8c9fba']

    for (const coffee of monthlyCoffees) {
      const price = Number(coffee.price) || 0
      const origins = coffee.origins?.length ? coffee.origins : [{ country: 'Unknown origin' }]
      const specifiedTotal = origins.reduce((sum, origin) => sum + (Number(origin.sharePercent) || 0), 0)
      const missingCount = origins.filter((origin) => origin.sharePercent == null || origin.sharePercent === '').length
      const remainingShare = Math.max(0, 100 - specifiedTotal)
      const originWeights = origins.map((origin) => {
        if (origin.sharePercent != null && origin.sharePercent !== '') {
          return Number(origin.sharePercent) || 0
        }
        return missingCount ? remainingShare / missingCount : 0
      })
      const totalWeight = originWeights.reduce((sum, weight) => sum + weight, 0)
      origins.forEach((origin, index) => {
        const country = origin.country?.trim() || 'Unknown origin'
        const amount = totalWeight
          ? price * originWeights[index] / totalWeight
          : price / origins.length
        byOrigin.set(country, (byOrigin.get(country) ?? 0) + amount)
      })
    }

    const total = monthlyCoffees.reduce((sum, coffee) => sum + (Number(coffee.price) || 0), 0)
    const items = [...byOrigin.entries()]
      .map(([country, amount]) => ({ country, amount }))
      .sort((left, right) => right.amount - left.amount)
      .map((item, index) => ({ ...item, color: colors[index % colors.length] }))
    const segments = items.reduce((result, item) => {
      const start = result.offset
      result.offset += total ? item.amount / total * 100 : 0
      result.parts.push(`${item.color} ${start}% ${result.offset}%`)
      return result
    }, { offset: 0, parts: [] }).parts

    return {
      total,
      items,
      background: total ? `conic-gradient(${segments.join(', ')})` : '#eeece4',
    }
  }, [coffees, currentMonth])
  const formatCurrency = (amount) => new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)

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
            <div className="donut" style={{ background: purchaseBreakdown.background }}>
              <div><strong>{formatCurrency(purchaseBreakdown.total)}</strong><span>{monthLabel}</span></div>
            </div>
            <div className="spend-legend">
              {purchaseBreakdown.items.length
                ? purchaseBreakdown.items.map((item) => (
                    <div key={item.country}>
                      <i style={{ background: item.color }} />
                      <span>{item.country}</span>
                      <strong>{formatCurrency(item.amount)}</strong>
                    </div>
                  ))
                : <p>No coffee purchases this month</p>}
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

function SettingsPage({
  user,
  onSignOut,
  brewSetups,
  equipment,
  onBrewSetupChange,
  onSaveBrewSetup,
  onAddEquipment,
}) {
  const accountName = user?.signInDetails?.loginId ?? user?.username ?? 'Local preview'
  const [selectedMethod, setSelectedMethod] = useState(brewingMethods[0])
  const [newEquipment, setNewEquipment] = useState({
    name: '',
    equipmentType: 'Grinder',
    grindSettingType: 'clicks',
  })
  const brewSetup = brewSetups[selectedMethod] ?? { ...emptyBrewSetup, brewingMethod: selectedMethod }

  function updateSetup(field, value) {
    onBrewSetupChange(selectedMethod, field, value)
  }

  async function submitEquipment(event) {
    event.preventDefault()
    const saved = await onAddEquipment(newEquipment)
    if (saved) setNewEquipment({ name: '', equipmentType: 'Grinder', grindSettingType: 'clicks' })
  }

  function equipmentSelect(field, label, type) {
    const options = equipment.filter((item) => item.equipmentType === type)
    return (
      <label>{label}
        <div className="select-wrap"><select
          value={brewSetup[field]}
          onChange={(event) => updateSetup(field, event.target.value)}
        >
          <option value="">Not set</option>
          {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select><ChevronDown size={15} /></div>
      </label>
    )
  }

  return (
    <>
      <PageHeader eyebrow="Preferences" title="Settings" />
      <div className="settings-layout">
        <section className="panel settings-panel">
          <h2>Default setup by brew method</h2>
          <p>Each brewing method has its own optional equipment and grinder settings.</p>
          <div className="segmented setup-method-tabs">
            {brewingMethods.map((method) => (
              <button
                type="button"
                key={method}
                className={selectedMethod === method ? 'active' : ''}
                onClick={() => setSelectedMethod(method)}
              >
                {method}
              </button>
            ))}
          </div>
          <div className="settings-grid">
            {equipmentSelect('grinderId', 'GRINDER', 'Grinder')}
            {equipmentSelect('brewerId', 'BREWER', 'Brewer')}
            {equipmentSelect('kettleId', 'KETTLE', 'Kettle')}
            {equipmentSelect('scaleId', 'SCALE', 'Scale')}
            <label>WATER TYPE
              <input value={brewSetup.waterType} onChange={(event) => updateSetup('waterType', event.target.value)} placeholder="Not set" />
            </label>
          </div>
          <button className="primary-button" type="button" onClick={() => onSaveBrewSetup(selectedMethod)}>
            <Check size={17} />Save default setup
          </button>
          <p className="setup-save-note">This only changes the {selectedMethod} setup. The selected grinder controls its grind size unit.</p>
          <form className="add-equipment-form" onSubmit={submitEquipment}>
            <h3>Add equipment</h3>
            <div className="settings-grid">
              <label>EQUIPMENT NAME
                <input required value={newEquipment.name} onChange={(event) => setNewEquipment({ ...newEquipment, name: event.target.value })} placeholder="e.g. Comandante C40" />
              </label>
              <label>TYPE
                <div className="select-wrap"><select value={newEquipment.equipmentType} onChange={(event) => setNewEquipment({ ...newEquipment, equipmentType: event.target.value })}>
                  {equipmentTypes.map((type) => <option key={type}>{type}</option>)}
                </select><ChevronDown size={15} /></div>
              </label>
              {newEquipment.equipmentType === 'Grinder' && (
                <label>GRIND SIZE UNIT
                  <div className="select-wrap"><select value={newEquipment.grindSettingType} onChange={(event) => setNewEquipment({ ...newEquipment, grindSettingType: event.target.value })}>
                    <option value="clicks">Clicks</option>
                    <option value="dial">0.0–9.0 dial</option>
                  </select><ChevronDown size={15} /></div>
                </label>
              )}
            </div>
            <button className="secondary-button" type="submit" disabled={!isAmplifyConfigured}><Plus size={16} />Add equipment</button>
            {!isAmplifyConfigured && <p className="setup-save-note">Connect Amplify to add equipment and save this setup to your account.</p>}
          </form>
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

function CoffeeModal({ coffee, onClose, onSave }) {
  const [photos, setPhotos] = useState(() => (coffee?.images ?? []).map((image) => ({
    path: image.path,
    preview: image.url,
  })))
  const [photoError, setPhotoError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const photoPreviews = useRef(new Set())
  const [form, setForm] = useState(() => ({
    name: coffee?.name ?? '',
    roaster: coffee?.roaster ?? '',
    process: coffee?.process ?? 'Washed',
    weight: coffee?.weight ?? 250,
    price: coffee?.price || '',
    purchaseDate: coffee?.purchaseDate ?? getLocalDateString(),
    status: coffee?.status ?? 'active',
    notes: coffee?.notes ?? '',
    origins: coffee?.origins?.length
      ? coffee.origins.map((origin) => ({
          ...origin,
          country: origin.country ?? '',
          region: origin.region ?? '',
          sharePercent: origin.sharePercent ?? '',
        }))
      : [{ farm: '', country: '', region: '', sharePercent: '' }],
  }))
  const hasInvalidShare = form.origins.some((origin) =>
    origin.sharePercent !== '' && (!Number.isFinite(Number(origin.sharePercent)) || Number(origin.sharePercent) < 0 || Number(origin.sharePercent) > 100)
  )

  useEffect(() => () => {
    photoPreviews.current.forEach((preview) => URL.revokeObjectURL(preview))
  }, [])

  function selectPhotos(event) {
    setPhotoError('')
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (photos.length + selected.length > 5) {
      setPhotoError('Choose up to five coffee bag photos.')
      return
    }
    const invalidType = selected.find((file) => !file.type.startsWith('image/'))
    if (invalidType) {
      setPhotoError('Only image files can be uploaded.')
      return
    }
    const oversized = selected.find((file) => file.size > 10 * 1024 * 1024)
    if (oversized) {
      setPhotoError('Each photo must be 10 MB or smaller.')
      return
    }
    const newPhotos = selected.map((file) => {
      const preview = URL.createObjectURL(file)
      photoPreviews.current.add(preview)
      return { file, preview }
    })
    setPhotos((current) => [...current, ...newPhotos])
  }

  function removePhoto(index) {
    const preview = photos[index]?.preview
    if (preview && photos[index]?.file) {
      URL.revokeObjectURL(preview)
      photoPreviews.current.delete(preview)
    }
    setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))
    setPhotoError('')
  }

  function updateOrigin(index, field, value) {
    setForm((current) => ({
      ...current,
      origins: current.origins.map((origin, originIndex) =>
        originIndex === index ? { ...origin, [field]: value } : origin
      ),
    }))
  }

  function addOrigin() {
    setForm((current) => ({
      ...current,
      origins: [...current.origins, { farm: '', country: '', region: '', sharePercent: '' }],
    }))
  }

  function removeOrigin(index) {
    setForm((current) => ({
      ...current,
      origins: current.origins.filter((_, originIndex) => originIndex !== index),
    }))
  }

  function submit(event) {
    event.preventDefault()
    if (hasInvalidShare || isSaving) return
    setIsSaving(true)
    Promise.resolve(onSave({
      ...form,
      ...(coffee ? {
        id: coffee.id,
        currency: coffee.currency,
        retainedImagePaths: photos.filter((photo) => photo.path).map((photo) => photo.path),
      } : {}),
      photos: photos.filter((photo) => photo.file).map((photo) => photo.file),
    }))
      .then((saved) => {
        if (!saved) setIsSaving(false)
      })
  }
  return (
    <div className="modal-backdrop" onMouseDown={(e) => !isSaving && e.target === e.currentTarget && onClose()}>
      <form className="modal panel coffee-modal" onSubmit={submit}>
        <div className="modal-header">
          <div><p className="panel-kicker">INVENTORY</p><h2>{coffee ? 'Edit coffee bag' : 'Add coffee bag'}</h2><p className="modal-description">{coffee ? 'Update the bag details, origins, and photos.' : 'Add the coffee details and where it was grown.'}</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close" disabled={isSaving}><X size={18} /></button>
        </div>
        <div className="form-grid modal-grid">
          <label><span>Coffee name <b>*</b></span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Konga" /></label>
          <label><span>Roaster <b>*</b></span><input required value={form.roaster} onChange={(e) => setForm({ ...form, roaster: e.target.value })} placeholder="Roaster name" /></label>
          <label><span>Process</span><div className="select-wrap"><select value={form.process} onChange={(e) => setForm({ ...form, process: e.target.value })}><option>Washed</option><option>Natural</option><option>Honey</option></select><ChevronDown size={15} /></div></label>
          <label><span>Bag weight</span><div className="input-unit"><input type="number" min="1" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /><span>g</span></div></label>
          <label><span>Purchase price</span><div className="input-unit"><input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /><span>kr</span></div></label>
          <label><span>Purchase date</span><input type="date" value={form.purchaseDate} onChange={(event) => setForm({ ...form, purchaseDate: event.target.value })} /></label>
          {coffee && <label><span>Status</span><div className="select-wrap"><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="active">Active</option><option value="finished">Finished</option><option value="archived">Archived</option></select><ChevronDown size={15} /></div></label>}
        </div>
        <section className="origin-form-section">
          <div className="origin-section-heading">
            <div><h3>Farms / origins</h3><span>Add one or more farms; blend shares are optional.</span></div>
            <button type="button" className="secondary-button" onClick={addOrigin}><Plus size={15} />Add farm</button>
          </div>
          {form.origins.map((origin, index) => (
            <div className="origin-entry" key={index}>
              <div className="origin-entry-title"><span>Farm {String(index + 1).padStart(2, '0')}</span>{form.origins.length > 1 && <button type="button" className="icon-button origin-remove" onClick={() => removeOrigin(index)} aria-label={`Remove farm ${index + 1}`}><X size={15} /></button>}</div>
              <label><span>Farm name</span><input value={origin.farm} onChange={(event) => updateOrigin(index, 'farm', event.target.value)} placeholder="e.g. La Esperanza" /></label>
              <label><span>Region</span><input value={origin.region} onChange={(event) => updateOrigin(index, 'region', event.target.value)} placeholder="Optional" /></label>
              <label><span>Country</span><input value={origin.country} onChange={(event) => updateOrigin(index, 'country', event.target.value)} placeholder="Optional" /></label>
              <label><span>Share</span><div className="input-unit"><input type="number" min="0" max="100" step="0.1" value={origin.sharePercent} onChange={(event) => updateOrigin(index, 'sharePercent', event.target.value)} placeholder="Optional" /><span>%</span></div></label>
            </div>
          ))}
          {hasInvalidShare && (
            <p className="origin-validation" role="alert">Farm share must be between 0 and 100%.</p>
          )}
        </section>
        <section className="coffee-photos">
          <div className="origin-section-heading">
            <div><h3>Bag photos <span className="optional-label">Optional · up to 5</span></h3><span>Take or choose photos of the coffee bag.</span></div>
          </div>
          {photos.length > 0 && (
            <div className="photo-preview-grid">
              {photos.map((photo, index) => (
                <div className="photo-preview" key={photo.preview}>
                  <img src={photo.preview} alt={`Selected coffee bag photo ${index + 1}`} />
                  <button type="button" className="icon-button" onClick={() => removePhoto(index)} aria-label={`Remove photo ${index + 1}`}><X size={15} /></button>
                </div>
              ))}
            </div>
          )}
          {photos.length < 5 && (
            <label className="photo-upload-button">
              <span><Plus size={16} />{photos.length ? 'Add another photo' : 'Add photos'}</span>
              <input type="file" accept="image/*" capture="environment" multiple onChange={selectPhotos} disabled={!isAmplifyConfigured} />
            </label>
          )}
          {photoError && <p className="origin-validation" role="alert">{photoError}</p>}
          {!isAmplifyConfigured && <p className="photo-help">Photo uploads are available when the Amplify backend is connected.</p>}
        </section>
        <label className="coffee-notes"><span>Notes <small>Optional</small></span><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Tasting notes, variety, or anything else to remember..." /></label>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose} disabled={isSaving}>Cancel</button><button className="primary-button" type="submit" disabled={hasInvalidShare || isSaving}>{isSaving ? 'Saving…' : <>{coffee ? <Check size={17} /> : <Plus size={17} />}{coffee ? 'Save changes' : 'Add coffee bag'}</>}</button></div>
      </form>
    </div>
  )
}

function BrewModal({ coffees, brewSetups, equipment, onClose, onSave }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal brew-modal">
        <div className="modal-header"><div><p className="panel-kicker">BREWING JOURNAL</p><h2>Log a brew</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={18} /></button></div>
        <BrewForm coffees={coffees} onSave={onSave} brewSetups={brewSetups} equipment={equipment} compact />
      </div>
    </div>
  )
}

function EmptyState({ title, copy }) {
  return <div className="empty-state"><Archive size={28} /><h3>{title}</h3><p>{copy}</p></div>
}

export default App
