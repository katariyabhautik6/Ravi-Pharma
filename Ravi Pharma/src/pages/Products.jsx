import { useRef, useState } from 'react'
import { readSheet } from 'read-excel-file/browser'
import { useStore, saveProduct, importProducts, remove, today } from '../store.js'
import { Header, Stats, Sheet, Badge, Field, Icon, Select, money, fmtDate, downloadCsv } from '../ui.jsx'

// Excel column title -> product field
const COLUMNS = [
  ['name', 'Product'], ['generic', 'Generic name'], ['form', 'Dosage form'], ['company', 'Company'], ['pack', 'Pack'], ['batch', 'Batch'], ['expiry', 'Expiry'], ['hsn', 'HSN'],
  ['mrp', 'MRP'], ['purchaseRate', 'Purchase rate'], ['saleRate', 'Sale rate'], ['discount', 'Discount %'], ['gst', 'GST %'],
  ['stock', 'Stock'], ['reorder', 'Reorder level'], ['rack', 'Rack'], ['supplier', 'Supplier'],
]
const NUMERIC = ['mrp', 'purchaseRate', 'saleRate', 'discount', 'gst', 'stock', 'reorder']
const FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Sachet', 'Surgical', 'Other']

function parseRows(sheet) {
  const [head = [], ...body] = sheet
  const titles = head.map((h) => String(h ?? '').trim().toLowerCase())
  const map = COLUMNS.map(([key, title]) => [key, titles.indexOf(title.toLowerCase())]).filter(([, i]) => i >= 0)
  if (!map.some(([k]) => k === 'name')) throw new Error('The first row needs a "Product" column.')
  const rows = []
  body.forEach((cells, n) => {
    const row = {}
    for (const [key, i] of map) {
      let v = cells[i]
      if (v === null || v === undefined || v === '') continue // blank cells keep existing values
      if (NUMERIC.includes(key)) {
        v = Number(v)
        if (!(v >= 0) || (['stock', 'reorder'].includes(key) && !Number.isInteger(v)))
          throw new Error(`Row ${n + 2}: "${cells[i]}" is not a valid number.`)
      } else if (key === 'expiry') {
        v = v instanceof Date ? v.toISOString().slice(0, 7) : String(v).trim()
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw new Error(`Row ${n + 2}: write expiry as YYYY-MM or as a date.`)
      } else v = String(v).trim()
      row[key] = v
    }
    if (row.name) rows.push(row)
  })
  if (!rows.length) throw new Error('No product rows found.')
  return rows
}

