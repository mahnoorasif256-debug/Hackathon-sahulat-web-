import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../model/User.js';
import ProviderProfile from '../model/ProviderProfile.js';
import Service from '../model/Service.js';
import Booking from '../model/Booking.js';
import Payment from '../model/Payment.js';
import Review from '../model/Review.js';
import Notification from '../model/Notification.js';

export const SAHULAT_AREAS = [
  'DHA Phase 5, Lahore',
  'Gulberg III, Lahore',
  'Model Town, Lahore',
  'Clifton Block 4, Karachi',
  'PECHS Block 2, Karachi',
  'F-7 Markaz, Islamabad',
  'Bahria Town Phase 7, Rawalpindi',
];

export const SAHULAT_POLICIES = [
  {
    id: 'pol-1',
    title: 'CNIC & Skill Verification Standard',
    category: 'Safety & Trust',
    summary:
      'Every Sahulat Verified provider submits a valid Pakistani CNIC and trade/medical certificate reviewed manually by our marketplace operations team.',
  },
  {
    id: 'pol-2',
    title: 'Transparent Fixed-Rate Pricing',
    category: 'Pricing & Wallet',
    summary:
      'Upfront base rates in PKR are locked when your booking is created. Sahulat Wallet payments include idempotency protection so duplicate taps never double-charge.',
  },
  {
    id: 'pol-3',
    title: 'Immutable Booking Audit Trail',
    category: 'Tracking & Disputes',
    summary:
      'Every status transition from Requested through Completed is timestamped with actor attribution and cannot be altered or erased.',
  },
  {
    id: 'pol-4',
    title: 'Slot Conflict Prevention & Rescheduling',
    category: 'Availability',
    summary:
      'Providers publish confirmed 2-hour visit windows. Once a slot is reserved, concurrent bookings for the same window are automatically blocked.',
  },
];

