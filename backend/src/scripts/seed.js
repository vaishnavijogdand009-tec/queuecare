// Creates demo accounts, providers, services and appointment slots for local development.
//   npm run seed          create demo data if missing
//   npm run seed:reset    remove previous demo data first
// All demo accounts use the password: Password123
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Provider = require('../models/Provider');
const Service = require('../models/Service');
const Slot = require('../models/Slot');
const Token = require('../models/Token');
const Counter = require('../models/Counter');
const Appointment = require('../models/Appointment');
const QueueEvent = require('../models/QueueEvent');
const Notification = require('../models/Notification');
const { toGeoPoint } = require('../utils/geo');
const { generateSlots } = require('../utils/slots');

const PASSWORD = 'Password123';
const DOMAIN = '@queuecare.demo';
const baseLat = parseFloat(process.env.SEED_LAT || '28.6139');
const baseLng = parseFloat(process.env.SEED_LNG || '77.2090');
const image = (name) => `https://picsum.photos/seed/${encodeURIComponent(name)}/800/500`;

const allDay = { days: [0, 1, 2, 3, 4, 5, 6], opensAt: '00:00', closesAt: '23:59' };

const PROVIDERS = [
  {
    name: 'City Care Hospital', category: 'hospital', dLat: 0.004, dLng: 0.006, area: 'Central District',
    description: 'Multi-speciality hospital with outpatient departments and a 24x7 pharmacy.',
    services: [
      { name: 'General OPD Consultation', fee: 300, mins: 12, appt: true, desc: 'Consultation with a general physician.' },
      { name: 'Blood Test Collection', fee: 450, mins: 6, appt: false, desc: 'Sample collection counter. Reports in 24 hours.' },
    ],
  },
  {
    name: 'Green Valley Clinic', category: 'clinic', dLat: -0.008, dLng: 0.011, area: 'Green Park',
    description: 'Family clinic for paediatrics, skin care and routine check-ups.',
    services: [
      { name: 'Paediatric Check-up', fee: 400, mins: 15, appt: true, desc: 'Child health and vaccination advice.' },
      { name: 'Skin Consultation', fee: 500, mins: 15, appt: true, desc: 'Dermatology consultation.' },
    ],
  },
  {
    name: 'Unity Bank - Main Branch', category: 'bank', dLat: 0.012, dLng: -0.007, area: 'Market Road',
    description: 'Full-service branch for accounts, loans and cash services.',
    services: [
      { name: 'Cash Deposit and Withdrawal', fee: 0, mins: 5, appt: false, desc: 'Counter service for cash transactions.' },
      { name: 'New Account Opening', fee: 0, mins: 25, appt: true, desc: 'Savings and current account opening with KYC.' },
    ],
  },
  {
    name: 'Riverside College Admissions Office', category: 'college', dLat: -0.015, dLng: -0.012, area: 'University Enclave',
    description: 'Admissions, fee payment and document verification.',
    services: [
      { name: 'Document Verification', fee: 0, mins: 10, appt: true, desc: 'Verify original documents for admission.' },
      { name: 'Fee Payment Counter', fee: 0, mins: 4, appt: false, desc: 'Pay semester fees at the counter.' },
    ],
  },
  {
    name: 'District Passport Seva Kendra', category: 'government', dLat: 0.02, dLng: 0.015, area: 'Civil Lines',
    description: 'Government service centre for passport applications and renewals.',
    services: [
      { name: 'Passport Application Submission', fee: 1500, mins: 20, appt: true, desc: 'Biometrics and document check.' },
    ],
  },
  {
    name: 'Glow Studio Salon', category: 'salon', dLat: -0.003, dLng: -0.004, area: 'Central District',
    description: 'Hair, skin and grooming services.',
    services: [
      { name: 'Haircut and Styling', fee: 350, mins: 30, appt: true, desc: 'Cut, wash and styling.' },
      { name: 'Facial', fee: 900, mins: 45, appt: true, desc: 'Cleansing facial with massage.' },
    ],
  },
  {
    name: 'FixIt Mobile Repair Centre', category: 'repair', dLat: 0.007, dLng: 0.002, area: 'Electronics Market',
    description: 'Phone and laptop repairs with same-day service for common faults.',
    services: [
      { name: 'Screen Replacement', fee: 2500, mins: 40, appt: false, desc: 'Phone screen replacement while you wait.' },
      { name: 'Device Diagnosis', fee: 0, mins: 10, appt: false, desc: 'Free diagnosis and quote.' },
    ],
  },
];

