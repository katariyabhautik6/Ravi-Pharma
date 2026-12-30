import { useState } from 'react'
import { useStore, saveContact, remove, round } from '../store.js'
import { Header, Stats, Sheet, Field, FormModal, Badge, Icon, money, downloadCsv } from '../ui.jsx'

const BLANK = { name: '', role: 'Doctor', phone: '', email: '', speciality: '', hospital: '', area: '', address: '', gstin: '', licence: '', creditDays: 0, notes: '' }

export default function Contacts() {
  const { contacts, bills } = useStore()
  const [edit, setEdit] = useState(null)
  const roles = [...new Set(['Doctor', 'MO', 'FA', 'Hospital', 'Chemist', 'Customer', ...contacts.map((c) => c.role)])]
  // A party is credited with its own bills and those that name it as the reference.
  const of = (c) => bills.filter((b) => !b.cancelled && (b.contactId === c.id || b.doctor === c.name))
  const revenue = (c) => round(of(c).reduce((s, b) => s + b.total, 0))
  const outstanding = (c) => round(bills.filter((b) => !b.cancelled && !b.paid && b.contactId === c.id).reduce((s, b) => s + b.total, 0))
  const del = (c) => confirm(`Delete ${c.name}? Their bills are kept.`) && (remove('contacts', c.id), setEdit(null))
  const show = (c, view) => setEdit({ ...BLANK, ...c, view })
  return (
    <>
      <Header title="Doctors & parties" subtitle="Doctors, MO, FA and customers"
        onExport={() => downloadCsv('parties.csv', [['Name', 'Role', 'Speciality', 'Hospital', 'Mobile', 'Area', 'GSTIN', 'Drug licence', 'Credit days', 'Orders', 'Revenue', 'Outstanding'],
          ...contacts.map((c) => [c.name, c.role, c.speciality, c.hospital, c.phone, c.area, c.gstin, c.licence, c.creditDays, of(c).length, revenue(c), outstanding(c)])])}>
        <button className="btn primary" onClick={() => setEdit(BLANK)}><Icon name="plus" /> Add Party</button>
      </Header>
      <Stats items={[
        { label: 'Total', value: contacts.length, icon: 'contacts', color: 'indigo', note: 'All parties' },
        ...[['Doctor', 'Doctors', 'amber'], ['MO', 'MO', 'green'], ['FA', 'FA', 'red']].map(([role, label, color]) => (
          { label, value: contacts.filter((c) => c.role === role).length, icon: 'contacts', color, note: 'Registered' })),
      ]} />
      <Sheet
        title="All Parties"
        rows={contacts}
        text={(c) => [c.name, c.role, c.area, c.hospital, c.phone].join(' ')}
        amountOf={revenue}
        group={{ label: 'Role', of: (c) => c.role }}
        onRow={(c) => show(c, true)}
        edit={(c) => ['Edit details', () => show(c)]}
        menu={(c) => [['Delete', () => del(c)]]}
        columns={[
          { label: 'Name', render: (c) => <span><b>{c.name}</b><small className="sub">{[c.speciality, c.hospital].filter(Boolean).join(' · ')}</small></span> },
          { label: 'Role', render: (c) => <Badge tone="info">{c.role}</Badge> },
          { label: 'Mobile / Area', render: (c) => <span>{c.phone || '—'}<small className="sub">{c.area}</small></span> },
          { label: 'Credit', render: (c) => (c.creditDays > 0 ? c.creditDays + ' days' : 'Cash') },
          { label: 'Orders', render: (c) => of(c).length },
          { label: 'Revenue', num: true, render: (c) => money(revenue(c)) },
          { label: 'Outstanding', num: true, render: (c) => money(outstanding(c)) },
        ]}
      />
      {edit && (
        <FormModal title={edit.view ? 'Details' : edit.id ? 'Edit details' : 'Add person or party'} initial={edit} onClose={() => setEdit(null)}
          view={edit.view} onEdit={() => setEdit({ ...edit, view: false })} onDelete={edit.view ? () => del(edit) : undefined}
          onSave={({ view, ...v }) => saveContact({ ...v, name: v.name.trim(), role: v.role.trim(), creditDays: Number(v.creditDays) || 0 })}>
          {(bind) => (
            <>
              <h3 className="form-section">Basic</h3>
              <Field label="Name *"><input {...bind('name')} required /></Field>
              <Field label="Role (choose or type) *">
                <input {...bind('role')} list="roles" required />
                <datalist id="roles">{roles.map((r) => <option key={r} value={r} />)}</datalist>
              </Field>
              <Field label="Speciality / designation"><input {...bind('speciality')} /></Field>
              <Field label="Hospital / institute"><input {...bind('hospital')} /></Field>
              <Field label="Mobile"><input {...bind('phone', 'tel')} /></Field>
              <Field label="Email"><input {...bind('email', 'email')} /></Field>
              <Field label="Area"><input {...bind('area')} /></Field>
              <Field label="Address" wide><input {...bind('address')} /></Field>

              <h3 className="form-section">Billing</h3>
              <Field label="GSTIN"><input {...bind('gstin')} /></Field>
              <Field label="Drug licence no."><input {...bind('licence')} /></Field>
              <Field label="Credit days (0 = cash)"><input {...bind('creditDays', 'number')} min="0" /></Field>
              <Field label="Notes" wide><input {...bind('notes')} /></Field>
            </>
          )}
        </FormModal>
      )}
    </>
  )
}
