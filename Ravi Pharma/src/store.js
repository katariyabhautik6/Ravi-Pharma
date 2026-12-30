// All data and business rules live here. To move to a real server,
// replace the load/commit functions and keep the action names.
import { useSyncExternalStore } from 'react'
import { sha256 } from 'js-sha256'
import { seed } from './seed.js'

const KEY = 'ravi-pharma-data-v1'
const SESSION = 'ravi-pharma-session'

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export const round = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
export const today = () => {
  const d = new Date()
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const hashPassword = (password, salt) => sha256(salt + ':' + password)

// Data saved by an earlier version gets the newer fields from the sample records.
function upgrade(saved) {
  const sample = seed()
  for (const key of ['products', 'contacts', 'tenders', 'bills', 'purchases']) {
    saved[key] = saved[key].map((x) => ({ ...sample[key].find((s) => s.id === x.id), ...x }))
  }
  saved.settings = { ...sample.settings, ...saved.settings }
  // Add the sample history once, and only where the sample bills are still present.
  if (!saved.history && saved.bills.some((b) => b.id === 'b1')) {
    saved.bills = [...saved.bills, ...sample.bills.filter((b) => b.id.startsWith('h'))]
    saved.purchases = [...saved.purchases, ...sample.purchases.filter((p) => p.id.startsWith('hp'))]
    saved.history = true
  }
  return saved
}

function load() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return upgrade(JSON.parse(saved))
  } catch {
    /* unreadable data: start from the sample set */
  }
  return seed()
}

let state = load()
let userId = localStorage.getItem(SESSION)
let snapshot = { ...state, userId }
const listeners = new Set()

function emit() {
  snapshot = { ...state, userId }
  listeners.forEach((l) => l())
}

function commit(changes) {
  const next = { ...state, ...changes }
  localStorage.setItem(KEY, JSON.stringify(next)) // throws if storage is full
  state = next
  emit()
}

// Keep several open tabs in step so one does not overwrite another.
window.addEventListener('storage', (e) => {
  if (e.key === KEY || e.key === SESSION) {
    state = load()
    userId = localStorage.getItem(SESSION)
    emit()
  }
})

export function useStore() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => snapshot,
  )
}

const upsert = (list, item) =>
  item.id && list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x))
    : [{ ...item, id: item.id || uid() }, ...list]

/* ---------- sign in and users ---------- */
export function signIn(username, password) {
  const user = state.users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase())
  if (!user || !user.active || user.hash !== hashPassword(password, user.salt)) return false
  userId = user.id
  localStorage.setItem(SESSION, userId)
  emit()
  return true
}

export function signOut() {
  userId = null
  localStorage.removeItem(SESSION)
  emit()
}

export function saveUser({ password, ...user }) {
  user.username = user.username.trim()
  if (state.users.some((u) => u.id !== user.id && u.username.toLowerCase() === user.username.toLowerCase()))
    throw new Error('That user ID is already taken.')
  if (!user.id && !password) throw new Error('Set a password for the new user.')
  if (password && password.length < 6) throw new Error('Password must be at least 6 characters.')
  if (password) {
    user.salt = uid()
    user.hash = hashPassword(password, user.salt)
  }
  const users = upsert(state.users, user)
  if (!users.some((u) => u.role === 'admin' && u.active)) throw new Error('At least one active admin is required.')
  commit({ users })
}

export function deleteUser(id) {
  if (id === userId) throw new Error('You cannot delete the account you are signed in with.')
  const users = state.users.filter((u) => u.id !== id)
  if (!users.some((u) => u.role === 'admin' && u.active)) throw new Error('At least one active admin is required.')
  commit({ users })
}

/* ---------- products ---------- */
export function saveProduct(product) {
  const name = product.name.trim()
  if (state.products.some((p) => p.id !== product.id && p.name.toLowerCase() === name.toLowerCase()))
    throw new Error('A product with this name already exists.')
  commit({ products: upsert(state.products, { ...product, name }) })
}

// Rows with a known product name update it; the rest are added.
export function importProducts(rows) {
  let products = [...state.products]
  let added = 0
  let updated = 0
  for (const row of rows) {
    const i = products.findIndex((p) => p.name.toLowerCase() === row.name.toLowerCase())
    if (i >= 0) {
      products[i] = { ...products[i], ...row }
      updated++
    } else {
      products.push({
        generic: '', form: '', company: '', pack: '', batch: '', expiry: '', hsn: '', rack: '', supplier: '', mrp: 0, discount: 0,
        purchaseRate: 0, saleRate: 0, gst: 0, stock: 0, reorder: 10,
        ...row,
        id: uid(),
      })
      added++
    }
  }
  commit({ products })
  return { added, updated }
}

