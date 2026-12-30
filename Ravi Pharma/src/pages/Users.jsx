import { useState } from 'react'
import { useStore, saveUser, deleteUser, saveSettings, resetData, clearData } from '../store.js'
import { Header, Sheet, Field, FormModal, Badge, Icon, Select } from '../ui.jsx'

export default function Users() {
  const { users, settings } = useStore()
  const [edit, setEdit] = useState(null)
  const [shop, setShop] = useState(settings)
  const [saved, setSaved] = useState(false)
  const show = (u, view) => setEdit({ ...u, password: '', view })
  const del = (u) => {
    if (!confirm(`Delete the account of ${u.name}?`)) return
    try {
      deleteUser(u.id)
      setEdit(null)
    } catch (e) {
      alert(e.message)
    }
  }
  const bind = (key) => ({ value: shop[key], onChange: (e) => (setShop({ ...shop, [key]: e.target.value }), setSaved(false)) })

  return (
    <>
      <Header title="Users & settings" subtitle="Accounts, access and bill details">
        <button className="btn primary" onClick={() => setEdit({ name: '', username: '', password: '', role: 'staff', active: true })}><Icon name="plus" /> Add User</button>
      </Header>
      <Sheet
        title="All Users"
        rows={users}
        onRow={(u) => show(u, true)}
        edit={(u) => ['Edit user', () => show(u)]}
        menu={(u) => [['Delete user', () => del(u)]]}
        columns={[
          { label: 'Name', render: (u) => <b>{u.name}</b> },
          { label: 'User ID', render: (u) => <span className="id">{u.username}</span> },
          { label: 'Access', render: (u) => (u.role === 'admin' ? 'Everything' : 'Billing only') },
          { label: 'Status', render: (u) => <Badge tone={u.active ? 'good' : 'bad'}>{u.active ? 'Active' : 'Disabled'}</Badge> },
        ]}
      />

      <h2 className="section-title">Business details (printed on bills)</h2>
      <form className="card pad" onSubmit={(e) => (e.preventDefault(), saveSettings(shop), setSaved(true))}>
        <div className="form-grid">
          <Field label="Business name"><input {...bind('name')} required /></Field>
          <Field label="Phone"><input {...bind('phone')} /></Field>
          <Field label="GSTIN"><input {...bind('gstin')} /></Field>
          <Field label="Drug licence number"><input {...bind('licence')} /></Field>
          <Field label="Address" wide><input {...bind('address')} /></Field>
          <Field label="Bank details (printed on bills)" wide><input {...bind('bank')} /></Field>
          <Field label="Terms and conditions" wide><input {...bind('terms')} /></Field>
        </div>
        <div className="modal-foot">
          {saved && <span className="muted" role="status">Saved.</span>}
          <button className="btn primary">Save details</button>
        </div>
      </form>

      <h2 className="section-title">Demo data</h2>
      <div className="card pad actions">
        <button className="btn" onClick={() => confirm('Replace everything with sample data and sign out?') && resetData()}>Restore sample data</button>
        <button className="btn danger" onClick={() => confirm('Delete all products, bills, purchases, tasks, tenders and parties? This cannot be undone.') && clearData()}>Start empty</button>
      </div>

      {edit && (
        <FormModal
          title={edit.view ? 'User details' : edit.id ? 'Edit user' : 'Add user'}
          view={edit.view}
          onEdit={() => setEdit({ ...edit, view: false })}
          onDelete={edit.view ? () => del(edit) : undefined}
          initial={edit}
          onClose={() => setEdit(null)}
          onSave={({ view, ...v }) => saveUser({ ...v, active: v.active === true || v.active === 'true' })}
        >
          {(b) => (
            <>
              <Field label="Name"><input {...b('name')} required /></Field>
              <Field label="User ID"><input {...b('username')} autoCapitalize="none" autoComplete="off" required /></Field>
              <Field label={edit.id ? 'New password (blank keeps old)' : 'Password'}><input {...b('password', 'password')} autoComplete="new-password" /></Field>
              <Field label="Access">
                <Select {...b('role')} type={undefined}>
                  <option value="staff">Billing only</option>
                  <option value="admin">Administrator</option>
                </Select>
              </Field>
              <Field label="Status">
                <Select {...b('active')} type={undefined}>
                  <option value="true">Active</option>
                  <option value="false">Disabled</option>
                </Select>
              </Field>
            </>
          )}
        </FormModal>
      )}
    </>
  )
}
