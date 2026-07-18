import { NextResponse } from 'next/server';
import { 
  prisma, 
  encryptData, 
  logAuditAction, 
  createClaim, 
  getClaims, 
  updateClaimStatus 
} from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get('memberId') || undefined;
    const employerId = searchParams.get('employerId') || undefined;
    const includeAudits = searchParams.get('includeAudits') === 'true';

    // Query from PostgreSQL using repository wrapper
    const claims = await getClaims({ memberId, employerId });

    if (includeAudits) {
      // Query recent audit logs from Postgres
      const auditLogs = await prisma.auditLog.findMany({
        orderBy: { timestamp: 'desc' },
        take: 50
      });
      return NextResponse.json({
        success: true,
        claims,
        auditLogs
      });
    }

    return NextResponse.json({ success: true, claims });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const {
      memberId,
      policyType,
      planType,
      amount,
      dateOfService,
      diagnosis,
      providerName,
      documentName
    } = await request.json();

    const user = await prisma.user.findUnique({ where: { id: memberId } });
    const memberName = user ? user.name : 'Unknown Member';

    const claimId = `clm_${Date.now()}`;
    const initialHistory = {
      status: 'SUBMITTED',
      timestamp: new Date().toISOString(),
      updatedBy: memberName,
      comment: 'Claim submitted via provider desk.'
    };

    const newClaim = await createClaim({
      id: claimId,
      memberId,
      memberName,
      policyType,
      planType: planType || 'SHIF',
      amount: parseFloat(amount) || 0,
      dateOfService,
      diagnosis: encryptData(diagnosis || 'Routine Checkup'),
      providerName: providerName || 'Nairobi West Hospital',
      documentName: documentName || 'receipt.pdf',
      status: 'SUBMITTED',
      statusHistory: [initialHistory]
    });

    await logAuditAction(
      'CLAIM_SUBMIT',
      'claim',
      claimId,
      `Submitted claim for KSh ${amount} (${policyType} - ${planType}) at ${providerName}`,
      memberName
    );

    return NextResponse.json({ success: true, claim: newClaim });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { claimId, status, comment, updatedBy } = await request.json();

    // Adjudicate claim status in PostgreSQL
    const updatedClaim = await updateClaimStatus(
      claimId,
      status,
      comment || `Status updated to ${status}.`,
      updatedBy || 'System Administrator'
    );

    await logAuditAction(
      'CLAIM_STATUS_CHANGE',
      'claim',
      claimId,
      `Changed status to ${status}. Comment: ${comment}`,
      updatedBy || 'System'
    );

    return NextResponse.json({ success: true, claim: updatedClaim });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
