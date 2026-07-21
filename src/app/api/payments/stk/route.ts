import { NextResponse } from 'next/server';
import { readDB, writeDB, logAuditAction, Contribution, SupplementaryCover } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { memberId, amount, type, planTier, forceFail } = await request.json();
    const db = readDB();

    // Generate mock transaction code
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let transactionCode = 'MPE';
    for (let i = 0; i < 7; i++) {
      transactionCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const contributionId = `tx_${Date.now()}`;

    // Handle Group Remittance
    if (type === 'SHIF_GROUP') {
      const employer = db.employers.find((e) => e.id === memberId);
      if (!employer) {
        return NextResponse.json({ error: 'Employer not found' }, { status: 404 });
      }

      const newContribution: Contribution = {
        id: contributionId,
        policyId: 'SHIF_GROUP',
        memberId, // employer user id
        employerId: memberId,
        amount,
        period: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
        paymentMethod: 'mpesa',
        transactionCode,
        status: forceFail ? 'FAILED' : 'COMPLETED',
        timestamp: new Date().toISOString()
      };

      db.contributions.push(newContribution);

      if (forceFail) {
        logAuditAction(
          'PAYMENT_FAILED',
          'contribution',
          contributionId,
          `M-Pesa corporate group payment of KSh ${amount} failed`,
          employer.companyName
        );
        writeDB(db);
        return NextResponse.json({
          success: false,
          error: 'M-Pesa transaction cancelled by HR admin or insufficient corporate funds.',
          contribution: newContribution
        });
      }

      // Bulk activate SHIF for all employee members
      let updatedCount = 0;
      db.members.forEach((m, idx) => {
        if (m.employerId === memberId) {
          db.members[idx].shaStatus = 'ACTIVE';
          updatedCount++;
        }
      });

      logAuditAction(
        'SHIF_GROUP_PAYMENT',
        'contribution',
        contributionId,
        `Paid corporate group SHIF contributions of KSh ${amount} via M-Pesa. Activated ${updatedCount} employees.`,
        employer.companyName
      );

      writeDB(db);
      return NextResponse.json({
        success: true,
        transactionCode,
        contribution: newContribution
      });
    }

    // Individual Member Payment
    const memberIndex = db.members.findIndex((m) => m.id === memberId);
    if (memberIndex === -1) {
      return NextResponse.json({ error: 'Member profile not found' }, { status: 404 });
    }

    const member = db.members[memberIndex];
    const user = db.users.find((u) => u.id === memberId);
    const userName = user ? user.name : 'Unknown';

    const newContribution: Contribution = {
      id: contributionId,
      policyId: type === 'SHIF' ? 'SHIF' : type,
      memberId,
      employerId: member.employerId,
      amount,
      period: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      paymentMethod: 'mpesa',
      transactionCode,
      status: forceFail ? 'FAILED' : 'COMPLETED',
      timestamp: new Date().toISOString()
    };

    db.contributions.push(newContribution);

    if (forceFail) {
      logAuditAction(
        'PAYMENT_FAILED',
        'contribution',
        contributionId,
        `M-Pesa STK Push payment of KSh ${amount} failed`,
        userName
      );
      writeDB(db);
      return NextResponse.json({
        success: false,
        error: 'M-Pesa transaction cancelled by user.',
        contribution: newContribution
      });
    }

    if (type === 'SHIF') {
      db.members[memberIndex].shaStatus = 'ACTIVE';
      logAuditAction(
        'SHIF_PAYMENT',
        'contribution',
        contributionId,
        `Paid SHIF Contribution of KSh ${amount} via M-Pesa. Status set to ACTIVE.`,
        userName
      );
    } else {
      const coverType = type as 'inpatient' | 'outpatient' | 'maternity' | 'dental_optical' | 'telemedicine';
      const existingCoverIndex = member.supplementaryCovers.findIndex((c) => c.planType === coverType);
      
      const newCover: SupplementaryCover = {
        planType: coverType,
        planTier: planTier || 'silver',
        premium: amount,
        startDate: new Date().toISOString().split('T')[0],
        status: 'ACTIVE'
      };

      if (existingCoverIndex !== -1) {
        db.members[memberIndex].supplementaryCovers[existingCoverIndex] = newCover;
      } else {
        db.members[memberIndex].supplementaryCovers.push(newCover);
      }

      logAuditAction(
        'SUPPLEMENTARY_PAYMENT',
        'contribution',
        contributionId,
        `Purchased ${coverType} (${planTier}) cover for KSh ${amount} via M-Pesa.`,
        userName
      );
    }

    writeDB(db);
    return NextResponse.json({
      success: true,
      transactionCode,
      contribution: newContribution
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