export async function seedDatabase() {
  const existingServicesCount = await Service.countDocuments();
  if (existingServicesCount > 0) {
    return;
  }

  console.log('[Sahulat Seed] Populating Sahulat Data Pack...');

  const servicesData = [
    {
      title: 'Inverter AC Master Service & Gas Refill',
      slug: 'inverter-ac-master-service',
      category: 'Appliance & AC',
      description:
        'Complete indoor/outdoor pressure wash, drain line clearing, filter sanitization, and amp/refrigerant pressure diagnostics for split & inverter AC units.',
      basePrice: 2800,
      durationMinutes: 90,
      areas: ['DHA Phase 5, Lahore', 'Gulberg III, Lahore', 'Clifton Block 4, Karachi', 'F-7 Markaz, Islamabad'],
      imageUrl: '/frontend/assets/images/hero_sahulat_home_1796539243429.jpg',
      highlights: ['60-day cooling warranty', 'Digital manifold gauge check', 'Zero mess protective cover'],
    },
    {
      title: 'Home Doctor & Vitals Consultation',
      slug: 'home-doctor-vitals-consultation',
      category: 'Health & Nursing',
      description:
        'PMDC-registered physician home visit for elderly care, fever evaluation, blood pressure & glucose screening, and prescription guidance.',
      basePrice: 3500,
      durationMinutes: 45,
      areas: ['DHA Phase 5, Lahore', 'Model Town, Lahore', 'Clifton Block 4, Karachi', 'F-7 Markaz, Islamabad'],
      imageUrl: '/frontend/assets/images/service_health_visit_1796539244386.jpg',
      highlights: ['PMDC verified clinician', 'Digital summary note', 'Follow-up check included'],
    },
    {
      title: 'Electrical Panel, UPS & Breaker Diagnostics',
      slug: 'electrical-panel-ups-diagnostics',
      category: 'Home Maintenance',
      description:
        'Load balancing, breaker replacement, UPS changeover wiring inspection, and earthing safety verification by licensed electricians.',
      basePrice: 1800,
      durationMinutes: 60,
      areas: ['DHA Phase 5, Lahore', 'Gulberg III, Lahore', 'PECHS Block 2, Karachi', 'Bahria Town Phase 7, Rawalpindi'],
      imageUrl: '/frontend/assets/images/service_electrical_repair_1796539243440.jpg',
      highlights: ['Fluke multimeter inspection', 'Short-circuit safety audit', 'Standardized spare pricing'],
    },
    {
      title: 'Deep Kitchen & Living Sanitization',
      slug: 'deep-kitchen-living-sanitization',
      category: 'Cleaning & Sanitization',
      description:
        'Two-person team deep scrub for marble countertops, range hoods, tile grout, and living area upholstery using food-safe disinfectants.',
      basePrice: 4500,
      durationMinutes: 150,
      areas: ['DHA Phase 5, Lahore', 'Gulberg III, Lahore', 'Clifton Block 4, Karachi', 'F-7 Markaz, Islamabad'],
      imageUrl: '/frontend/assets/images/service_home_cleaning_1796539244352.jpg',
      highlights: ['Hospital-grade surface spray', 'HEPA vacuuming included', 'Eco-safe kitchen degreasing'],
    },
    {
      title: 'Geyser & Plumbing Leak Restoration',
      slug: 'geyser-plumbing-leak-restoration',
      category: 'Home Maintenance',
      description:
        'Mixer valve replacement, underground line pressure check, water motor priming, and gas/electric geyser thermostat servicing.',
      basePrice: 1600,
      durationMinutes: 60,
      areas: ['Model Town, Lahore', 'PECHS Block 2, Karachi', 'Bahria Town Phase 7, Rawalpindi'],
      imageUrl: '/frontend/assets/images/service_electrical_repair_1796539243440.jpg',
      highlights: ['Pressure leak gauge test', 'No hidden callout fee', 'Verified plumbing kit'],
    },
    {
      title: 'O-Level & Matric STEM Home Tutoring',
      slug: 'olevel-matric-stem-tutoring',
      category: 'Tutoring & Education',
      description:
        '1-on-1 structured 90-minute home tutoring session for Mathematics, Physics, or Chemistry with past-paper diagnostic plan.',
      basePrice: 2200,
      durationMinutes: 90,
      areas: ['DHA Phase 5, Lahore', 'Gulberg III, Lahore', 'Clifton Block 4, Karachi', 'F-7 Markaz, Islamabad'],
      imageUrl: '/frontend/assets/images/service_home_cleaning_1796539244352.jpg',
      highlights: ['University honors tutors', 'Weekly progress report', 'Past paper practice pack'],
    },
  ];

  const services = await Service.insertMany(servicesData);

  // Use optional DEMO_ACCOUNT_PASSWORD if configured, otherwise non-reusable random hash for seeded display records
  const demoSeedSecret =
    process.env.DEMO_ACCOUNT_PASSWORD || crypto.randomBytes(24).toString('hex');
  const seedHash = await bcrypt.hash(demoSeedSecret, 10);

  const customers = await User.insertMany([
    {
      name: 'Ayesha Tariq',
      email: 'ayesha.tariq@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Customer',
      phone: '+92 300 4128901',
      city: 'Lahore',
      area: 'DHA Phase 5, Lahore',
      walletBalance: 18500,
      avatarInitials: 'AT',
    },
    {
      name: 'Bilal Mahmood',
      email: 'bilal.mahmood@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Customer',
      phone: '+92 321 8845120',
      city: 'Karachi',
      area: 'Clifton Block 4, Karachi',
      walletBalance: 12000,
      avatarInitials: 'BM',
    },
    {
      name: 'Sana Farooq',
      email: 'sana.farooq@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Customer',
      phone: '+92 333 9912456',
      city: 'Islamabad',
      area: 'F-7 Markaz, Islamabad',
      walletBalance: 22000,
      avatarInitials: 'SF',
    },
  ]);

  const providerUsers = await User.insertMany([
    {
      name: 'Kamran Siddiqui',
      email: 'kamran.cooltech@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Provider',
      phone: '+92 301 5544332',
      city: 'Lahore',
      area: 'DHA Phase 5, Lahore',
      walletBalance: 0,
      avatarInitials: 'KS',
    },
    {
      name: 'Dr. Hina Qureshi',
      email: 'dr.hina@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Provider',
      phone: '+92 334 7788990',
      city: 'Lahore',
      area: 'Gulberg III, Lahore',
      walletBalance: 0,
      avatarInitials: 'HQ',
    },
    {
      name: 'Tariq Electrical Works',
      email: 'tariq.power@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Provider',
      phone: '+92 302 6611223',
      city: 'Karachi',
      area: 'Clifton Block 4, Karachi',
      walletBalance: 0,
      avatarInitials: 'TE',
    },
    {
      name: 'Zainab Home Care',
      email: 'zainab.clean@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Provider',
      phone: '+92 345 2233441',
      city: 'Islamabad',
      area: 'F-7 Markaz, Islamabad',
      walletBalance: 0,
      avatarInitials: 'ZH',
    },
    {
      name: 'Usman Plumbing Solutions',
      email: 'usman.plumb@sahulat-demo.pk',
      passwordHash: seedHash,
      role: 'Provider',
      phone: '+92 312 9988112',
      city: 'Rawalpindi',
      area: 'Bahria Town Phase 7, Rawalpindi',
      walletBalance: 0,
      avatarInitials: 'UP',
    },
  ]);

  const today = new Date();
  const fmtDate = (offsetDays) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  const providers = await ProviderProfile.insertMany([
    {
      user: providerUsers[0]._id,
      businessName: 'CoolTech HVAC Lahore',
      category: 'Appliance & AC',
      city: 'Lahore',
      area: 'DHA Phase 5, Lahore',
      bio: 'Certified inverter AC & refrigeration specialist serving DHA & Gulberg for 8 years with digital pressure calibration.',
      experienceYears: 8,
      hourlyRate: 2800,
      verificationStatus: 'Verified',
      adminNotes: 'CNIC and TEVTA HVAC diploma verified.',
      documents: [
        {
          filename: 'kamran_cnic_tevta.pdf',
          originalName: 'Kamran_Siddiqui_CNIC_TEVTA.pdf',
          mimeType: 'application/pdf',
          url: '/api/services/sample-doc/Kamran_Siddiqui_CNIC_TEVTA.pdf',
        },
      ],
      availabilitySlots: [
        { date: fmtDate(1), slot: '09:00 - 11:00', isBooked: false },
        { date: fmtDate(1), slot: '12:00 - 14:00', isBooked: false },
        { date: fmtDate(2), slot: '15:00 - 17:00', isBooked: false },
      ],
      ratingAvg: 4.9,
      ratingCount: 2,
      completedJobsCount: 38,
      verifiedAt: new Date(Date.now() - 14 * 86400000),
    },
    {
      user: providerUsers[1]._id,
      businessName: 'Dr. Hina Home Clinic',
      category: 'Health & Nursing',
      city: 'Lahore',
      area: 'Gulberg III, Lahore',
      bio: 'MBBS, FCPS (Family Medicine) offering calm home consultations, geriatric vitals checks, and post-op reviews.',
      experienceYears: 10,
      hourlyRate: 3500,
      verificationStatus: 'Verified',
      adminNotes: 'PMDC registration and CNIC verified.',
      documents: [
        {
          filename: 'dr_hina_pmdc.pdf',
          originalName: 'Dr_Hina_PMDC_License.pdf',
          mimeType: 'application/pdf',
          url: '/api/services/sample-doc/Dr_Hina_PMDC_License.pdf',
        },
      ],
      availabilitySlots: [
        { date: fmtDate(1), slot: '10:00 - 12:00', isBooked: false },
        { date: fmtDate(1), slot: '16:00 - 18:00', isBooked: false },
        { date: fmtDate(2), slot: '10:00 - 12:00', isBooked: false },
      ],
      ratingAvg: 5.0,
      ratingCount: 1,
      completedJobsCount: 24,
      verifiedAt: new Date(Date.now() - 21 * 86400000),
    },
    {
      user: providerUsers[2]._id,
      businessName: 'Tariq Electrical & UPS',
      category: 'Home Maintenance',
      city: 'Karachi',
      area: 'Clifton Block 4, Karachi',
      bio: 'Licensed residential electrician specializing in breaker panels, solar/UPS changeovers, and surge protection.',
      experienceYears: 6,
      hourlyRate: 1800,
      verificationStatus: 'Verified',
      adminNotes: 'Wireman license & CNIC verified.',
      documents: [
        {
          filename: 'tariq_wireman.pdf',
          originalName: 'Tariq_Electrical_License.pdf',
          mimeType: 'application/pdf',
          url: '/api/services/sample-doc/Tariq_Electrical_License.pdf',
        },
      ],
      availabilitySlots: [
        { date: fmtDate(1), slot: '11:00 - 13:00', isBooked: false },
        { date: fmtDate(2), slot: '14:00 - 16:00', isBooked: false },
      ],
      ratingAvg: 4.8,
      ratingCount: 1,
      completedJobsCount: 19,
      verifiedAt: new Date(Date.now() - 9 * 86400000),
    },
    {
      user: providerUsers[3]._id,
      businessName: 'Zainab Clean & Sanitize',
      category: 'Cleaning & Sanitization',
      city: 'Islamabad',
      area: 'F-7 Markaz, Islamabad',
      bio: 'Trained 2-member residential sanitization squad using eco-safe disinfectants and steam extraction.',
      experienceYears: 4,
      hourlyRate: 4500,
      verificationStatus: 'Pending',
      adminNotes: '',
      documents: [
        {
          filename: 'zainab_kyc_pack.pdf',
          originalName: 'Zainab_HomeCare_CNIC_Registration.pdf',
          mimeType: 'application/pdf',
          url: '/api/services/sample-doc/Zainab_HomeCare_CNIC_Registration.pdf',
        },
      ],
      availabilitySlots: [
        { date: fmtDate(1), slot: '09:00 - 11:00', isBooked: false },
        { date: fmtDate(2), slot: '11:00 - 13:00', isBooked: false },
      ],
      ratingAvg: 0,
      ratingCount: 0,
      completedJobsCount: 0,
    },
    {
      user: providerUsers[4]._id,
      businessName: 'Usman Plumbing & Geyser',
      category: 'Home Maintenance',
      city: 'Rawalpindi',
      area: 'Bahria Town Phase 7, Rawalpindi',
      bio: 'Leak detection, PPR piping, and instant gas/electric geyser installation across Rawalpindi.',
      experienceYears: 5,
      hourlyRate: 1600,
      verificationStatus: 'Pending',
      adminNotes: '',
      documents: [
        {
          filename: 'usman_trade_cert.pdf',
          originalName: 'Usman_Plumbing_CNIC_Certificate.pdf',
          mimeType: 'application/pdf',
          url: '/api/services/sample-doc/Usman_Plumbing_CNIC_Certificate.pdf',
        },
      ],
      availabilitySlots: [
        { date: fmtDate(1), slot: '13:00 - 15:00', isBooked: false },
      ],
      ratingAvg: 0,
      ratingCount: 0,
      completedJobsCount: 0,
    },
  ]);

  const bookings = await Booking.insertMany([
    {
      trackingNumber: 'SH-2026-0001',
      customer: customers[0]._id,
      provider: providers[0]._id,
      service: services[0]._id,
      serviceTitle: services[0].title,
      category: services[0].category,
      city: 'Lahore',
      area: 'DHA Phase 5, Lahore',
      address: 'House 42-B, Street 12, Sector K, DHA Phase 5, Lahore',
      scheduledDate: fmtDate(-2),
      scheduledSlot: '09:00 - 11:00',
      notes: '1.5 Ton inverter AC not cooling properly in master bedroom.',
      amount: 2800,
      status: 'Completed',
      paymentStatus: 'Paid',
      ratingSubmitted: true,
      statusHistory: [
        {
          status: 'Requested',
          note: 'Booking created by customer.',
          updatedBy: customers[0]._id,
          updatedByName: customers[0].name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 48 * 3600000),
        },
        {
          status: 'Accepted',
          note: 'Accepted by CoolTech HVAC Lahore.',
          updatedBy: providerUsers[0]._id,
          updatedByName: providerUsers[0].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 46 * 3600000),
        },
        {
          status: 'On the way',
          note: 'Technician dispatched to DHA Phase 5.',
          updatedBy: providerUsers[0]._id,
          updatedByName: providerUsers[0].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 43 * 3600000),
        },
        {
          status: 'In Progress',
          note: 'Coil wash and pressure check underway.',
          updatedBy: providerUsers[0]._id,
          updatedByName: providerUsers[0].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 42 * 3600000),
        },
        {
          status: 'Completed',
          note: 'Cooling restored to 8C vent output.',
          updatedBy: providerUsers[0]._id,
          updatedByName: providerUsers[0].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 40 * 3600000),
        },
      ],
    },
    {
      trackingNumber: 'SH-2026-0002',
      customer: customers[0]._id,
      provider: providers[1]._id,
      service: services[1]._id,
      serviceTitle: services[1].title,
      category: services[1].category,
      city: 'Lahore',
      area: 'Gulberg III, Lahore',
      address: 'Apartment 5, Block C-II, Gulberg III, Lahore',
      scheduledDate: fmtDate(-1),
      scheduledSlot: '16:00 - 18:00',
      notes: 'Routine blood pressure and diabetes review for elderly father.',
      amount: 3500,
      status: 'Completed',
      paymentStatus: 'Paid',
      ratingSubmitted: true,
      statusHistory: [
        {
          status: 'Requested',
          note: 'Booking created by customer.',
          updatedBy: customers[0]._id,
          updatedByName: customers[0].name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 28 * 3600000),
        },
        {
          status: 'Accepted',
          note: 'Dr. Hina confirmed visit slot.',
          updatedBy: providerUsers[1]._id,
          updatedByName: providerUsers[1].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 26 * 3600000),
        },
        {
          status: 'Completed',
          note: 'Vitals checked and digital prescription shared.',
          updatedBy: providerUsers[1]._id,
          updatedByName: providerUsers[1].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 20 * 3600000),
        },
      ],
    },
    {
      trackingNumber: 'SH-2026-0003',
      customer: customers[1]._id,
      provider: providers[2]._id,
      service: services[2]._id,
      serviceTitle: services[2].title,
      category: services[2].category,
      city: 'Karachi',
      area: 'Clifton Block 4, Karachi',
      address: 'Flat 304, Marine View Residency, Clifton Block 4, Karachi',
      scheduledDate: fmtDate(0),
      scheduledSlot: '11:00 - 13:00',
      notes: 'UPS trips whenever kitchen circuit switches on.',
      amount: 1800,
      status: 'In Progress',
      paymentStatus: 'Paid',
      statusHistory: [
        {
          status: 'Requested',
          note: 'Booking created by customer.',
          updatedBy: customers[1]._id,
          updatedByName: customers[1].name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 5 * 3600000),
        },
        {
          status: 'Accepted',
          note: 'Tariq Electrical accepted request.',
          updatedBy: providerUsers[2]._id,
          updatedByName: providerUsers[2].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 4 * 3600000),
        },
        {
          status: 'On the way',
          note: 'En route to Clifton Block 4.',
          updatedBy: providerUsers[2]._id,
          updatedByName: providerUsers[2].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 2 * 3600000),
        },
        {
          status: 'In Progress',
          note: 'Inspecting main distribution board with multimeter.',
          updatedBy: providerUsers[2]._id,
          updatedByName: providerUsers[2].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 1 * 3600000),
        },
      ],
    },
    {
      trackingNumber: 'SH-2026-0004',
      customer: customers[2]._id,
      provider: providers[0]._id,
      service: services[0]._id,
      serviceTitle: services[0].title,
      category: services[0].category,
      city: 'Lahore',
      area: 'DHA Phase 5, Lahore',
      address: 'Plot 19, Street 4, Sector J, DHA Phase 5, Lahore',
      scheduledDate: fmtDate(1),
      scheduledSlot: '12:00 - 14:00',
      notes: 'Two split units need pre-summer service.',
      amount: 2800,
      status: 'On the way',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          note: 'Booking created by customer.',
          updatedBy: customers[2]._id,
          updatedByName: customers[2].name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 3 * 3600000),
        },
        {
          status: 'Accepted',
          note: 'Confirmed by CoolTech HVAC.',
          updatedBy: providerUsers[0]._id,
          updatedByName: providerUsers[0].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 2 * 3600000),
        },
        {
          status: 'On the way',
          note: 'Service van departed with pressure washer.',
          updatedBy: providerUsers[0]._id,
          updatedByName: providerUsers[0].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 30 * 60000),
        },
      ],
    },
    {
      trackingNumber: 'SH-2026-0005',
      customer: customers[1]._id,
      provider: null,
      service: services[3]._id,
      serviceTitle: services[3].title,
      category: services[3].category,
      city: 'Islamabad',
      area: 'F-7 Markaz, Islamabad',
      address: 'House 8, Street 22, F-7/2, Islamabad',
      scheduledDate: fmtDate(1),
      scheduledSlot: '09:00 - 11:00',
      notes: 'Post-renovation kitchen marble & cabinet cleaning.',
      amount: 4500,
      status: 'Requested',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          note: 'Booking created and broadcast to area providers.',
          updatedBy: customers[1]._id,
          updatedByName: customers[1].name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 45 * 60000),
        },
      ],
    },
    {
      trackingNumber: 'SH-2026-0006',
      customer: customers[2]._id,
      provider: providers[2]._id,
      service: services[4]._id,
      serviceTitle: services[4].title,
      category: services[4].category,
      city: 'Karachi',
      area: 'PECHS Block 2, Karachi',
      address: 'Bungalow 114-A, PECHS Block 2, Karachi',
      scheduledDate: fmtDate(2),
      scheduledSlot: '14:00 - 16:00',
      notes: 'Kitchen sink mixer cartridge dripping.',
      amount: 1600,
      status: 'Accepted',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          note: 'Booking created by customer.',
          updatedBy: customers[2]._id,
          updatedByName: customers[2].name,
          updatedByRole: 'Customer',
          timestamp: new Date(Date.now() - 6 * 3600000),
        },
        {
          status: 'Accepted',
          note: 'Provider assigned and scheduled.',
          updatedBy: providerUsers[2]._id,
          updatedByName: providerUsers[2].name,
          updatedByRole: 'Provider',
          timestamp: new Date(Date.now() - 5 * 3600000),
        },
      ],
    },
  ]);

  await Payment.insertMany([
    {
      booking: bookings[0]._id,
      trackingNumber: bookings[0].trackingNumber,
      customer: customers[0]._id,
      amount: 2800,
      method: 'Sahulat Wallet',
      idempotencyKey: 'seed-pay-0001',
      receiptNumber: 'RCP-2026-1001',
      status: 'Completed',
    },
    {
      booking: bookings[1]._id,
      trackingNumber: bookings[1].trackingNumber,
      customer: customers[0]._id,
      amount: 3500,
      method: 'Sahulat Wallet',
      idempotencyKey: 'seed-pay-0002',
      receiptNumber: 'RCP-2026-1002',
      status: 'Completed',
    },
    {
      booking: bookings[2]._id,
      trackingNumber: bookings[2].trackingNumber,
      customer: customers[1]._id,
      amount: 1800,
      method: 'Sahulat Wallet',
      idempotencyKey: 'seed-pay-0003',
      receiptNumber: 'RCP-2026-1003',
      status: 'Completed',
    },
  ]);

  await Review.insertMany([
    {
      booking: bookings[0]._id,
      customer: customers[0]._id,
      provider: providers[0]._id,
      rating: 5,
      comment: 'Arrived on time in DHA Phase 5 and left the room spotless. Cooling is super crisp.',
    },
    {
      booking: bookings[1]._id,
      customer: customers[0]._id,
      provider: providers[1]._id,
      rating: 5,
      comment: 'Dr. Hina was patient and thorough with my father’s checkup.',
    },
  ]);

  await Notification.insertMany([
    {
      recipient: customers[0]._id,
      title: 'Receipt Ready · SH-2026-0001',
      message: 'Your Sahulat Wallet payment of PKR 2,800 was confirmed.',
      type: 'payment_received',
      bookingId: bookings[0]._id,
      trackingNumber: 'SH-2026-0001',
      isRead: false,
    },
    {
      recipient: providerUsers[0]._id,
      title: 'New 5-Star Review Received',
      message: 'Ayesha Tariq rated CoolTech HVAC Lahore 5/5 for SH-2026-0001.',
      type: 'system',
      bookingId: bookings[0]._id,
      trackingNumber: 'SH-2026-0001',
      isRead: false,
    },
  ]);

  console.log('[Sahulat Seed] Sahulat Data Pack seeded successfully.');
}
