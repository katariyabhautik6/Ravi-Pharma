import { useState } from 'react'
import { useStore, saveTask, remove, today } from '../store.js'
import { Header, Stats, Sheet, Badge, Icon, Field, FormModal, Select, fmtDate, downloadCsv } from '../ui.jsx'

const statusOf = (t) => (t.done ? 'Done' : t.due && t.due < today() ? 'Overdue' : 'Pending')

export default function Tasks() {
  const { tasks } = useStore()
  const [title, setTitle] = useState('')
  const [open, setOpen] = useState(null)
  const [due, setDue] = useState(today())
  const count = (s) => tasks.filter((t) => statusOf(t) === s).length
  const rows = [...tasks].sort((a, b) => a.done - b.done || (a.due || '9').localeCompare(b.due || '9'))
  const toggle = (t) => saveTask({ ...t, done: !t.done })
  const del = (t) => confirm('Delete this task?') && (remove('tasks', t.id), setOpen(null))
  const add = (e) => {
    e.preventDefault()
    if (!title.trim()) {
      setOpen({ title: '', due, done: false })
      return
    }
    saveTask({ title: title.trim(), due, done: false })
    setTitle('')
  }
  return (
    <>
      <Header title="Pending work" subtitle="Tasks and due dates"
        onExport={() => downloadCsv('tasks.csv', [['Task', 'Due', 'Status'], ...rows.map((t) => [t.title, t.due, statusOf(t)])])} />
      <Stats items={[
        { label: 'Total Tasks', value: tasks.length, icon: 'tasks', color: 'indigo', note: 'All time' },
        { label: 'Pending', value: count('Pending'), icon: 'clock', color: 'amber', note: 'On schedule' },
        { label: 'Done', value: count('Done'), icon: 'check', color: 'green', note: 'Completed' },
        { label: 'Overdue', value: count('Overdue'), icon: 'alert', color: 'red', note: 'Past due date' },
      ]} />
      <form className="card pad quick-add" onSubmit={add}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" aria-label="Task" />
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
        <button className="btn primary"><Icon name="plus" /> Add Task</button>
      </form>
      <Sheet
        title="All Tasks"
        rows={rows}
        text={(t) => t.title}
        statuses={['Pending', 'Overdue', 'Done'].map((s) => ({ label: s, test: (t) => statusOf(t) === s }))}
        onRow={(t) => setOpen({ ...t, view: true })}
        edit={(t) => ['Edit task', () => setOpen(t)]}
        menu={(t) => [[t.done ? 'Reopen task' : 'Mark done', () => toggle(t)], ['Delete task', () => del(t)]]}
        columns={[
          { label: 'Task', render: (t) => <b className={t.done ? 'done' : ''}>{t.title}</b> },
          { label: 'Due date', render: (t) => fmtDate(t.due) },
          { label: 'Status', render: (t) => <Badge tone={t.done ? 'good' : statusOf(t) === 'Overdue' ? 'bad' : 'warn'}>{statusOf(t)}</Badge> },
        ]}
      />
      {open && (
        <FormModal key={open.id || 'new'} title={open.view ? 'Task details' : open.id ? 'Edit task' : 'Add task'} initial={open} onClose={() => setOpen(null)}
          view={open.view} onEdit={() => setOpen({ ...open, view: false })} onDelete={open.view && open.id ? () => del(open) : undefined}
          onSave={({ view, ...v }) => {
            if (!v.title.trim()) throw new Error('Enter what needs to be done.')
            saveTask({ ...v, title: v.title.trim(), done: v.done === true || v.done === 'true' })
          }}>
          {(bind) => (
            <>
              <Field label="Task" wide><input {...bind('title')} required /></Field>
              <Field label="Due date"><input {...bind('due', 'date')} /></Field>
              <Field label="Status"><Select {...bind('done')} type={undefined}><option value="false">Pending</option><option value="true">Done</option></Select></Field>
            </>
          )}
        </FormModal>
      )}
    </>
  )
}
