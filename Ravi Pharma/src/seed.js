// Sample data for the demo. None of it is real client data.
import { sha256 } from 'js-sha256'

const day = (offset) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const month = (offset) => {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  return day(0) && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function seed() {
  const user = (id, name, username, password, role) => ({
    id, name, username, role, active: true, salt: id, hash: sha256(id + ':' + password),
  })
  const P = (id, name, company, pack, purchaseRate, saleRate, gst, stock, reorder, expiry) => ({
    id, name, company, pack, purchaseRate, saleRate, gst, stock, reorder, expiry, batch: 'B-' + id.toUpperCase(), hsn: '3004',
    mrp: Math.round(saleRate * 1.25), discount: 0, supplier: 'Sample Distributor', rack: 'R-' + id.slice(1),
    generic: name.replace(/ \d+ mg$/, ''), form: /Sachet/.test(name) ? 'Sachet' : /Gloves/.test(name) ? 'Surgical' : /Amoxicillin/.test(name) ? 'Capsule' : 'Tablet',
  })
  const products = [
    P('p1', 'Paracetamol 500 mg', 'Sample Labs', '10 x 10', 92, 118, 5, 240, 50, month(18)),
    P('p2', 'Amoxicillin 250 mg', 'Sample Labs', '10 x 10', 210, 268, 5, 85, 40, month(11)),
    P('p3', 'Cetirizine 10 mg', 'Demo Remedies', '10 x 10', 48, 66, 5, 160, 30, month(20)),
    P('p4', 'Pantoprazole 40 mg', 'Demo Remedies', '10 x 10', 135, 182, 5, 18, 30, month(9)),
    P('p5', 'ORS Sachet', 'Example Healthcare', '30 sachets', 240, 310, 5, 64, 20, month(2)),
    P('p6', 'Surgical Gloves', 'Example Healthcare', '100 pcs', 320, 405, 5, 12, 25, month(30)),
  ]
  const contacts = [
    { id: 'c1', name: 'Dr. A. Sharma', role: 'Doctor', phone: '', area: 'Sample area' },
    { id: 'c2', name: 'City Health Centre', role: 'MO', phone: '', area: 'Sample area' },
    { id: 'c3', name: 'Field Associate 1', role: 'FA', phone: '', area: 'Sample area' },
  ]
  contacts.forEach((c, i) => Object.assign(c, {
    phone: `90000 0000${i + 1}`, address: 'Sample address', gstin: '', licence: '', creditDays: [15, 30, 0][i],
  }))
  const bill = (n, offset, c, productId, qty, delivery) => {
    const p = products.find((x) => x.id === productId)
    const subtotal = qty * p.saleRate
    const tax = Math.round(subtotal * p.gst) / 100
    return {
      id: 'b' + n, number: 'RP-' + String(n).padStart(4, '0'), date: day(offset), customer: c.name, contactId: c.id,
      items: [{ productId, name: p.name, pack: p.pack, batch: p.batch, expiry: p.expiry, hsn: p.hsn, mrp: p.mrp, qty, free: 0, disc: 0, rate: p.saleRate, gst: p.gst, cost: p.purchaseRate }],
      billType: c.creditDays ? 'Credit' : 'Cash', paymentMode: c.creditDays ? '' : 'Cash', dueDate: day(offset + c.creditDays), paid: !c.creditDays,
      phone: c.phone, address: c.address, gstin: '', licence: '', doctor: '', tenderId: '', poNo: '', supply: 'Within state', remarks: '', discount: 0,
      deliveryBy: day(offset + 2), transporter: delivery === 'Pending' ? '' : 'Delivery boy', vehicle: '', deliveredOn: delivery === 'Delivered' ? day(offset + 1) : '', receivedBy: '',
      subtotal, tax, total: Math.round(subtotal + tax), delivery, cancelled: false, by: 'Administrator',
    }
  }
  // Earlier months, so the dashboard graphs have something to show. Made-up figures.
  const olderBills = []
  const olderPurchases = []
  for (let m = 5; m >= 1; m--) {
    const at = (d) => {
      const x = new Date()
      x.setDate(1)
      x.setMonth(x.getMonth() - m)
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    }
    for (let k = 0; k < 4; k++) {
      const p = products[(m + k * 2) % products.length]
      const c = contacts[(m + k) % contacts.length]
      const qty = 4 + ((6 - m) * 3 + k * 5) % 14
      const value = qty * p.saleRate
      const tax = Math.round(value * p.gst) / 100
      olderBills.push({
        ...bill(1, 0, c, p.id, qty, 'Delivered'), id: `h${m}-${k}`, number: `RP-A${String((5 - m) * 4 + k + 1).padStart(2, '0')}`,
        date: at(4 + k * 6), dueDate: at(4 + k * 6), subtotal: value, tax, total: Math.round(value + tax), paid: true,
        deliveryBy: at(6 + k * 6), deliveredOn: at(5 + k * 6),
      })
    }
    const p = products[m % products.length]
    const qty = 12 + (6 - m) * 3
    olderPurchases.push({
      id: `hp${m}`, date: at(3), supplier: 'Sample Distributor', invoiceNo: `SD-0${900 + 6 - m}`, payment: 'Paid', batch: p.batch, expiry: p.expiry,
      productId: p.id, name: p.name, qty, free: 0, rate: p.purchaseRate, amount: qty * p.purchaseRate,
    })
  }
  return {
    history: true,
    users: [
      user('u1', 'Administrator', 'admin', 'admin123', 'admin'),
      user('u2', 'Billing Staff', 'staff', 'staff123', 'staff'),
    ],
    products,
    contacts,
    purchases: [
      // newest first
      { id: 'pu1', date: day(-6), supplier: 'Sample Distributor', invoiceNo: 'SD-1041', payment: 'Paid', batch: 'B-P1', expiry: month(18), free: 0, productId: 'p1', name: products[0].name, qty: 100, rate: 92, amount: 9200 },
      { id: 'pu2', date: day(-3), supplier: 'Sample Distributor', invoiceNo: 'SD-1078', payment: 'Unpaid', batch: 'B-P3', expiry: month(20), free: 0, productId: 'p3', name: products[2].name, qty: 80, rate: 48, amount: 3840 },
      ...olderPurchases.reverse(),
    ],
    bills: [
      bill(5, 0, contacts[0], 'p1', 12, 'Pending'),
      bill(4, -1, contacts[1], 'p2', 15, 'Dispatched'),
      bill(3, -2, contacts[2], 'p3', 20, 'Delivered'),
      bill(2, -4, contacts[1], 'p4', 25, 'Delivered'),
      bill(1, -5, contacts[0], 'p5', 8, 'Delivered'),
      ...olderBills.reverse(),
    ],
    nextBill: 6,
    tasks: [
      { id: 't1', title: 'Send tender documents', due: day(2), done: false },
      { id: 't2', title: 'Reorder surgical gloves', due: day(0), done: false },
    ],
    tenders: [
      {
        id: 'td1', title: 'Annual medicine supply (sample)', number: 'DHO/2026/014', emd: 5000, emdMode: 'DD', opening: day(14), contact: 'Store officer', period: '12 months', authority: 'District Health Office', due: day(12), value: 250000, status: 'Open',
        remarks: [{ id: 'r1', date: day(-1), by: 'Administrator', text: 'Rate list to be verified before submission.' }],
      },
    ],
    settings: { name: 'Ravi Pharma', address: '', phone: '', gstin: '', licence: '', bank: '', terms: 'Goods once sold will not be taken back.' },
  }
}
