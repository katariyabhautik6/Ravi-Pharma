import { useState } from 'react'
import { useStore, today, round, lineValue } from '../store.js'
import { Sheet, Badge, Icon, Menu, Select, money, fmtDate, daysAgo, downloadCsv } from '../ui.jsx'
import { billActions } from './Billing.jsx'
import { AreaChart, GroupedBars, Donut, HBars, Sparkline, compact } from '../charts.jsx'

const sum = (list, f) => round(list.reduce((s, x) => s + f(x), 0))

// The last n calendar months as {key: 'YYYY-MM', label, title}
const months = (n) =>
  [...Array(n)].map((_, i) => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - (n - 1 - i))
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleDateString('en-IN', { month: 'short' }),
      title: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    }
  })
const days = (n) =>
  [...Array(n)].map((_, i) => {
    const key = daysAgo(n - 1 - i)
    return { key, label: new Date(key + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), title: fmtDate(key) }
  })

const RANGES = { 'Last 6 months': () => months(6), 'Last 30 days': () => days(30), 'Last 7 days': () => days(7) }

function Card({ title, subtitle, actions, children }) {
  return (
    <section className="card pad chart-card">
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="actions">{actions}</div>
      </div>
      {children}
    </section>
  )
}

const DataMenu = ({ label, file, rows }) => (
  <Menu label={label + ' options'} className="icon-btn" trigger={<Icon name="dots" />} items={[['Download data', () => downloadCsv(file, rows)]]} />
)

