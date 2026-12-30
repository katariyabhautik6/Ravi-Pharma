import { useEffect, useState } from 'react'
import { useStore, signIn, signOut, today } from './store.js'
import { Icon, Field, Menu, Modal } from './ui.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Billing from './pages/Billing.jsx'
import Products from './pages/Products.jsx'
import Purchases from './pages/Purchases.jsx'
import Orders from './pages/Orders.jsx'
import Tasks from './pages/Tasks.jsx'
import Tenders from './pages/Tenders.jsx'
import Contacts from './pages/Contacts.jsx'
import Reports from './pages/Reports.jsx'
import Users from './pages/Users.jsx'

// Sidebar: single links, and groups that open and close.
const MENU = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { label: 'Sales', icon: 'billing', items: [['billing', 'Billing'], ['orders', 'Delivery']] },
  { label: 'Inventory', icon: 'products', items: [['products', 'Stock & rates'], ['purchases', 'Purchases']] },
  { label: 'Work', icon: 'tasks', items: [['tasks', 'Pending work'], ['tenders', 'Tenders']] },
  { id: 'contacts', label: 'Parties', icon: 'contacts' },
  { id: 'reports', label: 'Reports', icon: 'reports' },
  { id: 'users', label: 'Settings', icon: 'users' },
]
// Shortcuts in the phone's bottom bar.
const QUICK = [['dashboard', 'Dashboard', 'dashboard'], ['billing', 'Billing', 'billing'], ['products', 'Stock', 'products'], ['orders', 'Delivery', 'orders']]

// Staff see only the pages marked staff: true (billing only).
const PAGES = [
  { id: 'dashboard', label: 'Dashboard', page: Dashboard },
  { id: 'billing', label: 'Billing', page: Billing, staff: true },
  { id: 'products', label: 'Stock & rates', page: Products },
  { id: 'purchases', label: 'Purchases', page: Purchases },
  { id: 'orders', label: 'Delivery', page: Orders },
  { id: 'tasks', label: 'Pending work', page: Tasks },
  { id: 'tenders', label: 'Tenders', page: Tenders },
  { id: 'contacts', label: 'Doctors & parties', page: Contacts },
  { id: 'reports', label: 'Reports', page: Reports },
  { id: 'users', label: 'Users & settings', page: Users },
]

function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => (setHash(location.hash), window.scrollTo(0, 0))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash.replace(/^#\/?/, '')
}

function Login() {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [error, setError] = useState('')
  const fillRole = (username, password) => {
    setU(username)
    setP(password)
    setError('')
  }
  const submit = (e) => {
    e.preventDefault()
    if (!signIn(u, p)) setError('Wrong user ID or password, or the account is disabled.')
    else location.hash = ''
  }
  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <img src="./icon.svg" alt="" width="48" height="48" />
        <h1>Ravi Pharma</h1>
        <p className="muted">Sign in to continue</p>
        <div className="role-picks" role="group" aria-label="Select role">
          <button
            type="button"
            className={'btn role-btn' + (u === 'admin' && p === 'admin123' ? ' on' : '')}
            onClick={() => fillRole('admin', 'admin123')}
          >
            Admin
          </button>
          <button
            type="button"
            className={'btn role-btn' + (u === 'staff' && p === 'staff123' ? ' on' : '')}
            onClick={() => fillRole('staff', 'staff123')}
          >
            Staff
          </button>
        </div>
        <Field label="User ID">
          <input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" autoCapitalize="none" required />
        </Field>
        <Field label="Password">
          <input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary block">Sign in</button>
      </form>
    </main>
  )
}

function TopSearch({ state, isAdmin }) {
  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const match = (t) => t.toLowerCase().includes(term)
  const hits = !term ? [] : [
    ...(isAdmin ? state.products.filter((p) => match(p.name + ' ' + p.company)).map((p) => [p.name, 'Product', 'products/' + p.id]) : []),
    ...state.bills.filter((b) => match(b.number + ' ' + b.customer)).map((b) => [`${b.number} · ${b.customer}`, 'Bill', 'billing/' + b.id]),
    ...(isAdmin ? state.contacts.filter((c) => match(c.name)).map((c) => [c.name, c.role, 'contacts']) : []),
  ].slice(0, 7)
  const go = (to) => (setQ(''), (location.hash = '#/' + to))
  return (
    <div className="top-search">
      <Icon name="search" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => (e.key === 'Enter' && hits[0] ? go(hits[0][2]) : e.key === 'Escape' && setQ(''))}
        placeholder={isAdmin ? 'Search products, bills or parties...' : 'Search bills or customers...'} aria-label="Search" />
      {term && (
        <div className="popup">
          {hits.map(([label, kind, to], i) => <button key={i} onClick={() => go(to)}><span>{label}</span><small>{kind}</small></button>)}
          {!hits.length && <p className="muted">No matches.</p>}
        </div>
      )}
    </div>
  )
}

