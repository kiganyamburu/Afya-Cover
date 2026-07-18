import { NextResponse } from 'next/server';
import { 
  prisma, 
  encryptData, 
  logAuditAction, 
  getMemberById, 
  createConsultation 
} from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { memberId, action, providerId, doctorName, notes, diagnosis, prescription, durationMinutes } = await request.json();

    const member = await getMemberById(memberId);
    if (!member) {
      return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
    }

    // Gate access: must have active SHA or active supplementary cover of type telemedicine
    const hasActiveSHA = member.shaStatus === 'ACTIVE';
    const covers = Array.isArray(member.supplementaryCovers) ? (member.supplementaryCovers as any[]) : [];
    const hasActiveTelemed = covers.some(
      (c) => c.planType === 'telemedicine' && c.status === 'ACTIVE'
    );

    if (!hasActiveSHA && !hasActiveTelemed) {
      return NextResponse.json(
        {
          error: 'Access Denied. You do not have active telemedicine cover. Please purchase a bundle in the marketplace.'
        },
        { status: 403 }
      );
    }

    if (action === 'start_call') {
      const roomId = `room_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
      const token = `token_agora_mock_${Math.random().toString(36).substring(7)}`;
      
      await logAuditAction(
        'TELEMEDICINE_START',
        'telemedicine',
        roomId,
        `Started virtual consultation session. Room: ${roomId}`,
        member.phone
      );

      return NextResponse.json({
        success: true,
        roomId,
        token,
        message: 'Virtual consultation room initialized successfully.'
      });
    }

    if (action === 'save_consultation') {
      if (!providerId || !notes || !diagnosis) {
        return NextResponse.json({ error: 'Missing consultation details' }, { status: 400 });
      }

      const user = await prisma.user.findUnique({ where: { id: memberId } });
      const memberName = user ? user.name : 'Unknown Member';

      // Insert consultation details in PostgreSQL
      const consultation = await createConsultation({
        memberId,
        memberName,
        providerId,
        doctorName: doctorName || 'Dr. Kiprop Bett',
        notes: encryptData(notes),
        diagnosis,
        prescription: prescription || 'None',
        durationMinutes: parseInt(durationMinutes) || 10
      });

      await logAuditAction(
        'TELEMEDICINE_COMPLETED',
        'telemedicine',
        consultation.id,
        `Consultation complete. Diagnosis: ${diagnosis}`,
        doctorName || 'Doctor'
      );

      return NextResponse.json({
        success: true,
        consultation
      });
    }

    return NextResponse.json({ error: 'Invalid telemedicine action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
