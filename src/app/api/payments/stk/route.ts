import { NextResponse } from 'next/server';
import { 
  prisma, 
  logAuditAction, 
  createContribution, 
  getMemberById, 
  updateMemberProfile 
} from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { memberId, amount, type, planTier, forceFail } = await request.json();

    // Generate mock transaction code
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let transactionCode = 'MPE';
    for (let i = 0; i < 7; i++) {
      transactionCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const contributionId = `tx_${Date.now()}`;

    // 1. Handle Corporate Group Remittance
    if (type === 'SHIF_GROUP') {
      const employer = await prisma.employer.findUnique({
        where: { id: memberId }
      });
      if (!employer) {
        return NextResponse.json({ error: 'Employer not found' }, { status: 404 });
      }

      // Record contribution in PostgreSQL
      const contribution = await createContribution({
        policyId: 'SHIF_GROUP',
        memberId, // employer user id
        employerId: memberId,
        amount,
        period: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
        paymentMethod: 'mpesa',
        transactionCode,
        status: forceFail ? 'FAILED' : 'COMPLETED'
      });

      if (forceFail) {
        await logAuditAction(
          'PAYMENT_FAILED',
          'contribution',
          contributionId,
          `M-Pesa corporate group payment of KSh ${amount} failed`,
          employer.companyName
        );
        return NextResponse.json({
          success: false,
          error: 'M-Pesa transaction cancelled by HR admin.',
          contribution
        });
      }

      // Bulk activate SHIF in PostgreSQL for all employee members linked to this employer
      const updateRes = await prisma.member.updateMany({
        where: { employerId: memberId },
        data: { shaStatus: 'ACTIVE' }
      });

      await logAuditAction(
        'SHIF_GROUP_PAYMENT',
        'contribution',
        contribution.id,
        `Paid corporate group SHIF contributions of KSh ${amount} via M-Pesa. Activated ${updateRes.count} employees.`,
        employer.companyName
      );

      return NextResponse.json({
        success: true,
        transactionCode,
        contribution
      });
    }

    // 2. Individual Member Payment
    const member = await getMemberById(memberId);
    if (!member) {
      return NextResponse.json({ error: 'Member profile not found' }, { status: 404 });
    }

    const user = await prisma.user.findUnique({ where: { id: memberId } });
    const userName = user ? user.name : 'Unknown';

    // Record contribution in PostgreSQL
    const contribution = await createContribution({
      policyId: type === 'SHIF' ? 'SHIF' : type,
      memberId,
      employerId: member.employerId,
      amount,
      period: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      paymentMethod: 'mpesa',
      transactionCode,
      status: forceFail ? 'FAILED' : 'COMPLETED'
    });

    if (forceFail) {
      await logAuditAction(
        'PAYMENT_FAILED',
        'contribution',
        contributionId,
        `M-Pesa STK Push payment of KSh ${amount} failed`,
        userName
      );
      return NextResponse.json({
        success: false,
        error: 'M-Pesa transaction cancelled by user.',
        contribution
      });
    }

    if (type === 'SHIF') {
      // Set SHIF cover to active
      await updateMemberProfile(memberId, { shaStatus: 'ACTIVE' });
      
      await logAuditAction(
        'SHIF_PAYMENT',
        'contribution',
        contribution.id,
        `Paid SHIF Contribution of KSh ${amount} via M-Pesa. Status set to ACTIVE.`,
        userName
      );
    } else {
      // It is a supplementary cover, update Member JSON Array in Postgres
      const coverType = type as 'inpatient' | 'outpatient' | 'maternity' | 'dental_optical' | 'telemedicine';
      
      const covers = Array.isArray(member.supplementaryCovers) 
        ? (member.supplementaryCovers as any[]) 
        : [];
      
      const existingCoverIndex = covers.findIndex((c) => c.planType === coverType);
      
      const newCover = {
        planType: coverType,
        planTier: planTier || 'silver',
        premium: amount,
        startDate: new Date().toISOString().split('T')[0],
        status: 'ACTIVE'
      };

      if (existingCoverIndex !== -1) {
        covers[existingCoverIndex] = newCover;
      } else {
        covers.push(newCover);
      }

      await updateMemberProfile(memberId, { supplementaryCovers: covers });

      await logAuditAction(
        'SUPPLEMENTARY_PAYMENT',
        'contribution',
        contribution.id,
        `Purchased ${coverType} (${planTier}) cover for KSh ${amount} via M-Pesa.`,
        userName
      );
    }

    return NextResponse.json({
      success: true,
      transactionCode,
      contribution
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