/* ---------- purchases ---------- */
export function addPurchase({ productId, qty, free, rate, mrp, batch, expiry, supplier, invoiceNo, payment, date }) {
  const product = state.products.find((p) => p.id === productId)
  if (!product) throw new Error('Choose a product.')
  if (!(qty > 0) || !Number.isInteger(qty)) throw new Error('Quantity must be a whole number above zero.')
  if (!(free >= 0) || !Number.isInteger(free)) throw new Error('Free quantity must be a whole number.')
  if (!(rate >= 0)) throw new Error('Enter the purchase rate.')
  const update = { stock: product.stock + qty + free, purchaseRate: rate, supplier: supplier.trim() }
  if (batch) update.batch = batch.trim()
  if (expiry) update.expiry = expiry
  if (mrp) update.mrp = mrp
  commit({
    products: state.products.map((p) => (p.id === productId ? { ...p, ...update } : p)),
    purchases: [
      { id: uid(), mrp, date, supplier: supplier.trim(), invoiceNo: invoiceNo.trim(), payment, productId, name: product.name, batch, expiry, qty, free, rate, amount: round(qty * rate) },
      ...state.purchases,
    ],
  })
}

// Move stock by the given amounts per product; refuses to go below zero.
function moveStock(products, changes) {
  return products.map((p) => {
    if (!changes[p.id]) return p
    const stock = p.stock + changes[p.id]
    if (stock < 0) throw new Error(`${p.name}: some of this stock is already sold, so it cannot be reduced that far.`)
    return { ...p, stock }
  })
}

export function updatePurchase(id, { productId, qty, free, rate, mrp, batch, expiry, supplier, invoiceNo, payment, date }) {
  const old = state.purchases.find((p) => p.id === id)
  const product = state.products.find((p) => p.id === productId)
  if (!old || !product) throw new Error('Choose a product.')
  if (!(qty > 0) || !Number.isInteger(qty)) throw new Error('Quantity must be a whole number above zero.')
  if (!(free >= 0) || !Number.isInteger(free)) throw new Error('Free quantity must be a whole number.')
  if (!(rate >= 0)) throw new Error('Enter the purchase rate.')
  const changes = { [old.productId]: -(old.qty + (old.free || 0)) }
  changes[productId] = (changes[productId] || 0) + qty + free
  const purchases = state.purchases.map((p) =>
    p.id === id ? { ...p, date, supplier: supplier.trim(), invoiceNo: invoiceNo.trim(), payment, productId, name: product.name, batch, expiry, mrp, qty, free, rate, amount: round(qty * rate) } : p)
  let products = moveStock(state.products, changes)
  // The product's batch and rates follow its latest purchase only.
  const latest = purchases.filter((p) => p.productId === productId).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (latest.id === id) {
    const update = { purchaseRate: rate, supplier: supplier.trim(), ...(batch && { batch: batch.trim() }), ...(expiry && { expiry }), ...(mrp && { mrp }) }
    products = products.map((p) => (p.id === productId ? { ...p, ...update } : p))
  }
  commit({ purchases, products })
}

export function deletePurchase(id) {
  const old = state.purchases.find((p) => p.id === id)
  if (!old) return
  commit({ purchases: state.purchases.filter((p) => p.id !== id), products: moveStock(state.products, { [old.productId]: -(old.qty + (old.free || 0)) }) })
}

/* ---------- bills (each bill is also an order to deliver) ---------- */
// Line discount first, then the discount given on the whole bill.
export const lineValue = (i) => round(i.qty * i.rate * (1 - (i.disc || 0) / 100) * (1 - (i.billDisc || 0) / 100))

export function totals(items) {
  const subtotal = round(items.reduce((s, i) => s + lineValue(i), 0))
  const discount = round(items.reduce((s, i) => s + round(i.qty * i.rate) - lineValue(i), 0))
  const tax = round(items.reduce((s, i) => s + round((lineValue(i) * i.gst) / 100), 0))
  return { discount, subtotal, tax, total: Math.round(subtotal + tax) }
}

// Stock a bill is holding, per product.
const held = (bill) => {
  const qty = {}
  if (bill && !bill.cancelled) bill.items.forEach((i) => (qty[i.productId] = (qty[i.productId] || 0) + i.qty + (i.free || 0)))
  return qty
}

