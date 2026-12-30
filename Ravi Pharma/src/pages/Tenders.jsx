import { useState } from 'react'
import { useStore, saveTender, addRemark, remove, today } from '../store.js'
import { Header, Stats, Sheet, downloadCsv, Field, FormModal, Badge, Icon, Select, money, fmtDate } from '../ui.jsx'

const STATUS = ['Open', 'Submitted', 'Won', 'Lost']
const tone = { Open: 'warn', Submitted: 'info', Won: 'good', Lost: 'bad' }

export default function Tenders() {
  const { tenders, bills } = useStore()
  const [openId, setOpenId] = useState(null)
  const [edit, setEdit] = useState(null)
  const [remark, setRemark] = useState('')
  const tender = tenders.find((t) => t.id === openId)
  const supplied = (t) => bills.filter((b) => !b.cancelled && b.tenderId === t.id)
  const value = (t) => supplied(t).reduce((s, b) => s + b.total, 0)

  const del = (t) => confirm('Delete this tender and its remarks?') && (remove('tenders', t.id), setOpenId(null), setEdit(null))
  const form = edit || tender
  const viewing = !edit && !!tender

  const submitRemark = (e) => {
    e.preventDefault()
    if (!remark.trim()) return
    addRemark(tender.id, remark)
    setRemark('')
  }

  return (
    <>
      <Header title="Tenders" subtitle="Status and remarks for each tender"
        onExport={() => downloadCsv('tenders.csv', [['Tender', 'Authority', 'Due', 'Value', 'Status', 'Latest remark'], ...tenders.map((t) => [t.title, t.authority, t.due, t.value, t.status, t.remarks[0]?.text || ''])])}>
        <button className="btn primary" onClick={() => setEdit({ number: '', title: '', authority: '', due: today(), value: '', status: 'Open', remarks: [] })}>
          <Icon name="plus" /> Add Tender
        </button>
      </Header>
      <Stats items={STATUS.map((s, i) => ({
        label: s, value: tenders.filter((t) => t.status === s).length, note: 'Tenders',
        icon: ['tenders', 'clock', 'check', 'alert'][i], color: ['indigo', 'amber', 'green', 'red'][i],
      }))} />
      <Sheet
        title="All Tenders"
        rows={tenders}
        text={(t) => [t.title, t.authority, t.number].join(' ')}
        dateOf={null}
        amountOf={(t) => Number(t.value) || 0}
        statuses={STATUS.map((s) => ({ label: s, test: (t) => t.status === s }))}
        onRow={(t) => (setOpenId(t.id), setRemark(''))}
        edit={(t) => ['Edit tender', () => setEdit(t)]}
        menu={(t) => [['Delete tender', () => del(t)]]}
        columns={[
          { label: 'Tender', render: (t) => <span><b>{t.title}</b><small className="sub">{[t.number, t.authority].filter(Boolean).join(' · ')}</small></span> },
          { label: 'Due date', render: (t) => fmtDate(t.due) },
          { label: 'Value', num: true, render: (t) => (t.value ? money(t.value) : '—') },
          { label: 'EMD', render: (t) => (t.emd ? money(t.emd) : '—') },
          { label: 'Supplied', num: true, render: (t) => money(value(t)) },
          { label: 'Remarks', render: (t) => t.remarks.length },
          { label: 'Status', render: (t) => <Badge tone={tone[t.status]}>{t.status}</Badge> },
        ]}
      />
      {form && (
        <FormModal
          key={form.id || 'new'}
          title={viewing ? 'Tender details' : form.id ? 'Edit tender' : 'Add tender'}
          initial={{ number: '', emd: '', emdMode: 'DD', opening: '', contact: '', period: '', ...form }}
          view={viewing}
          onEdit={() => setEdit(tender)}
          onDelete={viewing ? () => del(tender) : undefined}
          onClose={() => (setEdit(null), setOpenId(null))}
          onSave={({ remarks, ...v }) => saveTender(form.id ? v : { ...v, remarks })}
          extra={viewing && (
            <>
              <p className="form-hint">Supplied so far: {money(value(tender))} ({supplied(tender).length} bill(s))</p>
              <h3>Remarks</h3>
              <form className="quick-add" onSubmit={submitRemark}>
                <input value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Add a remark" aria-label="Remark" />
                <button className="btn primary">Add</button>
              </form>
              <ul className="list">
                {tender.remarks.map((r) => <li key={r.id}><span>{r.text}<small className="sub">{fmtDate(r.date)} · {r.by}</small></span></li>)}
                {!tender.remarks.length && <li className="muted">No remarks yet.</li>}
              </ul>
            </>
          )}
        >
          {(bind) => (
            <>
              <Field label="Tender title" wide><input {...bind('title')} required /></Field>
              <Field label="Issuing authority" wide><input {...bind('authority')} /></Field>
              <Field label="Tender number"><input {...bind('number')} /></Field>
              <Field label="Submission date"><input {...bind('due', 'date')} /></Field>
              <Field label="Bid opening date"><input {...bind('opening', 'date')} /></Field>
              <Field label="Value (₹)"><input {...bind('value', 'number')} min="0" /></Field>
              <Field label="EMD amount (₹)"><input {...bind('emd', 'number')} min="0" /></Field>
              <Field label="EMD paid by"><Select {...bind('emdMode')} type={undefined}>{['DD', 'Online', 'Bank guarantee', 'Exempted'].map((m) => <option key={m}>{m}</option>)}</Select></Field>
              <Field label="Supply period"><input {...bind('period')} placeholder="12 months" /></Field>
              <Field label="Contact person"><input {...bind('contact')} /></Field>
              <Field label="Status"><Select {...bind('status')} type={undefined}>{STATUS.map((s) => <option key={s}>{s}</option>)}</Select></Field>
            </>
          )}
        </FormModal>
      )}
    </>
  )
}
