const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Encryption helper (Base64 wrapper matching db.ts logic)
function encryptData(text) {
  if (!text) return '';
  return `SECURE_ENC:${Buffer.from(text).toString('base64')}`;
}

async function main() {
  console.log('Clearing existing database tables...');
  await prisma.auditLog.deleteMany({});
  await prisma.consultation.deleteMany({});
  await prisma.claim.deleteMany({});
  await prisma.contribution.deleteMany({});
  await prisma.employer.deleteMany({});
  await prisma.member.deleteMany({});
  await prisma.user.deleteMany({});

  console.log('Seeding Users...');
  const users = [
    {
      id: 'usr_admin1',
      name: 'Adjudicator Jane',
      email: 'jane.admin@afyacover.co.ke',
      phone: '+254711000001',
      role: 'admin',
      passwordHash: 'admin123'
    },
    {
      id: 'usr_doc1',
      name: 'Dr. Kiprop Bett',
      email: 'dr.kiprop@afyacover.co.ke',
      phone: '+254722000002',
      role: 'provider',
      passwordHash: 'doc123'
    },
    {
      id: 'usr_employer1',
      name: 'Maji Safi HR Admin',
      email: 'hr@majisafi.co.ke',
      phone: '+254733000003',
      role: 'employer',
      passwordHash: 'hr123'
    },
    {
      id: 'usr_member1',
      name: 'Karanja Njoroge',
      email: 'karanja@gmail.com',
      phone: '+254712345678',
      role: 'member',
      passwordHash: 'member123'
    },
    {
      id: 'usr_member2',
      name: 'Amina Omondi',
      email: 'amina@gmail.com',
      phone: '+254798765432',
      role: 'member',
      passwordHash: 'member123'
    }
  ];

  for (const u of users) {
    await prisma.user.create({ data: u });
  }

  console.log('Seeding Members...');
  const members = [
    {
      id: 'usr_member1',
      nationalId: encryptData('12345678'),
      kraPin: encryptData('A001234567Z'),
      phone: '+254712345678',
      email: 'karanja@gmail.com',
      employerId: 'usr_employer1',
      shaStatus: 'ACTIVE',
      grossIncome: 60000,
      contributionBand: 1650,
      dependants: [
        { id: 'dep_1', name: 'Mary Njoroge', relationship: 'spouse', dob: '1992-04-12' },
        { id: 'dep_2', name: 'Junior Njoroge', relationship: 'child', dob: '2018-08-20' }
      ],
      supplementaryCovers: [
        {
          planType: 'inpatient',
          planTier: 'silver',
          premium: 1200,
          startDate: '2026-01-10',
          status: 'ACTIVE'
        },
        {
          planType: 'telemedicine',
          planTier: 'bronze',
          premium: 300,
          startDate: '2026-01-10',
          status: 'ACTIVE'
        }
      ]
    },
    {
      id: 'usr_member2',
      nationalId: encryptData('87654321'),
      kraPin: encryptData('A112233445Y'),
      phone: '+254798765432',
      email: 'amina@gmail.com',
      employerId: null,
      shaStatus: 'REGISTERED',
      grossIncome: 10000,
      contributionBand: 300,
      dependants: [],
      supplementaryCovers: []
    }
  ];

  for (const m of members) {
    await prisma.member.create({ data: m });
  }

  console.log('Seeding Employers...');
  const employers = [
    {
      id: 'usr_employer1',
      companyName: 'Maji Safi Kenya Ltd',
      kraPin: 'P051122334X',
      businessRegNo: 'CPR/2015/182049',
      employeesCount: 15
    }
  ];

  for (const emp of employers) {
    await prisma.employer.create({ data: emp });
  }

  console.log('Seeding Contributions...');
  const contributions = [
    {
      id: 'tx_mpesa001',
      policyId: 'SHIF',
      memberId: 'usr_member1',
      employerId: 'usr_employer1',
      amount: 1650,
      period: 'June 2026',
      paymentMethod: 'payroll_remittance',
      transactionCode: 'RFG898JK10',
      status: 'COMPLETED',
      timestamp: new Date('2026-06-08T09:12:00Z')
    },
    {
      id: 'tx_mpesa002',
      policyId: 'inpatient',
      memberId: 'usr_member1',
      employerId: null,
      amount: 1200,
      period: 'July 2026',
      paymentMethod: 'mpesa',
      transactionCode: 'SGK789AA92',
      status: 'COMPLETED',
      timestamp: new Date('2026-07-02T14:45:00Z')
    }
  ];

  for (const c of contributions) {
    await prisma.contribution.create({ data: c });
  }

  console.log('Seeding Claims...');
  const claims = [
    {
      id: 'clm_001',
      memberId: 'usr_member1',
      memberName: 'Karanja Njoroge',
      policyType: 'supplementary',
      planType: 'inpatient',
      amount: 15400,
      dateOfService: '2026-07-10',
      diagnosis: encryptData('Amoebic Dysentery'),
      providerName: 'Nairobi West Hospital',
      documentName: 'invoice_nairobi_west_772.pdf',
      status: 'APPROVED',
      statusHistory: [
        {
          status: 'SUBMITTED',
          timestamp: new Date('2026-07-11T10:00:00Z').toISOString(),
          updatedBy: 'Karanja Njoroge',
          comment: 'Submitted hospital invoice for outpatient treatment.'
        },
        {
          status: 'UNDER_REVIEW',
          timestamp: new Date('2026-07-12T08:30:00Z').toISOString(),
          updatedBy: 'Adjudicator Jane',
          comment: 'Verifying with Nairobi West Hospital claim desk.'
        },
        {
          status: 'APPROVED',
          timestamp: new Date('2026-07-12T14:20:00Z').toISOString(),
          updatedBy: 'Adjudicator Jane',
          comment: 'Invoice matches policy bounds. Approved for payout.'
        }
      ],
      comments: 'Approved for direct payout.'
    }
  ];

  for (const clm of claims) {
    await prisma.claim.create({ data: clm });
  }

  console.log('Seeding Consultations...');
  const consultations = [
    {
      id: 'con_001',
      memberId: 'usr_member1',
      memberName: 'Karanja Njoroge',
      providerId: 'usr_doc1',
      doctorName: 'Dr. Kiprop Bett',
      date: new Date('2026-07-08T15:00:00Z'),
      notes: encryptData('Patient complained of severe abdominal pains and diarrhea.'),
      diagnosis: 'Amoebiasis suspected',
      prescription: 'Metronidazole 400mg tabs for 5 days',
      linkedClaimId: 'clm_001',
      durationMinutes: 12
    }
  ];

  for (const con of consultations) {
    await prisma.consultation.create({ data: con });
  }

  console.log('Seeding AuditLogs...');
  const auditLogs = [
    {
      id: 'aud_001',
      timestamp: new Date('2026-07-12T14:20:00Z'),
      action: 'CLAIM_APPROVE',
      entityType: 'claim',
      entityId: 'clm_001',
      details: 'Approved claim clm_001 of KSh 15,400',
      performedBy: 'Adjudicator Jane'
    }
  ];

  for (const aud of auditLogs) {
    await prisma.auditLog.create({ data: aud });
  }

  console.log('Database Seeding Completed Successfully.');
}

main()
  .catch((e) => {
    console.error('Error during database seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
