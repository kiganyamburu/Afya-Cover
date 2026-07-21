import { NextResponse } from 'next/server';
import { readDB, writeDB, encryptData, logAuditAction, Claim, ClaimStatusHistory } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get('memberId');
    const employerId = searchParams.get('employerId');
    const includeAudits = searchParams.get('includeAudits') === 'true';

    const db = readDB();
    let filteredClaims = db.claims;

    if (memberId) {
      filteredClaims = filteredClaims.filter((c) => c.memberId === memberId);
    } else if (employerId) {
      // Find all members belonging to this employer
      const employerMembers = db.members.filter((m) => m.employerId === employerId).map((m) => m.id);
      filteredClaims = filteredClaims.filter((c) => employerMembers.includes(c.memberId));
    }

    if (includeAudits) {
      return NextResponse.json({
        success: true,
        claims: db.claims,
        auditLogs: db.auditLogs.slice().reverse()
      });
    }

    return NextResponse.json({ success: true, claims: filteredClaims });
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

    const db = readDB();
    const user = db.users.find((u) => u.id === memberId);
    const memberName = user ? user.name : 'Unknown Member';

    const claimId = `clm_${Date.now()}`;
    const initialHistory: ClaimStatusHistory = {
      status: 'SUBMITTED',
      timestamp: new Date().toISOString(),
      updatedBy: memberName,
      comment: 'Claim submitted via online portal.'
    };

    const newClaim: Claim = {
      id: claimId,
      memberId,
      memberName,
      policyType,
      planType,
      amount: parseFloat(amount) || 0,
      dateOfService,
      diagnosis: encryptData(diagnosis || 'Routine Checkup'), // compliance encryption
      providerName: providerName || 'Local Medical Center',
      documentName: documentName || 'receipt.pdf',
      status: 'SUBMITTED',
      statusHistory: [initialHistory],
      comments: ''
    };

    db.claims.push(newClaim);
    logAuditAction(
      'CLAIM_SUBMIT',
      'claim',
      claimId,
      `Submitted claim for KSh ${amount} (${policyType} - ${planType}) at ${providerName}`,
      memberName
    );

    writeDB(db);
    return NextResponse.json({ success: true, claim: newClaim });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { claimId, status, comment, updatedBy } = await request.json();
    const db = readDB();

    const claimIndex = db.claims.findIndex((c) => c.id === claimId);
    if (claimIndex === -1) {
      return NextResponse.json({ error: 'Claim not found' }, { status: 404 });
    }

    const claim = db.claims[claimIndex];
    const oldStatus = claim.status;

    // Append to status history
    const newStatusHistory: ClaimStatusHistory = {
      status,
      timestamp: new Date().toISOString(),
      updatedBy: updatedBy || 'System Administrator',
      comment: comment || `Status changed from ${oldStatus} to ${status}.`
    };

    db.claims[claimIndex].status = status;
    db.claims[claimIndex].statusHistory.push(newStatusHistory);
    db.claims[claimIndex].comments = comment || claim.comments;

    logAuditAction(
      'CLAIM_STATUS_CHANGE',
      'claim',
      claimId,
      `Changed status from ${oldStatus} to ${status}. Comment: ${comment}`,
      updatedBy || 'System'
    );

    writeDB(db);
    return NextResponse.json({ success: true, claim: db.claims[claimIndex] });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
