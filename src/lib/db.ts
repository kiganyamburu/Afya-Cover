import fs from 'fs';
import path from 'path';

// Define DB Path
const DB_FILE = path.join(process.cwd(), 'db.json');

// Interfaces matching data model
export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'member' | 'employer' | 'admin' | 'provider';
  passwordHash: string; // Simplified for MVP
}

export interface Dependant {
  id: string;
  name: string;
  relationship: 'spouse' | 'child' | 'parent';
  dob: string;
  nationalId?: string;
}

export interface SupplementaryCover {
  planType: 'inpatient' | 'outpatient' | 'maternity' | 'dental_optical' | 'telemedicine';
  planTier: 'bronze' | 'silver' | 'gold';
  premium: number;
  startDate: string;
  status: 'ACTIVE' | 'PENDING' | 'EXPIRED';
}

export interface Member {
  id: string; // matches user.id
  nationalId: string; // Encrypted in storage
  kraPin: string; // Encrypted in storage
  phone: string;
  email: string;
  employerId: string | null;
  shaStatus: 'UNREGISTERED' | 'REGISTERED' | 'ACTIVE'; // ACTIVE means SHIF contributions are up-to-date
  contributionBand: number; // monthly contribution in KSh (min 300, 2.75% of gross)
  grossIncome: number;
  dependants: Dependant[];
  supplementaryCovers: SupplementaryCover[];
}

export interface Employer {
  id: string; // matches user.id
  companyName: string;
  kraPin: string;
  businessRegNo: string;
  employeesCount: number;
}

export interface Contribution {
  id: string;
  policyId: string; // memberId (SHIF) or supplementary cover type
  memberId: string;
  employerId: string | null;
  amount: number;
  period: string; // e.g. "July 2026"
  paymentMethod: 'mpesa' | 'bank_transfer' | 'payroll_remittance';
  transactionCode: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  timestamp: string;
}

export interface ClaimStatusHistory {
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'PAID';
  timestamp: string;
  updatedBy: string;
  comment: string;
}

export interface Claim {
  id: string;
  memberId: string;
  memberName: string;
  policyType: 'SHIF' | 'supplementary';
  planType?: string; // e.g. inpatient, outpatient
  amount: number;
  dateOfService: string;
  diagnosis: string; // Encrypted in storage
  providerName: string;
  documentName: string; // receipt file mock
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'PAID';
  statusHistory: ClaimStatusHistory[];
  comments: string;
}

export interface Consultation {
  id: string;
  memberId: string;
  memberName: string;
  providerId: string; // doctor user id
  doctorName: string;
  date: string;
  notes: string; // Encrypted in storage
  diagnosis: string;
  prescription: string;
  linkedClaimId: string | null;
  durationMinutes: number;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  entityType: 'claim' | 'contribution' | 'member' | 'employer' | 'telemedicine';
  entityId: string;
  details: string;
  performedBy: string;
}

export interface DatabaseSchema {
  users: User[];
  members: Member[];
  employers: Employer[];
  contributions: Contribution[];
  claims: Claim[];
  consultations: Consultation[];
  auditLogs: AuditLog[];
}

// Basic Mock Encryption to comply with Kenya Data Protection Act 2019
export function encryptData(text: string): string {
  if (!text) return '';
  return `SECURE_ENC:${Buffer.from(text).toString('base64')}`;
}

export function decryptData(encryptedText: string): string {
  if (!encryptedText) return '';
  if (encryptedText.startsWith('SECURE_ENC:')) {
    const encoded = encryptedText.replace('SECURE_ENC:', '');
    return Buffer.from(encoded, 'base64').toString('utf-8');
  }
  return encryptedText;
}

// Initial Database Seeding
const SEED_DATA: DatabaseSchema = {
  users: [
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
  ],
  members: [
    {
      id: 'usr_member1',
      nationalId: encryptData('12345678'),
      kraPin: encryptData('A001234567Z'),
      phone: '+254712345678',
      email: 'karanja@gmail.com',
      employerId: 'usr_employer1',
      shaStatus: 'ACTIVE',
      grossIncome: 60000,
      contributionBand: 1650, // 2.75% of 60k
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
      employerId: null, // Self-employed / Informal
      shaStatus: 'REGISTERED',
      grossIncome: 10000,
      contributionBand: 300, // minimum KSh 300/mo
      dependants: [],
      supplementaryCovers: []
    }
  ],
  employers: [
    {
      id: 'usr_employer1',
      companyName: 'Maji Safi Kenya Ltd',
      kraPin: 'P051122334X',
      businessRegNo: 'CPR/2015/182049',
      employeesCount: 15
    }
  ],
  contributions: [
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
      timestamp: '2026-06-08T09:12:00Z'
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
      timestamp: '2026-07-02T14:45:00Z'
    }
  ],
  claims: [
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
          timestamp: '2026-07-11T10:00:00Z',
          updatedBy: 'Karanja Njoroge',
          comment: 'Submitted hospital invoice for outpatient treatment.'
        },
        {
          status: 'UNDER_REVIEW',
          timestamp: '2026-07-12T08:30:00Z',
          updatedBy: 'Adjudicator Jane',
          comment: 'Verifying with Nairobi West Hospital claim desk.'
        },
        {
          status: 'APPROVED',
          timestamp: '2026-07-12T14:20:00Z',
          updatedBy: 'Adjudicator Jane',
          comment: 'Invoice matches policy bounds. Approved for payout.'
        }
      ],
      comments: 'Approved for direct payout.'
    }
  ],
  consultations: [
    {
      id: 'con_001',
      memberId: 'usr_member1',
      memberName: 'Karanja Njoroge',
      providerId: 'usr_doc1',
      doctorName: 'Dr. Kiprop Bett',
      date: '2026-07-08T15:00:00Z',
      notes: encryptData('Patient complained of severe abdominal pains and diarrhea.'),
      diagnosis: 'Amoebiasis suspected',
      prescription: 'Metronidazole 400mg tabs for 5 days',
      linkedClaimId: 'clm_001',
      durationMinutes: 12
    }
  ],
  auditLogs: [
    {
      id: 'aud_001',
      timestamp: '2026-07-12T14:20:00Z',
      action: 'CLAIM_APPROVE',
      entityType: 'claim',
      entityId: 'clm_001',
      details: 'Approved claim clm_001 of KSh 15,400',
      performedBy: 'Adjudicator Jane'
    }
  ]
};

// Database Access Functions
export function readDB(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      writeDB(SEED_DATA);
      return SEED_DATA;
    }
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(data) as DatabaseSchema;
  } catch (error) {
    console.error('Error reading JSON database, falling back to seed:', error);
    return SEED_DATA;
  }
}

export function writeDB(data: DatabaseSchema): void {
  try {
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing JSON database:', error);
  }
}

// Append-only Immutable Audit Log Helper
export function logAuditAction(
  action: string,
  entityType: 'claim' | 'contribution' | 'member' | 'employer' | 'telemedicine',
  entityId: string,
  details: string,
  performedBy: string
): void {
  const db = readDB();
  const newLog: AuditLog = {
    id: `aud_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
    timestamp: new Date().toISOString(),
    action,
    entityType,
    entityId,
    details,
    performedBy
  };
  db.auditLogs.push(newLog);
  writeDB(db);
}