async function wipeDemoData() {
  const users = await User.find({ email: new RegExp(`${DOMAIN.replace('.', '\\.')}$`) }).select('_id');
  const userIds = users.map((u) => u._id);
  const providers = await Provider.find({ ownerUserId: { $in: userIds } }).select('_id');
  const providerIds = providers.map((p) => p._id);
  await Promise.all([
    Service.deleteMany({ providerId: { $in: providerIds } }),
    Slot.deleteMany({ providerId: { $in: providerIds } }),
    Token.deleteMany({ $or: [{ providerId: { $in: providerIds } }, { customerId: { $in: userIds } }] }),
    Appointment.deleteMany({ $or: [{ providerId: { $in: providerIds } }, { customerId: { $in: userIds } }] }),
    QueueEvent.deleteMany({ providerId: { $in: providerIds } }),
    Notification.deleteMany({ userId: { $in: userIds } }),
    Counter.deleteMany({ _id: new RegExp(`^(${providerIds.map(String).join('|') || 'none'}):`) }),
  ]);
  await Provider.deleteMany({ _id: { $in: providerIds } });
  await User.deleteMany({ _id: { $in: userIds } });
}

async function main() {
  await mongoose.connect(env.mongoUri);
  await mongoose.syncIndexes();

  if (process.argv.includes('--reset')) {
    await wipeDemoData();
    console.log('Previous demo data removed');
  } else if (await User.exists({ email: `customer${DOMAIN}` })) {
    console.log('Demo data already exists. Run "npm run seed:reset" to recreate it.');
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(PASSWORD, env.bcryptRounds);
  await User.create({ name: 'Demo Customer', email: `customer${DOMAIN}`, passwordHash, role: 'customer', phone: '9000000000' });
  await User.create({ name: 'Second Customer', email: `customer2${DOMAIN}`, passwordHash, role: 'customer' });

  let index = 1;
  for (const p of PROVIDERS) {
    const owner = await User.create({
      name: `${p.name} Admin`,
      email: `provider${index}${DOMAIN}`,
      passwordHash,
      role: 'provider',
      phone: `90000000${String(index).padStart(2, '0')}`,
    });
    const provider = await Provider.create({
      ownerUserId: owner._id,
      organisationName: p.name,
      category: p.category,
      description: p.description,
      phone: owner.phone,
      address: { line1: `${index * 11} ${p.area}`, area: p.area, city: 'New Delhi', state: 'Delhi', postalCode: '110001' },
      location: toGeoPoint(baseLng + p.dLng, baseLat + p.dLat),
      profileImageUrl: image(p.name),
      profileImagePublicId: `seed/${index}`,
      isActive: true,
    });

    for (const s of p.services) {
      const service = await Service.create({
        providerId: provider._id,
        name: s.name,
        description: s.desc,
        fee: s.fee,
        estimatedDurationMinutes: s.mins,
        imageUrl: image(`${p.name}-${s.name}`),
        imagePublicId: `seed/${index}-${s.name}`,
        availability: allDay,
        supportsTokens: true,
        supportsAppointments: s.appt,
        isActive: true,
      });

      if (s.appt) {
        for (let day = 1; day <= 3; day += 1) {
          const start = new Date();
          start.setDate(start.getDate() + day);
          start.setHours(10, 0, 0, 0);
          const end = new Date(start.getTime() + 4 * 3600 * 1000);
          const slots = generateSlots(start, end, Math.max(s.mins, 15));
          await Slot.insertMany(slots.map((x) => ({ serviceId: service._id, providerId: provider._id, start: x.start, end: x.end })));
        }
      }
    }
    index += 1;
  }

  console.log(`Seeded ${PROVIDERS.length} providers around (${baseLat}, ${baseLng}).`);
  console.log(`Customer login: customer${DOMAIN} / ${PASSWORD}`);
  console.log(`Provider login: provider1${DOMAIN} ... provider${PROVIDERS.length}${DOMAIN} / ${PASSWORD}`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
