import { useState } from 'react'
import { useStore, addPurchase, updatePurchase, deletePurchase, today } from '../store.js'
import { Header, Stats, Sheet, Badge, Field, FormModal, Icon, Select, money, fmtDate, daysAgo, trend, downloadCsv } from '../ui.jsx'

const BLANK = { productId: '', supplier: '', invoiceNo: '', date: today(), batch: '', expiry: '', qty: '', free: 0, rate: '', mrp: '', payment: 'Unpaid' }

export default function Purchases() {
  const { purchases, products } = useStore()
  // open: null, or { mode: 'add' | 'view' | 'edit', record }
  const [open, setOpen] = useState(null)
  const show = (mode, record = BLANK) => setOpen({ mode, record: { ...BLANK, ...record, mrp: record.mrp || (record.id && products.find((x) => x.id === record.productId)?.mrp) || '' } })
  const del = (record) => {
    if (!confirm(`Delete this purchase of ${record.name}? Its quantity is taken out of stock.`)) return
    try {
      deletePurchase(record.id)
      setOpen(null)
    } catch (e) {
      alert(e.message)
    }
  }
  const unpaid = purchases.filter((p) => p.payment === 'Unpaid')
  return (
    <>
      <Header title="Purchases" subtitle="Each purchase adds to stock and updates batch, expiry and rates"
        onExport={() => downloadCsv('purchases.csv', [['Date', 'Supplier', 'Invoice no', 'Product', 'Batch', 'Expiry', 'Qty', 'Free', 'Rate', 'Amount', 'Payment'],
          ...purchases.map((p) => [p.date, p.supplier, p.invoiceNo, p.name, p.batch, p.expiry, p.qty, p.free, p.rate, p.amount, p.payment])])}>
        <button className="btn primary" onClick={() => show('add')}><Icon name="plus" /> Add Purchase</button>
      </Header>
      <Stats items={[
        { label: 'Purchases', value: purchases.length, icon: 'purchases', color: 'indigo', delta: trend(purchases, (p) => p.date), note: 'All time' },
        { label: 'Last 30 Days', value: money(purchases.filter((p) => p.date > daysAgo(30)).reduce((s, p) => s + p.amount, 0)), icon: 'calendar', color: 'amber', note: 'Purchase value' },
        { label: 'Total Value', value: money(purchases.reduce((s, p) => s + p.amount, 0)), icon: 'rupee', color: 'green', note: 'All time' },
        { label: 'Unpaid to Suppliers', value: money(unpaid.reduce((s, p) => s + p.amount, 0)), icon: 'alert', color: 'red', note: `${unpaid.length} invoice(s)` },
      ]} />
      <Sheet
        title="All Purchases"
        rows={purchases}
        dateOf={(p) => p.date}
        amountOf={(p) => p.amount}
        text={(p) => [p.name, p.supplier, p.invoiceNo, p.batch].join(' ')}
        group={{ label: 'Supplier', of: (p) => p.supplier }}
        statuses={['Paid', 'Unpaid'].map((s) => ({ label: s, test: (p) => p.payment === s }))}
        total={(rows) => money(rows.reduce((s, p) => s + p.amount, 0))}
        onRow={(r) => show('view', r)}
        edit={(r) => ['Edit purchase', () => show('edit', r)]}
        menu={(r) => [['Delete purchase', () => del(r)]]}
        columns={[
          { label: 'Product', render: (p) => <span><b>{p.name}</b><small className="sub">{p.batch && 'Batch ' + p.batch}</small></span> },
          { label: 'Supplier / Invoice', render: (p) => <span>{p.supplier || '—'}<small className="sub">{p.invoiceNo}</small></span> },
          { label: 'Date', render: (p) => fmtDate(p.date) },
          { label: 'Qty + Free', render: (p) => p.qty + (p.free ? ' + ' + p.free : '') },
          { label: 'Rate', num: true, render: (p) => money(p.rate) },
          { label: 'Amount', num: true, render: (p) => money(p.amount) },
          { label: 'Payment', render: (p) => (p.payment ? <Badge tone={p.payment === 'Paid' ? 'good' : 'warn'}>{p.payment}</Badge> : '—') },
        ]}
      />
      {open && (
        <FormModal
          title={{ add: 'Add purchase', view: 'Purchase details', edit: 'Edit purchase' }[open.mode]}
          initial={open.record}
          view={open.mode === 'view'}
          onEdit={() => setOpen({ ...open, mode: 'edit' })}
          onDelete={open.mode === 'view' ? () => del(open.record) : undefined}
          onClose={() => setOpen(null)}
          onSave={(v) => {
            const values = { ...v, qty: Number(v.qty), free: Number(v.free) || 0, rate: v.rate === '' ? NaN : Number(v.rate), mrp: Number(v.mrp) || 0 }
            return open.record.id ? updatePurchase(open.record.id, values) : addPurchase(values)
          }}
        >
          {(bind, v, setValues) => (
            <>
              <h3 className="form-section">Supplier invoice</h3>
              <Field label="Supplier *"><input {...bind('supplier')} required /></Field>
              <Field label="Invoice no. *"><input {...bind('invoiceNo')} required /></Field>
              <Field label="Invoice date"><input {...bind('date', 'date')} required /></Field>

              <h3 className="form-section">Product received</h3>
              <Field label="Product *" wide>
                <Select
                  value={v.productId}
                  required
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value)
                    setValues({ ...v, productId: e.target.value, rate: p?.purchaseRate ?? '', mrp: p?.mrp || '', supplier: v.supplier || p?.supplier || '' })
                  }}
                >
                  <option value="">Choose a product</option>
                  {[...products].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </Field>
              <Field label="Batch number"><input {...bind('batch')} /></Field>
              <Field label="Expiry"><input {...bind('expiry', 'month')} placeholder="YYYY-MM" pattern="\d{4}-(0[1-9]|1[0-2])" /></Field>
              <Field label="MRP (₹)"><input {...bind('mrp', 'number')} min="0" step="0.01" /></Field>
              <Field label="Quantity *"><input {...bind('qty', 'number')} min="1" step="1" required /></Field>
              <Field label="Free quantity"><input {...bind('free', 'number')} min="0" step="1" /></Field>
              <Field label="Purchase rate (₹) *"><input {...bind('rate', 'number')} min="0" step="0.01" required /></Field>
              <Field label="Payment"><Select {...bind('payment')} type={undefined}><option>Unpaid</option><option>Paid</option></Select></Field>
              <p className="form-hint">Amount: {money((Number(v.qty) || 0) * (Number(v.rate) || 0))}</p>
            </>
          )}
        </FormModal>
      )}
    </>
  )
}
