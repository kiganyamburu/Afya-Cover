import { PrismaClient } from '@prisma/client';

// Prisma Client Singleton to prevent hot-reloading client exhaustion in dev
const prismaClientSingleton = () => {
  return new PrismaClient();
};

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma;

// Types matching database schemas for compile stability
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
  id: string;
  nationalId: string;
  kraPin: string;
  phone: string;
  email: string;
  employerId: string | null;
  shaStatus: 'UNREGISTERED' | 'REGISTERED' | 'ACTIVE';
  grossIncome: number;
  contributionBand: number;
  dependants: Dependant[];
  supplementaryCovers: SupplementaryCover[];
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
    try {
      return Buffer.from(encoded, 'base64').toString('utf-8');
    } catch (e) {
      return encryptedText;
    }
  }
  return encryptedText;
}

// Repository Actions wrapping Prisma operations

// 1. Audit Logging (Immutable)
export async function logAuditAction(
  action: string,
  entityType: string,
  entityId: string,
  details: string,
  performedBy: string
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        entityType,
        entityId,
        details,
        performedBy
      }
    });
  } catch (error) {
    console.error('Failed to log audit action:', error);
  }
}

// 2. User & Auth operations
export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email }
  });
}

export async function findUserByPhoneAndRole(phone: string, role: string) {
  return prisma.user.findFirst({
    where: { phone, role }
  });
}

export async function createUser(data: {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  passwordHash: string;
}) {
  return prisma.user.create({ data });
}

// 3. Member Profile operations
export async function getMemberById(id: string) {
  return prisma.member.findUnique({
    where: { id }
  });
}

export async function findMemberByNationalId(nationalId: string) {
  // Deterministic encryption lookup
  const encryptedId = encryptData(nationalId.trim());
  return prisma.member.findFirst({
    where: { nationalId: encryptedId }
  });
}

export async function createMemberProfile(data: {
  id: string;
  nationalId: string;
  kraPin: string;
  phone: string;
  email: string;
  employerId: string | null;
  shaStatus: string;
  grossIncome: number;
  contributionBand: number;
}) {
  return prisma.member.create({
    data: {
      ...data,
      dependants: [],
      supplementaryCovers: []
    }
  });
}

export async function updateMemberProfile(id: string, data: any) {
  return prisma.member.update({
    where: { id },
    data
  });
}

// 4. Employer Profile operations
export async function getEmployerById(id: string) {
  return prisma.employer.findUnique({
    where: { id }
  });
}

export async function createEmployerProfile(data: {
  id: string;
  companyName: string;
  kraPin: string;
  businessRegNo: string;
}) {
  return prisma.employer.create({
    data: {
      ...data,
      employeesCount: 0
    }
  });
}

export async function updateEmployerCount(id: string, countIncrement: number) {
  return prisma.employer.update({
    where: { id },
    data: {
      employeesCount: {
        increment: countIncrement
      }
    }
  });
}

// 5. Claims operations
export async function createClaim(data: {
  id: string;
  memberId: string;
  memberName: string;
  policyType: string;
  planType?: string;
  amount: number;
  dateOfService: string;
  diagnosis: string;
  providerName: string;
  documentName: string;
  status: string;
  statusHistory: any;
}) {
  return prisma.claim.create({ data });
}

export async function getClaims(filters?: { memberId?: string; employerId?: string }) {
  if (filters?.memberId) {
    return prisma.claim.findMany({
      where: { memberId: filters.memberId },
      orderBy: { createdAt: 'desc' }
    });
  }

  if (filters?.employerId) {
    // Find all member IDs associated with this employer
    const employees = await prisma.member.findMany({
      where: { employerId: filters.employerId },
      select: { id: true }
    });
    const employeeIds = employees.map((e) => e.id);
    return prisma.claim.findMany({
      where: { memberId: { in: employeeIds } },
      orderBy: { createdAt: 'desc' }
    });
  }

  return prisma.claim.findMany({
    orderBy: { createdAt: 'desc' }
  });
}

export async function updateClaimStatus(claimId: string, status: string, comment: string, updatedBy: string) {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId }
  });
  if (!claim) throw new Error('Claim not found');

  const history = Array.isArray(claim.statusHistory) ? (claim.statusHistory as any[]) : [];
  const newHistoryEntry = {
    status,
    timestamp: new Date().toISOString(),
    updatedBy,
    comment
  };

  return prisma.claim.update({
    where: { id: claimId },
    data: {
      status,
      comments: comment,
      statusHistory: [...history, newHistoryEntry]
    }
  });
}

// 6. Contributions & Payments
export async function createContribution(data: {
  policyId: string;
  memberId: string;
  employerId: string | null;
  amount: number;
  period: string;
  paymentMethod: string;
  transactionCode: string;
  status: string;
}) {
  return prisma.contribution.create({ data });
}

// 7. Telemedicine Consultations
export async function createConsultation(data: {
  memberId: string;
  memberName: string;
  providerId: string;
  doctorName: string;
  notes: string;
  diagnosis: string;
  prescription: string;
  durationMinutes: number;
}) {
  return prisma.consultation.create({ data });
}