export default function Dashboard() {
  const { bills, products, purchases, tasks, users, userId } = useStore()
  const [range, setRange] = useState('Last 6 months')
  const user = users.find((u) => u.id === userId)
  const live = bills.filter((b) => !b.cancelled)
  const hour = new Date().getHours()

  const month = today().slice(0, 7)
  const soonDate = new Date()
  soonDate.setDate(1)
  soonDate.setMonth(soonDate.getMonth() + 3)
  const soon = `${soonDate.getFullYear()}-${String(soonDate.getMonth() + 1).padStart(2, '0')}`
  const low = products.filter((p) => p.stock <= p.reorder)
  const expiring = products.filter((p) => p.expiry && p.expiry >= month && p.expiry <= soon)
  const units = products.reduce((s, p) => s + p.stock, 0)
  const todayBills = live.filter((b) => b.date === today())
  const pending = tasks.filter((t) => !t.done)

  const salesIn = (key) => sum(live.filter((b) => b.date.startsWith(key)), (b) => b.total)
  const six = months(6)
  const revenueByMonth = six.map((m) => salesIn(m.key))
  const ordersByMonth = six.map((m) => live.filter((b) => b.date.startsWith(m.key)).length)
  const lastMonth = revenueByMonth[4]
  const change = lastMonth ? Math.round(((revenueByMonth[5] - lastMonth) / lastMonth) * 100) : null
  const next6 = [...Array(6)].map((_, i) => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() + i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return products.filter((p) => p.expiry === key).length
  })

  const tiles = [
    { label: 'Total Revenue', value: compact(sum(live, (b) => b.total)), note: 'All bills, with GST', tag: change === null ? null : `${change >= 0 ? '↑' : '↓'} ${Math.abs(change)}%`, tone: change >= 0 ? 'good' : 'bad', icon: 'reports', color: 'blue', spark: revenueByMonth, to: 'reports' },
    { label: 'Medicines in Stock', value: units.toLocaleString('en-IN'), note: `${products.length} products`, icon: 'products', color: 'teal', meter: products.length ? (products.length - low.length) / products.length : 0, meterLabel: 'above reorder level', to: 'products' },
    { label: 'Total Orders', value: live.length, note: `${live.filter((b) => b.delivery !== 'Delivered').length} awaiting delivery`, icon: 'billing', color: 'green', spark: ordersByMonth, to: 'orders' },
    { label: 'Low Stock Alerts', value: low.length, note: 'Needs reorder', icon: 'alert', color: 'amber', meter: products.length ? low.length / products.length : 0, meterLabel: 'of products', to: 'products' },
    { label: 'Expiring Soon', value: expiring.length, note: 'Within 3 months', icon: 'calendar', color: 'red', spark: next6, to: 'products' },
    { label: "Today's Sales", value: compact(sum(todayBills, (b) => b.total)), note: `${todayBills.length} bill(s) today`, icon: 'purchases', color: 'blue', spark: days(14).map((d) => salesIn(d.key)), to: 'billing' },
  ]

  // revenue card
  const buckets = RANGES[range]()
  const inRange = (x) => buckets.some((b) => x.date.startsWith(b.key))
  const rangeBills = live.filter(inRange)
  const trendData = buckets.map((b) => ({ ...b, value: salesIn(b.key) }))
  const figures = [
    ['Revenue', sum(rangeBills, (b) => b.total)],
    ['Margin', sum(rangeBills, (b) => sum(b.items, (i) => lineValue(i) - i.cost * (i.qty + (i.free || 0))))],
    ['Purchases', sum(purchases.filter(inRange), (p) => p.amount)],
    ['Unpaid', sum(rangeBills.filter((b) => !b.paid), (b) => b.total)],
  ]

  // inventory by dosage form, five largest then "Other"
  const byForm = {}
  products.forEach((p) => p.stock > 0 && (byForm[p.form || 'Other'] = (byForm[p.form || 'Other'] || 0) + p.stock))
  const sorted = Object.entries(byForm).filter(([n]) => n !== 'Other').sort((a, b) => b[1] - a[1])
  const rest = sorted.slice(5).reduce((s, [, v]) => s + v, byForm.Other || 0)
  const slices = [...sorted.slice(0, 5).map(([name, value]) => ({ name, value })), ...(rest ? [{ name: 'Other', value: rest }] : [])]

  const salesVsPurchases = six.map((m, i) => ({ ...m, values: [revenueByMonth[i], sum(purchases.filter((p) => p.date.startsWith(m.key)), (p) => p.amount)] }))

  const sold = {}
  live.forEach((b) =>
    b.items.forEach((i) => {
      const r = (sold[i.productId] ||= { name: i.name, value: 0, qty: 0 })
      r.value += lineValue(i)
      r.qty += i.qty
    }),
  )
  const top = Object.values(sold).sort((a, b) => b.value - a.value).slice(0, 5).map((r) => ({ name: r.name, value: round(r.value), note: `${r.qty} units sold` }))

  return (
    <>
      <section className="hero">
        <svg className="hero-pill" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(40 50 50)" strokeWidth="7" strokeLinecap="round"><rect x="31" y="8" width="38" height="84" rx="19" /><path d="M31 50h38" /></g></svg>
        <span className="hero-chip">{fmtDate(today())}</span>
        <h1>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {user?.name}</h1>
        <p>Watch stock levels, bill customers, track deliveries and follow up pending work from one screen.</p>
        <div className="hero-actions">
          <a className="btn" href="#/billing/new"><Icon name="plus" /> New Bill</a>
          <a className="btn ghost" href="#/products/new"><Icon name="plus" /> Add Medicine</a>
          <a className="btn ghost" href="#/reports"><Icon name="reports" /> Reports</a>
          <span><Icon name="billing" /> {todayBills.length} bill(s) today</span>
          <span><Icon name="tasks" /> {pending.length} pending task(s)</span>
        </div>
      </section>

      <div className="tiles">
        {tiles.map((t) => (
          <a key={t.label} className={'card tile ' + t.color} href={'#/' + t.to}>
            <div className="tile-top">
              <span><Icon name={t.icon} size={18} /></span>
              {t.tag && <b className={'badge ' + t.tone} title="This month against last month">{t.tag}</b>}
            </div>
            <small>{t.label}</small>
            <strong>{t.value}</strong>
            <small>{t.note}</small>
            {t.spark ? <Sparkline values={t.spark} color="var(--tile)" /> : (
              <div className="meter" title={`${Math.round(t.meter * 100)}% ${t.meterLabel}`}><i style={{ width: t.meter * 100 + '%' }} /></div>
            )}
          </a>
        ))}
      </div>

      <div className="dash-row">
        <Card title="Revenue Performance" subtitle="Sales, margin, purchases and unpaid bills"
          actions={<>
            <Select className="range" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Period">{Object.keys(RANGES).map((r) => <option key={r}>{r}</option>)}</Select>
            <DataMenu label="Revenue" file="revenue.csv" rows={[['Period', 'Revenue'], ...trendData.map((d) => [d.title, d.value])]} />
          </>}>
          <div className="figures">
            {figures.map(([label, value]) => <div key={label}><small>{label}</small><b title={money(value)}>{compact(value)}</b></div>)}
          </div>
          <AreaChart data={trendData} name="Revenue" />
        </Card>
        <Card title="Inventory Distribution" subtitle="Units in stock by dosage form"
          actions={<DataMenu label="Inventory" file="inventory.csv" rows={[['Dosage form', 'Units'], ...slices.map((s) => [s.name, s.value])]} />}>
          <Donut slices={slices} unit="stock" />
        </Card>
      </div>

      <div className="dash-row">
        <Card title="Sales vs Purchases" subtitle="Last 6 months"
          actions={<DataMenu label="Sales vs purchases" file="sales-vs-purchases.csv" rows={[['Month', 'Sales', 'Purchases'], ...salesVsPurchases.map((d) => [d.title, ...d.values])]} />}>
          <GroupedBars data={salesVsPurchases} series={[{ name: 'Sales', color: 'var(--brand)' }, { name: 'Purchases', color: '#d97706' }]} />
        </Card>
        <Card title="Top Selling Medicines" subtitle="By sales value, before GST"
          actions={<DataMenu label="Top medicines" file="top-medicines.csv" rows={[['Product', 'Sales', 'Units'], ...top.map((r) => [r.name, r.value, r.note])]} />}>
          <HBars rows={top} />
        </Card>
      </div>

      <div className="dash-row">
        <Sheet
          title="Recent Bills"
          rows={live.slice(0, 5)}
          {...billActions(true)}
          columns={[
            { label: 'Bill ID', render: (b) => <span className="id">{b.number}</span> },
            { label: 'Customer', render: (b) => <b>{b.customer}</b> },
            { label: 'Amount', num: true, render: (b) => money(b.total) },
            { label: 'Status', render: (b) => <DeliveryBadge value={b.delivery} /> },
          ]}
        />
        <Card title="Needs Attention" subtitle="Low stock, expiry and pending work">
          <ul className="list">
            {low.slice(0, 3).map((p) => <li key={p.id}><a href={'#/products/' + p.id}>{p.name}</a><Badge tone="warn">{p.stock} left</Badge></li>)}
            {expiring.slice(0, 2).map((p) => <li key={'e' + p.id}><a href={'#/products/' + p.id}>{p.name}</a><Badge tone="bad">Exp {p.expiry}</Badge></li>)}
            {pending.slice(0, 3).map((t) => <li key={t.id}><a href="#/tasks">{t.title}</a><Badge tone={t.due && t.due < today() ? 'bad' : 'info'}>{fmtDate(t.due)}</Badge></li>)}
            {!low.length && !expiring.length && !pending.length && <li className="muted">All clear.</li>}
          </ul>
        </Card>
      </div>
    </>
  )
}

export function DeliveryBadge({ value }) {
  return <Badge tone={value === 'Delivered' ? 'good' : value === 'Dispatched' ? 'warn' : 'info'}>{value}</Badge>
}
