import { NextResponse } from 'next/server';
import { readDB, writeDB, encryptData, logAuditAction, Consultation } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { memberId, action, providerId, doctorName, notes, diagnosis, prescription, durationMinutes } = await request.json();
    const db = readDB();

    const member = db.members.find((m) => m.id === memberId);
    if (!member) {
      return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
    }

    // Gate access: must have active SHA or active supplementary cover of type telemedicine
    const hasActiveSHA = member.shaStatus === 'ACTIVE';
    const hasActiveTelemed = member.supplementaryCovers.some(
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
      // Simulate generating Agora or Twilio session details
      const roomId = `room_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
      const token = `token_agora_mock_${Math.random().toString(36).substring(7)}`;
      
      logAuditAction(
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

      const consultationId = `con_${Date.now()}`;
      const user = db.users.find((u) => u.id === memberId);
      const memberName = user ? user.name : 'Unknown Member';

      const newConsultation: Consultation = {
        id: consultationId,
        memberId,
        memberName,
        providerId,
        doctorName: doctorName || 'Dr. Kiprop Bett',
        date: new Date().toISOString(),
        notes: encryptData(notes), // compliance encryption
        diagnosis,
        prescription: prescription || 'None',
        linkedClaimId: null,
        durationMinutes: parseInt(durationMinutes) || 10
      };

      db.consultations.push(newConsultation);
      logAuditAction(
        'TELEMEDICINE_COMPLETED',
        'telemedicine',
        consultationId,
        `Consultation complete. Diagnosis: ${diagnosis}. Linked: ${consultationId}`,
        doctorName || 'Doctor'
      );

      writeDB(db);
      return NextResponse.json({
        success: true,
        consultation: newConsultation
      });
    }

    return NextResponse.json({ error: 'Invalid telemedicine action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
