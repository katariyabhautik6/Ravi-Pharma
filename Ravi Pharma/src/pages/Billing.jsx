import { useState } from 'react'
import { useStore, createBill, updateBill, deleteBill, cancelBill, markPaid, totals, lineValue, today, round } from '../store.js'
import { Header, Stats, Sheet, Field, Badge, Icon, Select, money, fmtDate, trend, downloadCsv } from '../ui.jsx'
import { DeliveryBadge } from './Dashboard.jsx'

const addDays = (iso, n) => {
  const d = new Date(iso + 'T00:00')
  d.setDate(d.getDate() + n)
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export default function Billing({ param = '', isAdmin }) {
  const { bills } = useStore()
  if (param === 'new') return <BillForm key="new" isAdmin={isAdmin} />
  const editing = param.startsWith('edit-')
  const bill = bills.find((b) => b.id === param.replace('edit-', ''))
  // The same form shows a bill (locked) and edits it.
  if (bill) return <BillForm key={param} bill={bill} view={!(editing && isAdmin && !bill.cancelled)} isAdmin={isAdmin} />
  return <BillList bills={bills} isAdmin={isAdmin} />
}

const viewBill = (b) => (location.hash = '#/billing/' + b.id)
const removeBill = (b) => confirm(`Delete bill ${b.number} for good? Its products go back into stock.`) && (deleteBill(b.id), true)
const askPaid = (b) => confirm(`Mark ${b.number} as paid?`) && markPaid(b.id)
const askCancel = (b) => confirm(`Cancel bill ${b.number}? Stock will be returned.`) && cancelBill(b.id)

// Row actions used by every list of bills.
export const billActions = (isAdmin) => ({
  onRow: viewBill,
  edit: (b) => (isAdmin && !b.cancelled ? ['Edit bill', () => (location.hash = '#/billing/edit-' + b.id)] : null),
  menu: (b) => [
    ['Print', () => (viewBill(b), setTimeout(() => window.print(), 300))],
    ...(isAdmin && !b.paid && !b.cancelled ? [['Mark paid', () => askPaid(b)]] : []),
    ...(isAdmin && !b.cancelled && b.delivery !== 'Delivered' ? [['Cancel bill', () => askCancel(b)]] : []),
    ...(isAdmin ? [['Delete bill', () => removeBill(b)]] : []),
  ],
})

const payBadge = (b) =>
  b.paid ? <Badge tone="good">Paid</Badge> : <Badge tone={b.dueDate && b.dueDate < today() ? 'bad' : 'warn'}>{b.dueDate && b.dueDate < today() ? 'Overdue' : 'Unpaid'}</Badge>

function BillList({ bills, isAdmin }) {
  const live = bills.filter((b) => !b.cancelled)
  const count = (s) => live.filter((b) => b.delivery === s).length
  const unpaid = live.filter((b) => !b.paid)
  const exportBills = () => downloadCsv('bills.csv', [['Bill', 'Date', 'Customer', 'Doctor / reference', 'Type', 'Due date', 'Taxable', 'GST', 'Total', 'Payment', 'Delivery'],
    ...bills.map((b) => [b.number, b.date, b.customer, b.doctor, b.billType, b.dueDate, b.subtotal, b.tax, b.total, b.paid ? 'Paid' : 'Unpaid', b.cancelled ? 'Cancelled' : b.delivery])])
  return (
    <>
      <Header title="Billing" subtitle="Create, find and print bills" onExport={exportBills}>
        <a className="btn primary" href="#/billing/new"><Icon name="plus" /> New Bill</a>
      </Header>
      <Stats items={[
        { label: 'Total Bills', value: live.length, icon: 'billing', color: 'indigo', delta: trend(live, (b) => b.date), note: 'All time' },
        { label: 'Pending', value: count('Pending'), icon: 'clock', color: 'amber', note: 'Not yet dispatched' },
        { label: 'Delivered', value: count('Delivered'), icon: 'check', color: 'green', note: 'All time' },
        { label: 'Unpaid', value: money(unpaid.reduce((s, b) => s + b.total, 0)), icon: 'alert', color: 'red', note: `${unpaid.length} credit bill(s)` },
      ]} />
      <Sheet
        title="All Bills"
        rows={bills}
        dateOf={(b) => b.date}
        amountOf={(b) => b.total}
        text={(b) => [b.number, b.customer, b.doctor, b.poNo, b.phone].join(' ')}
        group={{ label: 'Customer', of: (b) => b.customer }}
        statuses={[
          ...['Pending', 'Dispatched', 'Delivered'].map((s) => ({ label: s, test: (b) => !b.cancelled && b.delivery === s })),
          { label: 'Unpaid', test: (b) => !b.cancelled && !b.paid },
          { label: 'Cancelled', test: (b) => b.cancelled },
        ]}
        total={(rows) => money(rows.reduce((s, b) => s + (b.cancelled ? 0 : b.total), 0))}
        {...billActions(isAdmin)}
        columns={[
          { label: 'Bill ID', render: (b) => <span className="id">{b.number}</span> },
          { label: 'Customer', render: (b) => <span><b>{b.customer}</b><small className="sub">{b.doctor ? 'Ref: ' + b.doctor : `${b.items.length} item(s)`}</small></span> },
          { label: 'Date', render: (b) => fmtDate(b.date) },
          { label: 'Amount', num: true, render: (b) => money(b.total) },
          { label: 'Payment', render: (b) => (b.cancelled ? '—' : payBadge(b)) },
          { label: 'Status', render: (b) => (b.cancelled ? <Badge tone="bad">Cancelled</Badge> : <DeliveryBadge value={b.delivery} />) },
        ]}
      />
    </>
  )
}

const EMPTY = {
  customer: '', phone: '', address: '', gstin: '', licence: '', doctor: '', tenderId: '', poNo: '',
  billType: 'Cash', paymentMode: 'Cash', supply: 'Within state', deliveryBy: '', remarks: '', billDisc: '',
}

// Form values of a saved bill. Older records may lack some fields.
const fromBill = (bill) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, bill[k] || EMPTY[k]]))
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000)