// Returns the stock the bill needs. `back` is what the bill being edited already holds.
function checkBill({ items, date, customer }, back = {}) {
  if (!customer.trim()) throw new Error('Enter the customer name.')
  if (!items.length) throw new Error('Add at least one product.')
  const needed = {}
  for (const i of items) {
    if (!(i.qty > 0) || !Number.isInteger(i.qty)) throw new Error(`Enter a whole quantity for ${i.name}.`)
    if (!(i.free >= 0) || !Number.isInteger(i.free)) throw new Error(`Free quantity of ${i.name} must be a whole number.`)
    if (!(i.disc >= 0 && i.disc <= 100)) throw new Error(`Discount on ${i.name} must be 0 to 100%.`)
    if (!(i.rate >= 0)) throw new Error(`Enter a rate for ${i.name}.`)
    if (!(i.gst >= 0 && i.gst <= 100)) throw new Error(`GST on ${i.name} must be 0 to 100%.`)
    if (!((i.billDisc || 0) >= 0 && (i.billDisc || 0) <= 100)) throw new Error('Discount on the whole bill must be 0 to 100%.')
    if (i.mrp > 0 && round(i.rate * (1 - i.disc / 100) * (1 + i.gst / 100)) > i.mrp) throw new Error(`${i.name}: rate with GST is above the MRP.`)
    needed[i.productId] = (needed[i.productId] || 0) + i.qty + i.free
  }
  for (const [id, qty] of Object.entries(needed)) {
    const p = state.products.find((x) => x.id === id)
    if (!p) throw new Error('A product on this bill no longer exists.')
    const available = p.stock + (back[id] || 0)
    if (qty > available) throw new Error(`Only ${available} of ${p.name} in stock.`)
    if (p.expiry && p.expiry < date.slice(0, 7)) throw new Error(`${p.name} has expired and cannot be billed.`)
  }
  return needed
}

const withCost = (items, old) =>
  items.map((i) => ({ ...i, cost: old?.items.find((x) => x.productId === i.productId)?.cost ?? state.products.find((p) => p.id === i.productId).purchaseRate }))

export function createBill({ items, date, customer, ...info }) {
  const needed = checkBill({ items, date, customer })
  const number = state.nextBill
  const bill = {
    ...info,
    id: uid(),
    number: 'RP-' + String(number).padStart(4, '0'),
    date,
    customer: customer.trim(),
    items: withCost(items),
    ...totals(items),
    paid: info.billType === 'Cash',
    delivery: 'Pending',
    cancelled: false,
    by: state.users.find((u) => u.id === userId)?.name || '',
  }
  commit({
    bills: [bill, ...state.bills],
    nextBill: number + 1,
    products: state.products.map((p) => (needed[p.id] ? { ...p, stock: p.stock - needed[p.id] } : p)),
  })
  return bill
}

export function updateBill(id, { items, date, customer, ...info }) {
  const old = state.bills.find((b) => b.id === id)
  if (!old || old.cancelled) throw new Error('A cancelled bill cannot be changed.')
  const back = held(old)
  const needed = checkBill({ items, date, customer }, back)
  const bill = {
    ...old,
    ...info,
    date,
    customer: customer.trim(),
    items: withCost(items, old),
    ...totals(items),
    // A cash bill is paid; a credit bill stays paid only if it was already marked so.
    paid: info.billType === 'Cash' || (old.billType === 'Credit' && old.paid),
  }
  commit({
    bills: state.bills.map((b) => (b.id === id ? bill : b)),
    products: state.products.map((p) => (back[p.id] || needed[p.id] ? { ...p, stock: p.stock + (back[p.id] || 0) - (needed[p.id] || 0) } : p)),
  })
  return bill
}

// The bill number is not used again.
export function deleteBill(id) {
  const back = held(state.bills.find((b) => b.id === id))
  commit({
    bills: state.bills.filter((b) => b.id !== id),
    products: state.products.map((p) => (back[p.id] ? { ...p, stock: p.stock + back[p.id] } : p)),
  })
}

export const markPaid = (id) => commit({ bills: state.bills.map((b) => (b.id === id ? { ...b, paid: true, paidOn: today() } : b)) })

export function cancelBill(id) {
  const bill = state.bills.find((b) => b.id === id)
  if (!bill || bill.cancelled || bill.delivery === 'Delivered') return
  const back = {}
  bill.items.forEach((i) => (back[i.productId] = (back[i.productId] || 0) + i.qty + (i.free || 0)))
  commit({
    bills: state.bills.map((b) => (b.id === id ? { ...b, cancelled: true } : b)),
    products: state.products.map((p) => (back[p.id] ? { ...p, stock: p.stock + back[p.id] } : p)),
  })
}

export function setDelivery(id, delivery, details = {}) {
  commit({ bills: state.bills.map((b) => (b.id === id ? { ...b, ...details, delivery } : b)) })
}

/* ---------- tasks, tenders, contacts, settings ---------- */
export const saveTask = (task) => commit({ tasks: upsert(state.tasks, task) })
export const saveTender = (tender) => commit({ tenders: upsert(state.tenders, tender) })
export const saveContact = (contact) => commit({ contacts: upsert(state.contacts, contact) })
export const remove = (collection, id) => commit({ [collection]: state[collection].filter((x) => x.id !== id) })

export function addRemark(tenderId, text) {
  const by = state.users.find((u) => u.id === userId)?.name || ''
  commit({
    tenders: state.tenders.map((t) =>
      t.id === tenderId ? { ...t, remarks: [{ id: uid(), date: today(), by, text: text.trim() }, ...t.remarks] } : t,
    ),
  })
}

export const saveSettings = (settings) => commit({ settings })
export const resetData = () => (commit(seed()), signOut())
export const clearData = () =>
  commit({ products: [], purchases: [], bills: [], tasks: [], tenders: [], contacts: [], nextBill: 1 })
