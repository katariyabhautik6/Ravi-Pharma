import { useEffect, useRef, useState } from 'react'
import { today } from './store.js'

export const money = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0)
export const fmtDate = (s) =>
  s ? new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
export const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const PATHS = {
  dashboard: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  billing: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  products: 'M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10',
  purchases: 'M3 4h2l2 12h11l2-8H6M9 20h.01M17 20h.01',
  orders: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19h.01M17 19h.01',
  tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  tenders: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  reports: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  contacts: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 4a4 4 0 010 7M18 15a6 6 0 014 6',
  users: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  logout: 'M9 4H4v16h5M15 8l4 4-4 4M19 12H9',
  help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 115 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  chat: 'M21 12a9 9 0 01-13 8l-5 1 1-5a9 9 0 1117-4z',
  bell: 'M6 16V10a6 6 0 0112 0v6l2 2H4zM10 21h4',
  down: 'M6 9l6 6 6-6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  export: 'M12 4v11M8 11l4 4 4-4M4 20h16',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  filter: 'M3 5h18l-7 8v6l-4-2v-4z',
  sort: 'M4 7h10M4 12h7M4 17h4M18 6v12M15 15l3 3 3-3',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  check: 'M4 12l5 5L20 6',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  rupee: 'M7 5h10M7 9h10M9 5c6 0 6 8 0 8H7l7 7',
}

export function Icon({ name, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' || name === 'dots' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/* A button that opens a small floating list. items: [label, run] */
export function Menu({ items, trigger, className = '', label }) {
  const [pos, setPos] = useState(null)
  const wrapRef = useRef(null)
  useEffect(() => {
    if (!pos) return
    const down = (e) => {
      if (!wrapRef.current?.contains(e.target)) setPos(null)
    }
    const esc = (e) => e.key === 'Escape' && setPos(null)
    const shut = () => setPos(null)
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', esc)
    addEventListener('resize', shut)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', esc)
      removeEventListener('resize', shut)
    }
  }, [pos])
  const toggle = (e) => {
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    const top = r.bottom + 260 > innerHeight && r.top > 260 ? undefined : r.bottom + 6
    setPos(pos ? null : { top, bottom: top === undefined ? innerHeight - r.top + 6 : undefined, left: Math.max(8, Math.min(r.left, innerWidth - 228)) })
  }
  return (
    <span ref={wrapRef} className="menu-wrap">
      <button type="button" className={className} onClick={toggle} aria-label={label} aria-expanded={!!pos}>{trigger}</button>
      {pos && (
        <div className="popup" style={pos}>
          {items.map(([text, run], i) => (
            <button type="button" key={i} onClick={(e) => (e.stopPropagation(), setPos(null), run())}>{text}</button>
          ))}
        </div>
      )}
    </span>
  )
}

function readOptions(children, out = []) {
  for (const c of Array.isArray(children) ? children : [children]) {
    if (!c) continue
    if (Array.isArray(c)) readOptions(c, out)
    else if (c.props && 'children' in c.props && c.type !== 'option') readOptions(c.props.children, out)
    else if (c.props) {
      const text = Array.isArray(c.props.children) ? c.props.children.join('') : String(c.props.children ?? '')
      const value = 'value' in c.props ? String(c.props.value) : text
      out.push({ value, label: text, disabled: !!c.props.disabled })
    }
  }
  return out
}

export function Select({ value, onChange, children, className = '', disabled, required, 'aria-label': ariaLabel }) {
  const [pos, setPos] = useState(null)
  const wrapRef = useRef(null)
  const options = readOptions(children)
  const current = options.find((o) => o.value === String(value ?? '')) || options[0]

  useEffect(() => {
    if (!pos) return
    const down = (e) => {
      if (!wrapRef.current?.contains(e.target)) setPos(null)
    }
    const esc = (e) => e.key === 'Escape' && setPos(null)
    const shut = () => setPos(null)
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', esc)
    addEventListener('resize', shut)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', esc)
      removeEventListener('resize', shut)
    }
  }, [pos])

  const toggle = (e) => {
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    const w = Math.max(r.width, 180)
    const top = r.bottom + 260 > innerHeight && r.top > 260 ? undefined : r.bottom + 6
    setPos(pos ? null : {
      top,
      bottom: top === undefined ? innerHeight - r.top + 6 : undefined,
      left: Math.max(8, Math.min(r.left, innerWidth - w - 8)),
      minWidth: w,
      maxWidth: Math.min(380, innerWidth - 16),
    })
  }

  return (
    <span ref={wrapRef} className={'select-wrap' + (className ? ' ' + className : '')}>
      <button type="button" className={'select-btn' + (className ? ' ' + className : '')} disabled={disabled}
        onClick={toggle} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={!!pos}>
        <span>{current?.label || ''}</span>
        <Icon name="down" size={14} />
      </button>
      {required && <input tabIndex={-1} className="sr-input" value={value ?? ''} onChange={() => {}} required aria-hidden="true" />}
      {pos && (
        <div className="popup select-popup" role="listbox" style={pos}>
          {options.map((o, i) => {
            const active = o.value === String(value ?? '')
            return (
              <button type="button" key={o.value + ':' + i} role="option" aria-selected={active} disabled={o.disabled}
                className={active ? 'on' : ''}
                onClick={(e) => (e.stopPropagation(), setPos(null), onChange?.({ target: { value: o.value } }))}>
                <span>{o.label}</span>
                {active && <Icon name="check" size={14} />}
              </button>
            )
          })}
        </div>
      )}
    </span>
  )
}