export function expiryBadge(expiry) {
  if (!expiry) return '—'
  const [y, m] = expiry.split('-').map(Number)
  const now = new Date()
  const months = (y - now.getFullYear()) * 12 + m - 1 - now.getMonth()
  const label = new Date(y, m - 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
  if (expiry < today().slice(0, 7)) return <Badge tone="bad">Expired {label}</Badge>
  return months <= 3 ? <Badge tone="warn">{label}</Badge> : label
}

const BLANK = { name: '', generic: '', form: 'Tablet', rack: '', supplier: '', mrp: '', discount: 0, company: '', pack: '', batch: '', expiry: '', hsn: '', purchaseRate: '', saleRate: '', gst: 5, stock: 0, reorder: 10 }

const open = (path) => (location.hash = '#/products' + path)

export default function Products({ param }) {
  const { products } = useStore()
  if (param === 'new') return <ProductForm key="new" initial={BLANK} />
  const editing = param?.startsWith('edit-') && products.find((p) => 'edit-' + p.id === param)
  if (editing) return <ProductForm key={editing.id} initial={{ ...BLANK, ...editing }} />
  const selected = products.find((p) => p.id === param)
  if (selected) return <ProductForm key={'view-' + selected.id} initial={{ ...BLANK, ...selected }} view />
  return <RateChart />
}

const removeProduct = (p) => confirm(`Delete ${p.name}? Old bills keep their details.`) && (remove('products', p.id), true)

function History({ product }) {
  const { bills, purchases } = useStore()
  const rows = [
    ...bills.filter((b) => !b.cancelled).flatMap((b) => b.items.filter((i) => i.productId === product.id).map((i) => ({ date: b.date, text: `Sold ${i.qty} to ${b.customer}`, rate: i.rate }))),
    ...purchases.filter((p) => p.productId === product.id).map((p) => ({ date: p.date, text: `Bought ${p.qty} from ${p.supplier || 'supplier'}`, rate: p.rate })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="card pad">
      <h3>History</h3>
      <ul className="list">
        {rows.slice(0, 8).map((h, i) => <li key={i}><span>{h.text}<small className="sub">{fmtDate(h.date)}</small></span><span>{money(h.rate)}</span></li>)}
        {!rows.length && <li className="muted">No sales or purchases yet.</li>}
      </ul>
    </div>
  )
}

function ProductForm({ initial, view }) {
  const { products } = useStore()
  const [v, setValues] = useState(initial)
  const [error, setError] = useState('')
  const bind = (key, type) => ({
    value: v[key] ?? '',
    type: type || 'text',
    onChange: (e) => {
      const value = e.target.value
      setError('')
      setValues((old) => ({ ...old, [key]: type === 'number' && value !== '' ? Number(value) : value }))
    },
  })
  const save = (e) => {
    e.preventDefault()
    const clean = { ...v }
    NUMERIC.forEach((k) => (clean[k] = Number(v[k]) || 0))
    // Keep the latest stock unless it was corrected on this page.
    if (initial.id && clean.stock === initial.stock) clean.stock = products.find((p) => p.id === initial.id).stock
    try {
      saveProduct(clean)
      open('')
    } catch (err) {
      setError(err.message)
    }
  }
  const margin = v.saleRate > 0 && v.purchaseRate > 0 ? v.saleRate - v.purchaseRate : null
  const withGst = Number(v.saleRate || 0) * (1 + Number(v.gst || 0) / 100)

  return (
    <>
      <Header title={view ? initial.name : initial.id ? 'Edit product' : 'New product'} subtitle={view ? 'Product details' : 'Saved to the master rate chart and filled in automatically on bills'}>
        <a className="btn" href="#/products">Back</a>
        {view && <button className="btn danger" onClick={() => removeProduct(initial) && (location.hash = '#/products')}>Delete</button>}
        {view && <a className="btn primary" href={'#/products/edit-' + initial.id}><Icon name="pencil" /> Edit</a>}
      </Header>
      <form className="bill-layout" onSubmit={save}>
        <div>
        <fieldset className="bare" disabled={view}>
        <div className="card pad form-grid three">
              <h3 className="form-section">Product</h3>
              <Field label="Product name *" wide><input {...bind('name')} placeholder="e.g. Paracetamol 500 mg" required /></Field>
              <Field label="Generic / composition"><input {...bind('generic')} /></Field>
              <Field label="Dosage form"><Select {...bind('form')} type={undefined}>{FORMS.map((f) => <option key={f}>{f}</option>)}</Select></Field>
              <Field label="Company"><input {...bind('company')} /></Field>
              <Field label="Pack"><input {...bind('pack')} placeholder="10 x 10" /></Field>
              <Field label="HSN code"><input {...bind('hsn')} placeholder="3004" /></Field>
              <Field label="Rack / location"><input {...bind('rack')} /></Field>

              <h3 className="form-section">Batch</h3>
              <Field label="Batch number"><input {...bind('batch')} /></Field>
              <Field label="Expiry"><input {...bind('expiry', 'month')} placeholder="YYYY-MM" pattern="\d{4}-(0[1-9]|1[0-2])" /></Field>
              <Field label="Supplier"><input {...bind('supplier')} /></Field>

              <h3 className="form-section">Rates and stock</h3>
              <Field label="MRP (₹)"><input {...bind('mrp', 'number')} min="0" step="0.01" /></Field>
              <Field label="Purchase rate (₹) *"><input {...bind('purchaseRate', 'number')} min="0" step="0.01" required /></Field>
              <Field label="Sale rate (₹) *"><input {...bind('saleRate', 'number')} min="0" step="0.01" required /></Field>
              <Field label="Default discount %"><input {...bind('discount', 'number')} min="0" max="100" step="0.01" /></Field>
              <Field label="GST %"><input {...bind('gst', 'number')} min="0" max="100" step="0.01" required /></Field>
              <Field label={initial.id ? 'Stock' : 'Opening stock'}><input {...bind('stock', 'number')} min="0" step="1" required /></Field>
              <Field label="Reorder level"><input {...bind('reorder', 'number')} min="0" step="1" required /></Field>
        </div>
        </fieldset>
        {view && <History product={initial} />}
        </div>
        <aside className="card pad summary">
          <h2>Summary</h2>
          <p><span>Sale rate with GST</span><span>{money(withGst)}</span></p>
          <p><span>MRP</span><span>{v.mrp > 0 ? money(v.mrp) : '—'}</span></p>
          <p><span>Margin per unit</span><span>{margin === null ? '—' : `${money(margin)} (${Math.round((margin / v.purchaseRate) * 100)}%)`}</span></p>
          <p className="grand"><span>Stock value</span><span>{money((Number(v.stock) || 0) * (Number(v.purchaseRate) || 0))}</span></p>
          {v.mrp > 0 && withGst > v.mrp && <p className="error">Sale rate with GST is above the MRP.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          {!view && <button className="btn primary block">Save product</button>}
          {!view && <a className="btn block" href="#/products">Cancel</a>}
        </aside>
      </form>
    </>
  )
}

function RateChart() {
  const { products } = useStore()
  const [message, setMessage] = useState(null)
  const file = useRef(null)

  const onFile = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      const parsed = parseRows(await readSheet(f))
      if (!confirm(`Import ${parsed.length} product(s)? Matching names will be updated.`)) return
      const { added, updated } = importProducts(parsed)
      setMessage({ text: `Imported: ${added} added, ${updated} updated.` })
    } catch (err) {
      setMessage({ bad: true, text: 'Import failed. ' + err.message })
    }
  }
  const exportRows = (list, name) => downloadCsv(name, [COLUMNS.map((c) => c[1]), ...list.map((p) => COLUMNS.map(([k]) => p[k]))])

  return (
    <>
      <Header title="Stock & rates" subtitle="Master rate chart" onExport={() => exportRows(products, 'stock-rate-chart.csv')}>
        <input ref={file} type="file" accept=".xlsx" hidden onChange={onFile} />
        <button className="btn" onClick={() => file.current.click()}>Import Excel</button>
        <button className="btn" onClick={() => exportRows([], 'import-template.csv')}>Column template</button>
        <button className="btn primary" onClick={() => open('/new')}><Icon name="plus" /> Add Product</button>
      </Header>
      {message && <p className={'notice' + (message.bad ? ' bad' : '')} role="status">{message.text}</p>}
      <Stats items={[
        { label: 'Products', value: products.length, icon: 'products', color: 'indigo', note: 'In the rate chart' },
        { label: 'Low Stock', value: products.filter((p) => p.stock <= p.reorder).length, icon: 'clock', color: 'amber', note: 'At or below reorder level' },
        { label: 'Stock Value', value: money(Math.round(products.reduce((s, p) => s + p.stock * p.purchaseRate, 0))), icon: 'rupee', color: 'green', note: 'At purchase rate' },
        { label: 'Expired', value: products.filter((p) => p.expiry && p.expiry < today().slice(0, 7)).length, icon: 'alert', color: 'red', note: 'Cannot be billed' },
      ]} />
      <Sheet
        title="All Products"
        rows={products}
        text={(p) => [p.name, p.generic, p.company, p.batch, p.rack].join(' ')}
        amountOf={(p) => p.saleRate}
        group={{ label: 'Company', of: (p) => p.company }}
        statuses={[{ label: 'Low stock', test: (p) => p.stock <= p.reorder }, { label: 'Expired', test: (p) => p.expiry && p.expiry < today().slice(0, 7) }]}
        onRow={(p) => (location.hash = '#/products/' + p.id)}
        edit={(p) => ['Edit product', () => open('/edit-' + p.id)]}
        menu={(p) => [['Delete product', () => removeProduct(p)]]}
        columns={[
          { label: 'Product', render: (p) => <span><b>{p.name}</b><small className="sub">{[p.generic, p.company, p.pack].filter(Boolean).join(' · ')}</small></span> },
          { label: 'Batch / Rack', render: (p) => <span>{p.batch || '—'}<small className="sub">{p.rack}</small></span> },
          { label: 'Expiry', render: (p) => expiryBadge(p.expiry) },
          { label: 'MRP', num: true, render: (p) => (p.mrp ? money(p.mrp) : '—') },
          { label: 'Purchase rate', num: true, render: (p) => money(p.purchaseRate) },
          { label: 'Sale rate', num: true, render: (p) => money(p.saleRate) },
          { label: 'Stock', render: (p) => p.stock },
          { label: 'Status', render: (p) => (p.stock <= p.reorder ? <Badge tone="warn">Low</Badge> : <Badge tone="good">In stock</Badge>) },
        ]}
      />

    </>
  )
}
