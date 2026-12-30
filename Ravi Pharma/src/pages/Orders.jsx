import { useState } from 'react'
import { useStore, setDelivery, today } from '../store.js'
import { Header, Stats, Sheet, Field, FormModal, Icon, Select, money, fmtDate, trend, downloadCsv } from '../ui.jsx'
import { DeliveryBadge } from './Dashboard.jsx'
import { billActions } from './Billing.jsx'

const STATUSES = ['Pending', 'Dispatched', 'Delivered']

const emptyEdit = (b, to) => ({
  billId: b?.id || '',
  locked: !!b,
  delivery: to || b?.delivery || 'Dispatched',
  transporter: b?.transporter || '',
  vehicle: b?.vehicle || '',
  dispatchedOn: b?.dispatchedOn || today(),
  receivedBy: b?.receivedBy || '',
  deliveredOn: b?.deliveredOn || today(),
})

export default function Orders() {
  const { bills } = useStore()
  const [edit, setEdit] = useState(null)
  const live = bills.filter((b) => !b.cancelled)
  const count = (s) => live.filter((b) => b.delivery === s).length
  const late = (b) => b.delivery !== 'Delivered' && b.deliveryBy && b.deliveryBy < today()

  const openDelivery = (b, to) => setEdit(emptyEdit(b, to))

  return (
    <>
      <Header title="Delivery" subtitle="Track each order from dispatch to delivery"
        onExport={() => downloadCsv('delivery.csv', [['Order', 'Customer', 'Address', 'Mobile', 'Date', 'Deliver by', 'Delivery person', 'Vehicle / LR', 'Received by', 'Amount', 'Status'],
          ...live.map((b) => [b.number, b.customer, b.address, b.phone, b.date, b.deliveryBy, b.transporter, b.vehicle, b.receivedBy, b.total, b.delivery])])}>
        <button className="btn primary" onClick={() => openDelivery(null, 'Dispatched')} disabled={!live.length}>
          <Icon name="orders" /> Update Delivery
        </button>
      </Header>
      <Stats items={[
        { label: 'Total Orders', value: live.length, icon: 'orders', color: 'indigo', delta: trend(live, (b) => b.date), note: 'All time' },
        { label: 'Pending', value: count('Pending'), icon: 'clock', color: 'amber', note: 'To be dispatched' },
        { label: 'Delivered', value: count('Delivered'), icon: 'check', color: 'green', note: `${count('Dispatched')} on the way` },
        { label: 'Delayed', value: live.filter(late).length, icon: 'alert', color: 'red', note: 'Past the deliver-by date' },
      ]} />
      <Sheet
        title="All Orders"
        rows={live}
        dateOf={(b) => b.date}
        amountOf={(b) => b.total}
        text={(b) => [b.number, b.customer, b.address, b.transporter].join(' ')}
        group={{ label: 'Delivery person', of: (b) => b.transporter }}
        statuses={[...STATUSES.map((s) => ({ label: s, test: (b) => b.delivery === s })), { label: 'Delayed', test: late }]}
        {...billActions(true)}
        edit={(b) => (b.delivery !== 'Delivered' ? ['Update delivery', () => openDelivery(b)] : null)}
        menu={(b) => [
          ['Update delivery / dispatch', () => openDelivery(b)],
          ...(b.delivery === 'Pending' ? [['Mark dispatched', () => openDelivery(b, 'Dispatched')]] : []),
          ...(b.delivery !== 'Delivered' ? [['Mark delivered', () => openDelivery(b, 'Delivered')]] : []),
          ['Edit bill', () => (location.hash = '#/billing/edit-' + b.id)],
          ...billActions(true).menu(b).filter(([label]) => label !== 'Mark paid'),
        ]}
        columns={[
          { label: 'Order ID', render: (b) => <span className="id">{b.number}</span> },
          {
            label: 'Customer',
            render: (b) => (
              <div className="cust-cell">
                <span><b>{b.customer}</b><small className="sub">{[b.address, b.phone].filter(Boolean).join(' · ')}</small></span>
                {b.delivery !== 'Delivered' && (
                  <button type="button" className="btn mini-btn" onClick={(e) => (e.stopPropagation(), openDelivery(b))} title="Update delivery / dispatch">
                    Update
                  </button>
                )}
              </div>
            ),
          },
          { label: 'Deliver by', render: (b) => <span>{fmtDate(b.deliveryBy)}<small className="sub">{late(b) ? 'Delayed' : ''}</small></span> },
          { label: 'Delivery person', render: (b) => <span>{b.transporter || '—'}<small className="sub">{b.vehicle}</small></span> },
          { label: 'Amount', num: true, render: (b) => money(b.total) },
          {
            label: 'Status',
            render: (b) => (
              b.delivery === 'Delivered'
                ? <DeliveryBadge value={b.delivery} />
                : (
                  <button type="button" className="badge-btn" onClick={(e) => (e.stopPropagation(), openDelivery(b))} title="Update delivery / dispatch">
                    <DeliveryBadge value={b.delivery} />
                  </button>
                )
            ),
          },
        ]}
      />
      {edit && (
        <FormModal
          key={(edit.billId || 'pick') + '-' + edit.delivery}
          title={edit.locked ? `${live.find((b) => b.id === edit.billId)?.number || ''} · Delivery & Dispatch` : 'Update Delivery & Dispatch'}
          initial={edit}
          submitLabel="Save delivery"
          onClose={() => setEdit(null)}
          onSave={(v) => {
            if (!v.billId) throw new Error('Choose an order.')
            if (v.delivery === 'Dispatched' && !v.transporter.trim()) throw new Error('Enter delivery person / transport.')
            if (v.delivery === 'Delivered' && !v.receivedBy.trim()) throw new Error('Enter who received the delivery.')
            setDelivery(v.billId, v.delivery, {
              transporter: v.transporter.trim(),
              vehicle: v.vehicle.trim(),
              dispatchedOn: v.delivery !== 'Pending' || v.transporter.trim() ? (v.dispatchedOn || today()) : '',
              receivedBy: v.delivery === 'Delivered' ? v.receivedBy.trim() : '',
              deliveredOn: v.delivery === 'Delivered' ? (v.deliveredOn || today()) : '',
            })
          }}
        >
          {(bind, v, setValues) => {
            const picked = live.find((b) => b.id === v.billId)
            const statusChoices = picked?.delivery === 'Dispatched'
              ? ['Dispatched', 'Delivered']
              : picked?.delivery === 'Delivered'
                ? ['Delivered']
                : STATUSES
            return (
              <>
                {!edit.locked && (
                  <Field label="Order *" wide>
                    <Select
                      value={v.billId}
                      required
                      onChange={(e) => {
                        const b = live.find((x) => x.id === e.target.value)
                        if (b) setValues((old) => ({ ...old, ...emptyEdit(b, b.delivery === 'Pending' ? 'Dispatched' : b.delivery) }))
                        else setValues((old) => ({ ...old, billId: '' }))
                      }}
                    >
                      <option value="">Choose an order…</option>
                      {live.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.number} · {b.customer} ({b.delivery})
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                {picked && (
                  <p className="form-hint">
                    {picked.customer} · {money(picked.total)}{picked.deliveryBy ? ` · Deliver by ${fmtDate(picked.deliveryBy)}` : ''}
                  </p>
                )}

                <h3 className="form-section">Delivery status</h3>
                <div className="status-picks wide" role="group" aria-label="Delivery status">
                  {statusChoices.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={'btn role-btn' + (v.delivery === s ? ' on' : '')}
                      onClick={() => setValues((old) => ({ ...old, delivery: s }))}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <h3 className="form-section">Dispatch details</h3>
                <Field label={v.delivery === 'Dispatched' ? 'Delivery person / transport *' : 'Delivery person / transport'}>
                  <input {...bind('transporter')} placeholder="e.g. Ramesh / Courier" required={v.delivery === 'Dispatched'} />
                </Field>
                <Field label="Vehicle / LR number"><input {...bind('vehicle')} placeholder="Optional" /></Field>
                <Field label="Dispatch date"><input {...bind('dispatchedOn', 'date')} /></Field>

                <h3 className="form-section">Delivery update</h3>
                <Field label={v.delivery === 'Delivered' ? 'Received by *' : 'Received by'}>
                  <input {...bind('receivedBy')} placeholder="Receiver name" required={v.delivery === 'Delivered'} />
                </Field>
                <Field label="Delivery date"><input {...bind('deliveredOn', 'date')} /></Field>
              </>
            )
          }}
        </FormModal>
      )}
    </>
  )
}