export default function App() {
  const state = useStore()
  const route = useRoute()
  const [open, setOpen] = useState(false)
  const [help, setHelp] = useState(false)
  const [closed, setClosed] = useState({})
  const [dark, setDark] = useState(() => localStorage.getItem('ravi-pharma-dark') === '1')
  useEffect(() => {
    setOpen(false)
    // Reopen the group holding the page just visited.
    const group = MENU.find((m) => m.items?.some(([i]) => i === route.split('/')[0]))
    if (group) setClosed((c) => ({ ...c, [group.label]: false }))
  }, [route])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('ravi-pharma-dark', dark ? '1' : '0')
  }, [dark])

  const user = state.users.find((u) => u.id === state.userId && u.active)
  if (!user) return <Login />

  const isAdmin = user.role === 'admin'
  const allowed = PAGES.filter((p) => isAdmin || p.staff)
  const [id, param] = route.split('/')
  const current = allowed.find((p) => p.id === id) || allowed[0]
  const Page = current.page
  const can = (i) => allowed.some((p) => p.id === i)
  // A group left with one page for this user shows as a plain link.
  const menu = MENU.flatMap((m) => {
    if (!m.items) return can(m.id) ? [m] : []
    const items = m.items.filter(([i]) => can(i))
    return items.length > 1 ? [{ ...m, items }] : items.map(([id, label]) => ({ id, label, icon: m.icon }))
  })
  const link = (i, label, icon) => (
    <a key={i} href={'#/' + i} className={i === current.id ? 'on' : ''} aria-current={i === current.id ? 'page' : undefined}>
      {icon && <Icon name={icon} size={18} />} {label}
    </a>
  )

  const tasks = isAdmin ? state.tasks.filter((t) => !t.done).map((t) => [t.title, () => (location.hash = '#/tasks')]) : []
  const alerts = isAdmin ? [
    ...state.products.filter((p) => p.stock <= p.reorder).map((p) => [`Low stock: ${p.name}`, () => (location.hash = '#/products/' + p.id)]),
    ...state.products.filter((p) => p.expiry && p.expiry < today().slice(0, 7)).map((p) => [`Expired: ${p.name}`, () => (location.hash = '#/products/' + p.id)]),
  ] : []
  const bubble = (icon, items, label) => (
    <Menu label={label} items={items.length ? items : [['Nothing pending', () => {}]]} className="icon-btn bubble"
      trigger={<><Icon name={icon} />{items.length > 0 && <i />}</>} />
  )

  return (
    <div className="page">
      <div className="shell">
        <aside className={'sidebar' + (open ? ' open' : '')}>
          <div className="brand">
            <span>RP</span>
            <strong>Ravi Pharma</strong>
          </div>
          <nav>
            {menu.map((m) => (!m.items ? link(m.id, m.label, m.icon) : (
              <div key={m.label} className="nav-group">
                <button type="button" className={'nav-btn group' + (m.items.some(([i]) => i === current.id) ? ' active' : '')}
                  aria-expanded={!closed[m.label]} onClick={() => setClosed({ ...closed, [m.label]: !closed[m.label] })}>
                  <Icon name={m.icon} size={18} /> {m.label} <Icon name="down" size={14} />
                </button>
                {!closed[m.label] && <div className="sub-nav">{m.items.map(([i, label]) => link(i, label))}</div>}
              </div>
            )))}
          </nav>
          <button className="nav-btn logout" onClick={signOut}><Icon name="logout" size={18} /> Logout</button>
        </aside>
        {open && <div className="scrim" onClick={() => setOpen(false)} />}
        <div className="main">
          <div className="topbar">
            <TopSearch state={state} isAdmin={isAdmin} />
            <div className="pill theme">
              {[['moon', true, 'Dark theme'], ['sun', false, 'Light theme']].map(([icon, value, label]) => (
                <button key={icon} className={'icon-btn' + (dark === value ? ' on' : '')} onClick={() => setDark(value)} aria-label={label} aria-pressed={dark === value}>
                  <Icon name={icon} />
                </button>
              ))}
            </div>
            {isAdmin && <div className="pill">{bubble('chat', tasks, 'Pending work')}{bubble('bell', alerts, 'Stock alerts')}</div>}
            <Menu label="Account" className="user-chip" items={[['How it works', () => setHelp(true)], ['Logout', signOut]]}
              trigger={<><span className="avatar">{user.name[0]}</span><span><b>{user.name}</b><small>{isAdmin ? 'Admin' : 'Billing staff'}</small></span><Icon name="down" size={14} /></>} />
          </div>
          <main className="content">
            <div key={current.id + '/' + (param || '')} className="page-view">
              <Page key={current.id} param={param} isAdmin={isAdmin} />
            </div>
          </main>
        </div>
      </div>
      <nav className="bottom-nav">
        {QUICK.filter(([i]) => can(i)).map(([i, label, icon]) => (
          <a key={i} href={'#/' + i} className={i === current.id ? 'on' : ''}>
            <Icon name={icon} size={20} />
            <span>{label}</span>
          </a>
        ))}
        <button onClick={() => setOpen(true)}>
          <Icon name="menu" size={20} />
          <span>More</span>
        </button>
      </nav>
      {help && (
        <Modal title="How it works" onClose={() => setHelp(false)}>
          <ol className="help">
            <li>Add products and rates in Stock &amp; rates, or import them from Excel.</li>
            <li>Record purchases to add stock.</li>
            <li>Make a bill: the rate fills in and stock goes down.</li>
            <li>Move each order to dispatched and delivered in Delivery.</li>
            <li>Track pending work, tender remarks and purchase / sale / net reports.</li>
          </ol>
        </Modal>
      )}
    </div>
  )
}