// New bill, saved bill (view) and edit all use this one form.
function BillForm({ bill, view, isAdmin }) {
  const { products, contacts, tenders, bills } = useStore()
  const [f, setF] = useState(() => (bill ? fromBill(bill) : EMPTY))
  const [date, setDate] = useState(bill?.date || today())
  const [creditDays, setCreditDays] = useState(bill?.dueDate ? daysBetween(bill.date, bill.dueDate) : 30)
  const [items, setItems] = useState(() => (bill ? bill.items.map((i) => {
    const p = products.find((x) => x.id === i.productId)
    const own = bill.cancelled ? 0 : i.qty + (i.free || 0)
    return { ...i, free: i.free || 0, disc: i.disc || 0, mrp: i.mrp || 0, stock: (p?.stock || 0) + own }
  }) : []))
  const [allGst, setAllGst] = useState('')
  const [error, setError] = useState('')
  const set = (key) => ({ value: f[key], onChange: (e) => (setError(''), setF({ ...f, [key]: e.target.value })) })

  const own = (id) => (bill && !bill.cancelled ? bill.items.filter((i) => i.productId === id).reduce((s, i) => s + i.qty + (i.free || 0), 0) : 0)
  const choices = [...products].sort((a, b) => a.name.localeCompare(b.name))
  const billDisc = Number(f.billDisc) || 0
  const numbers = (i) => ({ ...i, qty: Number(i.qty), free: Number(i.free), disc: Number(i.disc), gst: Number(i.gst), billDisc, rate: i.rate === '' ? NaN : Number(i.rate) })
  const sum = totals(items.map((i) => ({ ...numbers(i), rate: Number(i.rate) })))
  const contact = contacts.find((c) => c.name.toLowerCase() === f.customer.trim().toLowerCase())
  const due = bills.filter((b) => !b.cancelled && !b.paid && b.id !== bill?.id && contact && b.contactId === contact.id).reduce((s, b) => s + b.total, 0)

  // Choosing a saved party fills in its details and credit terms.
  const pickCustomer = (e) => {
    const value = e.target.value
    const c = contacts.find((x) => x.name.toLowerCase() === value.trim().toLowerCase())
    setError('')
    setF((old) => ({
      ...old,
      customer: value,
      ...(c && { phone: c.phone || '', address: c.address || c.area || '', gstin: c.gstin || '', licence: c.licence || '', billType: c.creditDays > 0 ? 'Credit' : 'Cash' }),
    }))
    if (c?.creditDays > 0) setCreditDays(c.creditDays)
  }

  const add = (p) => {
    setError('')
    setItems((list) =>
      list.some((i) => i.productId === p.id)
        ? list.map((i) => (i.productId === p.id ? { ...i, qty: Number(i.qty) + 1 } : i))
        : [...list, { productId: p.id, name: p.name, pack: p.pack, batch: p.batch, expiry: p.expiry, hsn: p.hsn, mrp: p.mrp || 0, stock: p.stock, qty: 1, free: 0, rate: p.saleRate, disc: p.discount || 0, gst: allGst === '' ? p.gst : allGst }],
    )
  }
  const setGstForAll = (value) => {
    setError('')
    setAllGst(value)
    setItems((list) => list.map((i) => ({ ...i, gst: value === '' ? products.find((p) => p.id === i.productId)?.gst ?? i.gst : value })))
  }
  const change = (id, key, value) => setError('') || setItems((list) => list.map((i) => (i.productId === id ? { ...i, [key]: value } : i)))

  const save = () => {
    try {
      const credit = f.billType === 'Credit'
      const values = {
        ...f,
        billDisc,
        contactId: contact?.id || '',
        paymentMode: credit ? '' : f.paymentMode,
        date,
        dueDate: addDays(date, credit ? Number(creditDays) || 0 : 0),
        items: items.map(({ stock, ...i }) => numbers(i)),
      }
      const saved = bill ? updateBill(bill.id, values) : createBill(values)
      location.hash = '#/billing/' + saved.id
    } catch (e) {
      setError(e.message)
    }
  }

  const cell = (i, key, label, step = '1') => (
    <input className="mini" type="number" min="0" step={step} value={i[key]} onChange={(e) => change(i.productId, key, e.target.value)} aria-label={`${label} of ${i.name}`} />
  )

  return (
    <>
      <div className="screen-only">
      <Header title={!bill ? 'New bill' : view ? bill.number : 'Edit ' + bill.number}
        subtitle={bill ? `${bill.customer}${bill.cancelled ? ' · Cancelled' : ` · ${bill.paid ? 'Paid' : 'Unpaid'} · ${bill.delivery}`}` : 'Rate, batch, expiry and discount fill in from the master rate chart'}>
        <a className="btn" href="#/billing">Back</a>
        {view && isAdmin && !bill.cancelled && !bill.paid && <button className="btn" onClick={() => askPaid(bill)}>Mark paid</button>}
        {view && isAdmin && !bill.cancelled && bill.delivery !== 'Delivered' && <button className="btn" onClick={() => askCancel(bill)}>Cancel bill</button>}
        {view && isAdmin && <button className="btn danger" onClick={() => removeBill(bill) && (location.hash = '#/billing')}>Delete</button>}
        {view && isAdmin && !bill.cancelled && <a className="btn" href={'#/billing/edit-' + bill.id}><Icon name="pencil" /> Edit</a>}
        {view && <button className="btn primary" onClick={() => window.print()}>Print</button>}
      </Header>
      <div className="bill-layout">
        <fieldset className="bare" disabled={view}>
          <div className="card pad form-grid three">
            <h3 className="form-section">Customer</h3>
            <Field label="Customer / party *">
              <input list="contacts" value={f.customer} onChange={pickCustomer} placeholder="Type or choose a name" />
              <datalist id="contacts">{contacts.map((c) => <option key={c.id} value={c.name}>{c.role}</option>)}</datalist>
            </Field>
            <Field label="Mobile"><input type="tel" {...set('phone')} /></Field>
            <Field label="Doctor / MO / FA reference">
              <input list="refs" {...set('doctor')} />
              <datalist id="refs">{contacts.filter((c) => ['Doctor', 'MO', 'FA'].includes(c.role)).map((c) => <option key={c.id} value={c.name}>{c.role}</option>)}</datalist>
            </Field>
          </div>

          <div className="card pad form-grid three">
            <h3 className="form-section">Products</h3>
            {!view && (
              <Field label="Add product" wide>
                <Select value="" onChange={(e) => {
                  const p = products.find((x) => x.id === e.target.value)
                  if (p) add({ ...p, stock: p.stock + own(p.id) })
                }}>
                  <option value="">Choose a product…</option>
                  {choices.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.stock + own(p.id) < 1}>
                      {p.name} · {money(p.saleRate)} · {p.stock + own(p.id)} in stock
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <div className="lines wide">
            {!items.length && <div className="empty">No products added yet.</div>}
            {items.length > 0 && (
              <div className="table-wrap">
                <table className="compact">
                  <thead>
                    <tr><th>Product</th><th>Qty</th><th>Free</th><th>Rate</th><th>Disc %</th><th>GST %</th><th className="num">Amount</th><th /></tr>
                  </thead>
                  <tbody>
                    {items.map((i) => (
                      <tr key={i.productId}>
                        <td data-label="Product">
                          <span><b>{i.name}</b><small className="sub">{[i.batch && 'Batch ' + i.batch, i.expiry && 'Exp ' + i.expiry, i.mrp ? 'MRP ' + money(i.mrp) : '', !view && i.stock + ' in stock'].filter(Boolean).join(' · ')}</small></span>
                        </td>
                        <td data-label="Qty">{cell(i, 'qty', 'Quantity')}</td>
                        <td data-label="Free">{cell(i, 'free', 'Free quantity')}</td>
                        <td data-label="Rate">{cell(i, 'rate', 'Rate', '0.01')}</td>
                        <td data-label="Disc %">{cell(i, 'disc', 'Discount', '0.01')}</td>
                        <td data-label="GST %">{cell(i, 'gst', 'GST', '0.01')}</td>
                        <td data-label="Amount" className="num amount">{money(lineValue({ ...numbers(i), rate: Number(i.rate), billDisc: 0 }))}</td>
                        <td>{!view && <button className="act" onClick={() => setItems((l) => l.filter((x) => x.productId !== i.productId))} aria-label={'Remove ' + i.name}><Icon name="close" size={14} /></button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </div>
            <Field label="Discount on whole bill (%)"><input type="number" min="0" max="100" step="0.01" placeholder="0" {...set('billDisc')} /></Field>
            {!view && <Field label="GST % for all products"><input type="number" min="0" max="100" step="0.01" placeholder="As per rate chart" value={allGst} onChange={(e) => setGstForAll(e.target.value)} /></Field>}
          </div>

          <div className="card pad form-grid three">
            <h3 className="form-section">Address and tax details</h3>
            <Field label="Address" wide><input {...set('address')} /></Field>
            <Field label="GSTIN"><input {...set('gstin')} /></Field>
            <Field label="Drug licence no."><input {...set('licence')} /></Field>
            {due > 0 && <p className="form-hint warn">Previous unpaid: {money(due)}</p>}

            <h3 className="form-section">Bill details</h3>
            <Field label="Bill date"><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
            <Field label="Bill type"><Select {...set('billType')}><option>Cash</option><option>Credit</option></Select></Field>
            {f.billType === 'Credit'
              ? <Field label={`Credit days (due ${fmtDate(addDays(date, Number(creditDays) || 0))})`}><input type="number" min="0" value={creditDays} onChange={(e) => setCreditDays(e.target.value)} /></Field>
              : <Field label="Payment mode"><Select {...set('paymentMode')}>{['Cash', 'UPI', 'Card', 'Cheque', 'NEFT'].map((m) => <option key={m}>{m}</option>)}</Select></Field>}
            <Field label="Tender (if supplied against one)">
              <Select {...set('tenderId')}>
                <option value="">None</option>
                {tenders.map((t) => <option key={t.id} value={t.id}>{t.number ? t.number + ' · ' : ''}{t.title}</option>)}
              </Select>
            </Field>
            <Field label="PO / order no."><input {...set('poNo')} /></Field>
            <Field label="Tax type"><Select {...set('supply')}><option>Within state</option><option>Other state</option></Select></Field>
            <Field label="Deliver by"><input type="date" min={date} {...set('deliveryBy')} /></Field>
            <Field label="Remarks" wide><input {...set('remarks')} /></Field>
          </div>

          {bill && bill.delivery !== 'Pending' && (
            <div className="card pad form-grid three">
              <h3 className="form-section">Delivery</h3>
              <Field label="Delivery person"><input value={bill.transporter || ''} disabled /></Field>
              <Field label="Vehicle / LR number"><input value={bill.vehicle || ''} disabled /></Field>
              <Field label="Received by"><input value={bill.receivedBy || ''} disabled /></Field>
            </div>
          )}

        </fieldset>

        <aside className="card pad summary">
          <h2>Summary</h2>
          <p><span>Items / quantity</span><span>{items.length} / {items.reduce((s, i) => s + Number(i.qty) + Number(i.free), 0)}</span></p>
          <p><span>Discount</span><span>{money(sum.discount)}</span></p>
          <p><span>Taxable value</span><span>{money(sum.subtotal)}</span></p>
          {f.supply === 'Within state' ? (
            <>
              <p><span>CGST</span><span>{money(sum.tax / 2)}</span></p>
              <p><span>SGST</span><span>{money(sum.tax / 2)}</span></p>
            </>
          ) : <p><span>IGST</span><span>{money(sum.tax)}</span></p>}
          <p><span>Round off</span><span>{money(round(sum.total - sum.subtotal - sum.tax))}</span></p>
          <p className="grand"><span>Total</span><span>{money(sum.total)}</span></p>
          {error && <p className="error" role="alert">{error}</p>}
          {!view && <button className="btn primary block" onClick={save} disabled={!items.length}>{bill ? 'Save changes' : 'Save bill'}</button>}
          {!view && bill && <a className="btn block" href={'#/billing/' + bill.id}>Cancel</a>}
        </aside>
      </div>
      </div>
      {bill && view && <div className="print-only"><Invoice bill={bill} /></div>}
    </>
  )
}

// Rupees in words, Indian numbering.
function words(n) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const say = (x) => {
    if (x < 20) return ones[x]
    if (x < 100) return (tens[Math.floor(x / 10)] + ' ' + ones[x % 10]).trim()
    for (const [size, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']]) {
      if (x >= size) return `${say(Math.floor(x / size))} ${name} ${say(x % size)}`.trim()
    }
  }
  return `Rupees ${say(n) || 'Zero'} only`
}

function Invoice({ bill }) {
  const { settings, tenders } = useStore()
  const tender = tenders.find((t) => t.id === bill.tenderId)
  const igst = bill.supply === 'Other state'
  const lines = [
    bill.address, bill.phone && 'Mobile: ' + bill.phone, bill.gstin && 'GSTIN: ' + bill.gstin, bill.licence && 'Drug licence: ' + bill.licence,
    bill.doctor && 'Reference: ' + bill.doctor, bill.poNo && 'PO no: ' + bill.poNo, tender && 'Tender: ' + (tender.number || tender.title),
  ].filter(Boolean)
  return (
    <>
      <article className="card pad invoice">
        {bill.cancelled && <p className="stamp">CANCELLED</p>}
        <div className="invoice-top">
          <div>
            <h2>{settings.name}</h2>
            <p>{settings.address}</p>
            {settings.phone && <p>Phone: {settings.phone}</p>}
            {settings.gstin && <p>GSTIN: {settings.gstin}</p>}
            {settings.licence && <p>Drug licence: {settings.licence}</p>}
          </div>
          <div className="right">
            <p><b>{bill.number}</b></p>
            <p>{fmtDate(bill.date)}</p>
            <p>{bill.billType} bill{bill.paymentMode && ' · ' + bill.paymentMode}</p>
            {bill.billType === 'Credit' && <p>Due: {fmtDate(bill.dueDate)}</p>}
          </div>
        </div>
        <p>Billed to: <b>{bill.customer}</b></p>
        {lines.map((l) => <p key={l} className="muted">{l}</p>)}
        <div className="scroll">
          <table className="compact">
            <thead>
              <tr><th>#</th><th>Product</th><th>HSN</th><th>Batch</th><th>Exp</th><th className="num">MRP</th><th className="num">Qty</th><th className="num">Free</th><th className="num">Rate</th><th className="num">Disc</th><th className="num">GST</th><th className="num">Amount</th></tr>
            </thead>
            <tbody>
              {bill.items.map((i, n) => (
                <tr key={i.productId}>
                  <td>{n + 1}</td><td>{i.name}<small className="sub">{i.pack}</small></td><td>{i.hsn || '—'}</td><td>{i.batch || '—'}</td><td>{i.expiry || '—'}</td>
                  <td className="num">{i.mrp ? money(i.mrp) : '—'}</td><td className="num">{i.qty}</td><td className="num">{i.free || 0}</td><td className="num">{money(i.rate)}</td>
                  <td className="num">{i.disc || 0}%</td><td className="num">{i.gst}%</td><td className="num">{money(lineValue({ ...i, billDisc: 0 }))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="summary invoice-sum">
          {bill.billDisc > 0 && (
            <>
              <p><span>Items total</span><span>{money(bill.items.reduce((s, i) => s + lineValue({ ...i, billDisc: 0 }), 0))}</span></p>
              <p><span>Bill discount ({bill.billDisc}%)</span><span>− {money(bill.items.reduce((s, i) => s + lineValue({ ...i, billDisc: 0 }), 0) - bill.subtotal)}</span></p>
            </>
          )}
          {bill.discount > 0 && <p><span>Total discount given</span><span>{money(bill.discount)}</span></p>}
          <p><span>Taxable value</span><span>{money(bill.subtotal)}</span></p>
          {igst ? <p><span>IGST</span><span>{money(bill.tax)}</span></p> : (
            <>
              <p><span>CGST</span><span>{money(bill.tax / 2)}</span></p>
              <p><span>SGST</span><span>{money(bill.tax / 2)}</span></p>
            </>
          )}
          <p className="grand"><span>Total (rounded)</span><span>{money(bill.total)}</span></p>
        </div>
        <p><b>{words(bill.total)}</b></p>
        {bill.remarks && <p>Remarks: {bill.remarks}</p>}
        {settings.bank && <p className="muted">Bank: {settings.bank}</p>}
        {settings.terms && <p className="muted">Terms: {settings.terms}</p>}
        <div className="sign"><span>Receiver's signature</span><span>For {settings.name}</span></div>
        <p className="muted">Prepared by {bill.by}</p>
      </article>
    </>
  )
}
