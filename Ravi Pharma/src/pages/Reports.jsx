import { useState } from 'react'
import { useStore, today, round, lineValue } from '../store.js'
import { Header, Stats, Sheet, Field, money, downloadCsv } from '../ui.jsx'

export default function Reports() {
  const { bills, purchases, contacts, products } = useStore()
  const [from, setFrom] = useState(today().slice(0, 8) + '01')
  const [to, setTo] = useState(today())
  const inRange = (x) => x.date >= from && x.date <= to
  const sales = bills.filter((b) => !b.cancelled && inRange(b))
  const bought = purchases.filter(inRange)
  const sum = (list, f) => round(list.reduce((s, x) => s + f(x), 0))

  const saleTotal = sum(sales, (b) => b.total)
  const purchaseTotal = sum(bought, (p) => p.amount)
  const margin = sum(sales, (b) => b.items.reduce((s, i) => s + lineValue(i) - i.cost * (i.qty + (i.free || 0)), 0))

  const rowsByProduct = {}
  const row = (id, name) => (rowsByProduct[id] ||= { id, name, bought: 0, sold: 0, purchase: 0, sale: 0 })
  bought.forEach((p) => {
    const r = row(p.productId, p.name)
    r.bought += p.qty
    r.purchase += p.amount
  })
  sales.forEach((b) =>
    b.items.forEach((i) => {
      const r = row(i.productId, i.name)
      r.sold += i.qty + (i.free || 0)
      r.sale += lineValue(i)
    }),
  )
  const productRows = Object.values(rowsByProduct)
    .map((r) => ({ ...r, stock: products.find((p) => p.id === r.id)?.stock ?? '—' }))
    .sort((a, b) => b.sale - a.sale)

  const groups = {}
  sales.forEach((b) => {
    const c = contacts.find((x) => x.id === b.contactId)
    const key = c?.id || 'name:' + b.customer
    const g = (groups[key] ||= { id: key, name: b.customer, role: c?.role || 'Other', orders: 0, revenue: 0 })
    g.orders++
    g.revenue += b.total
  })
  const partyRows = Object.values(groups).sort((a, b) => b.revenue - a.revenue)

  const exportCsv = () =>
    downloadCsv(`report-${from}-to-${to}.csv`, [
      ['Product', 'Purchased qty', 'Sold qty', 'Current stock', 'Purchase value', 'Sale value'],
      ...productRows.map((r) => [r.name, r.bought, r.sold, r.stock, round(r.purchase), round(r.sale)]),
      [],
      ['Name', 'Role', 'Orders', 'Revenue'],
      ...partyRows.map((r) => [r.name, r.role, r.orders, round(r.revenue)]),
    ])

  return (
    <>
      <Header title="Reports" subtitle="Purchase, sale and net" onExport={exportCsv} />
      <div className="toolbar">
        <Field label="From"><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Stats items={[
        { label: 'Sales', value: money(saleTotal), icon: 'rupee', color: 'indigo', note: `${sales.length} bill(s), with GST` },
        { label: 'Purchases', value: money(purchaseTotal), icon: 'purchases', color: 'amber', note: `${bought.length} entry(ies)` },
        { label: 'Margin on Sold', value: money(margin), icon: 'check', color: 'green', note: 'Before GST' },
        { label: 'Net (Sale − Purchase)', value: money(round(saleTotal - purchaseTotal)), icon: 'reports', color: 'red', note: 'For the period' },
      ]} />
      <Sheet
        title="By Product"
        rows={productRows}
        columns={[
          { label: 'Product', render: (r) => <b>{r.name}</b> },
          { label: 'Purchased', render: (r) => r.bought },
          { label: 'Sold', render: (r) => r.sold },
          { label: 'Stock now', render: (r) => r.stock },
          { label: 'Purchase value', num: true, render: (r) => money(round(r.purchase)) },
          { label: 'Sale value', num: true, render: (r) => money(round(r.sale)) },
        ]}
      />
      <Sheet
        title="By Doctor / Party"
        rows={partyRows}
        columns={[
          { label: 'Name', render: (r) => <b>{r.name}</b> },
          { label: 'Role', render: (r) => r.role },
          { label: 'Orders', render: (r) => r.orders },
          { label: 'Revenue', num: true, render: (r) => money(round(r.revenue)) },
        ]}
      />
    </>
  )
}