const Dropdown = ({ icon, label, items }) => (
  <Menu className="btn" label={label} items={items} trigger={<><Icon name={icon} />{label}<Icon name="down" size={14} /></>} />
)

export function Header({ title, subtitle, onExport, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      <div className="actions">
        {onExport && <button className="btn" onClick={onExport}><Icon name="export" />Export CSV</button>}
        {children}
      </div>
    </header>
  )
}

/* Change in record count: last 30 days against the 30 before. Hidden when there is too little to compare. */
export function trend(list, dateOf) {
  const a = daysAgo(30), b = daysAgo(60)
  const now = list.filter((x) => dateOf(x) > a).length
  const before = list.filter((x) => dateOf(x) > b && dateOf(x) <= a).length
  return before >= 5 ? Math.round(((now - before) / before) * 100) : null
}

export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map((s) => (
        <div key={s.label} className="card stat">
          <div className="stat-head">
            <span className={'dot ' + s.color}><Icon name={s.icon} /></span>
            <span>{s.label}</span>
            {s.to && <Menu label={s.label + ' options'} className="icon-btn" trigger={<Icon name="dots" />} items={[['View records', () => (location.hash = '#/' + s.to)]]} />}
          </div>
          <strong>{s.value}</strong>
          <div className="stat-note">
            {s.delta != null && <b className={'badge ' + (s.delta >= 0 ? 'good' : 'bad')}>{s.delta >= 0 ? '↑' : '↓'} {Math.abs(s.delta)}%</b>}
            <span>{s.delta != null ? 'vs previous 30 days' : s.note}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

const PERIODS = [['All dates', null], ['Today', 0], ['Last 7 days', 6], ['Last 30 days', 29], ['Last 1 year', 364]]
const PAGE = 8

/* Filter row plus table card. columns: [{label, num, render}]. statuses: [{label, test}].
   edit(row) -> [label, run] for the pencil button. menu(row) -> more [label, run] entries. */
export function Sheet({ title, rows: all, columns, statuses = [], initial, dateOf, amountOf, group, text, total, onRow, edit, menu, empty = 'No records found.' }) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(initial || 'All')
  const [period, setPeriod] = useState('All dates')
  const [pick, setPick] = useState('')
  const [sort, setSort] = useState('Default')
  const [page, setPage] = useState(1)
  const reset = (set) => (v) => (set(v), setPage(1))

  const test = statuses.find((s) => s.label === status)?.test
  const back = PERIODS.find((p) => p[0] === period)[1]
  let rows = all.filter(
    (r) =>
      (!test || test(r)) &&
      (back === null || (dateOf(r) >= daysAgo(back) && dateOf(r) <= today())) &&
      (!pick || group.of(r) === pick) &&
      (!text || text(r).toLowerCase().includes(q.trim().toLowerCase())),
  )
  const sorts = ['Default', ...(dateOf ? ['Newest first', 'Oldest first'] : []), ...(amountOf ? ['Amount: high to low', 'Amount: low to high'] : [])]
  if (sort !== 'Default') {
    const byDate = sort.endsWith('first')
    const dir = sort === 'Oldest first' || sort.endsWith('low to high') ? 1 : -1
    rows = [...rows].sort((a, b) => dir * (byDate ? dateOf(a).localeCompare(dateOf(b)) : amountOf(a) - amountOf(b)))
  }
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pages)
  const shown = rows.slice((current - 1) * PAGE, current * PAGE)
  const actions = onRow || edit || menu

  return (
    <>
      {text && (
        <div className="toolbar">
          <label className="filter-search">
            <Icon name="search" />
            <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search this list" aria-label="Search this list" />
          </label>
          {dateOf && <Dropdown icon="calendar" label={period === 'All dates' ? 'Date' : period} items={PERIODS.map(([p]) => [p, () => reset(setPeriod)(p)])} />}
          {statuses.length > 0 && (
            <Dropdown icon="filter" label={status === 'All' ? 'Status' : status}
              items={[{ label: 'All' }, ...statuses].map((s) => [`${s.label} (${s.test ? all.filter(s.test).length : all.length})`, () => reset(setStatus)(s.label)])} />
          )}
          {group && (
            <Dropdown icon="contacts" label={pick || group.label}
              items={[['All', () => reset(setPick)('')], ...[...new Set(all.map(group.of).filter(Boolean))].sort().map((v) => [v, () => reset(setPick)(v)])]} />
          )}
          {sorts.length > 1 && (
            <span className="push"><Dropdown icon="sort" label={sort === 'Default' ? 'Sort' : sort} items={sorts.map((s) => [s, () => reset(setSort)(s)])} /></span>
          )}
        </div>
      )}
      <section className="card sheet">
        <div className="sheet-head">
          <h2>{title}</h2>
          {total && <span>Total <b>{total(rows)}</b></span>}
        </div>
        {!rows.length && <div className="empty">{empty}</div>}
        {rows.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => <th key={c.label} className={c.num ? 'num' : ''}>{c.label}</th>)}
                  {actions && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => {
                  const action = edit?.(row)
                  const items = [...(onRow ? [['View details', () => onRow(row)]] : []), ...(action ? [action] : []), ...(menu?.(row) || [])]
                  return (
                    <tr key={row.id} className={onRow ? 'clickable' : ''} onClick={onRow && (() => onRow(row))}>
                      {columns.map((c) => (
                        <td key={c.label} data-label={c.label} className={c.num ? 'num amount' : ''}>{c.render(row)}</td>
                      ))}
                      {actions && (
                        <td data-label="Actions" onClick={(e) => e.stopPropagation()}>
                          <div className="row-actions">
                            {onRow && <button className="act view" onClick={() => onRow(row)} aria-label="View details" title="View details"><Icon name="eye" size={14} /></button>}
                            {action && <button className="act edit" onClick={action[1]} aria-label={action[0]} title={action[0]}><Icon name="pencil" size={14} /></button>}
                            {items.length > 0 && <Menu className="act" label="More actions" trigger={<Icon name="more" size={14} />} items={items} />}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="pager">
          <span>Showing {rows.length ? (current - 1) * PAGE + 1 : 0}-{Math.min(current * PAGE, rows.length)} of {rows.length} records</span>
          <div>
            {[['«', 1], ['‹', current - 1], ...[...Array(pages)].map((_, i) => [i + 1, i + 1]).filter(([n]) => Math.abs(n - current) < 3), ['›', current + 1], ['»', pages]].map(([label, to], i) => (
              <button key={i} disabled={to < 1 || to > pages} onClick={() => setPage(to)} className={label === current ? 'on' : ''}>{label}</button>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={'badge ' + tone}>{children}</span>
}

export function Field({ label, wide, children }) {
  return (
    <label className={'field' + (wide ? ' wide' : '')}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog ref={ref} className="modal" onCancel={(e) => (e.preventDefault(), onClose())}>
      <div className="modal-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  )
}

/* A form in a modal. `onSave` receives the values and may throw to show a message. */
export function FormModal({ title, initial, onSave, onClose, children, submitLabel = 'Save', view, onEdit, onDelete, extra }) {
  const [values, setValues] = useState(initial)
  const [error, setError] = useState('')
  const bind = (key, type) => ({
    value: values[key] ?? '',
    type: type || 'text',
    onChange: (e) => {
      const v = e.target.value
      setValues((old) => ({ ...old, [key]: type === 'number' && v !== '' ? Number(v) : v }))
    },
  })
  const submit = (e) => {
    e.preventDefault()
    try {
      onSave(values)
      onClose()
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <fieldset className="bare" disabled={view}><div className="form-grid">{children(bind, values, setValues)}</div></fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-foot">
          {onDelete && <button key="delete" type="button" className="btn danger foot-left" onClick={onDelete}>Delete</button>}
          <button key="close" type="button" className="btn" onClick={onClose}>{view ? 'Close' : 'Cancel'}</button>
          {!view && <button key="save" className="btn primary">{submitLabel}</button>}
          {view && onEdit && <button key="edit" type="button" className="btn primary" onClick={onEdit}>Edit</button>}
        </div>
      </form>
      {extra}
    </Modal>
  )
}

export function downloadCsv(filename, rows) {
  // Prefix formula-like text so Excel does not execute it.
  const cell = (v) => {
    let s = String(v ?? '')
    if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s
    return '"' + s.replace(/"/g, '""') + '"'
  }
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
