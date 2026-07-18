import { NextResponse } from 'next/server';
import { 
  prisma, 
  decryptData, 
  encryptData, 
  logAuditAction, 
  getMemberById, 
  findMemberByNationalId, 
  updateMemberProfile,
  createUser,
  createMemberProfile
} from '@/lib/db';

export function calculateSHIFContribution(gross: number): number {
  const percentage = gross * 0.0275;
  const contribution = Math.max(300, percentage);
  return Math.round(contribution);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nationalId, checkOnly, memberId, kraPin, grossIncome, dependants, action } = body;

    // 1. If it's a simple status check
    if (checkOnly) {
      if (!nationalId) {
        return NextResponse.json({ error: 'National ID is required' }, { status: 400 });
      }

      // Search PostgreSQL for matching national ID (using deterministic lookup helper)
      const foundMember = await findMemberByNationalId(nationalId);

      if (foundMember) {
        // Resolve member name from user table
        const user = await prisma.user.findUnique({
          where: { id: foundMember.id }
        });
        return NextResponse.json({
          registered: true,
          name: user ? user.name : 'Unknown Member',
          shaStatus: foundMember.shaStatus,
          contributionBand: foundMember.contributionBand,
          grossIncome: foundMember.grossIncome,
          dependants: foundMember.dependants,
          supplementaryCovers: foundMember.supplementaryCovers,
          memberId: foundMember.id,
          nationalId: decryptData(foundMember.nationalId),
          kraPin: decryptData(foundMember.kraPin)
        });
      } else {
        return NextResponse.json({
          registered: false,
          message: 'National ID not found in SHA registry. Proceed to enrollment assistant.'
        });
      }
    }

    // 2. Complete Enrollment Wizard
    if (action === 'enroll') {
      if (!memberId || !nationalId || !kraPin) {
        return NextResponse.json({ error: 'Missing registration details' }, { status: 400 });
      }

      // Check if national ID already registered by someone else
      const dup = await findMemberByNationalId(nationalId);
      if (dup && dup.id !== memberId) {
        return NextResponse.json({ error: 'This National ID is already registered.' }, { status: 400 });
      }

      const member = await getMemberById(memberId);
      if (!member) {
        return NextResponse.json({ error: 'Member profile not found.' }, { status: 404 });
      }

      const gross = parseFloat(grossIncome) || 0;
      const band = calculateSHIFContribution(gross);

      // Update member details in PostgreSQL
      const updatedMember = await updateMemberProfile(memberId, {
        nationalId: encryptData(nationalId.trim()),
        kraPin: encryptData(kraPin.trim()),
        grossIncome: gross,
        contributionBand: band,
        shaStatus: 'REGISTERED',
        dependants: dependants || []
      });

      // Log audit
      const user = await prisma.user.findUnique({ where: { id: memberId } });
      if (user) {
        await logAuditAction(
          'SHA_ENROLL',
          'member',
          memberId,
          `Completed SHA/SHIF enrollment. Band KSh ${band}/mo. Dependants count: ${dependants?.length || 0}`,
          user.name
        );
      }

      return NextResponse.json({
        success: true,
        member: updatedMember
      });
    }

    // 3. List Employer Roster
    if (action === 'list_roster') {
      const { employerId } = body;
      const employer = await prisma.employer.findUnique({
        where: { id: employerId }
      });
      if (!employer) {
        return NextResponse.json({ error: 'Employer not found.' }, { status: 404 });
      }

      const rosterMembers = await prisma.member.findMany({
        where: { employerId }
      });

      const employees = [];
      for (const m of rosterMembers) {
        const u = await prisma.user.findUnique({ where: { id: m.id } });
        employees.push({
          id: m.id,
          name: u ? u.name : 'Employee',
          phone: m.phone,
          nationalId: decryptData(m.nationalId),
          grossIncome: m.grossIncome,
          contributionBand: m.contributionBand,
          shaStatus: m.shaStatus
        });
      }

      return NextResponse.json({
        success: true,
        employees,
        employer
      });
    }

    // 4. Add Employee Manually
    if (action === 'add_employee_manual') {
      const { employerId, name, phone, nationalId, grossIncome } = body;
      
      const gross = parseFloat(grossIncome) || 0;
      const band = calculateSHIFContribution(gross);
      const newUserId = `usr_${Date.now()}`;

      // Check duplicate national id
      const dup = await findMemberByNationalId(nationalId);
      if (dup) {
        return NextResponse.json({ error: 'National ID is already registered.' }, { status: 400 });
      }

      // Add to users table
      await createUser({
        id: newUserId,
        name,
        email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
        phone: phone || '',
        role: 'member',
        passwordHash: 'employee123'
      });

      // Add to members table
      await createMemberProfile({
        id: newUserId,
        nationalId: encryptData(nationalId.trim()),
        kraPin: encryptData('PENDING'),
        phone: phone || '',
        email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
        employerId,
        shaStatus: 'REGISTERED',
        grossIncome: gross,
        contributionBand: band
      });

      // Increment employer count
      await prisma.employer.update({
        where: { id: employerId },
        data: {
          employeesCount: { increment: 1 }
        }
      });

      await logAuditAction(
        'EMPLOYEE_MANUAL_ADD',
        'member',
        newUserId,
        `Added employee ${name} manually. Band KSh ${band}/mo`,
        'HR Admin'
      );

      return NextResponse.json({ success: true });
    }

    // 5. Bulk Upload CSV Roster Ingestion
    if (action === 'bulk_upload_csv') {
      const { employerId, csvText } = body;
      const lines = csvText.split('\n');
      let addedCount = 0;

      const employer = await prisma.employer.findUnique({ where: { id: employerId } });
      if (!employer) {
        return NextResponse.json({ error: 'Employer not found' }, { status: 404 });
      }

      for (let line of lines) {
        if (!line.trim()) continue;
        const cols = line.split(',');
        if (cols.length < 4) continue;

        const name = cols[0].trim();
        const natId = cols[1].trim();
        const tel = cols[2].trim();
        const sal = parseFloat(cols[3].trim()) || 0;

        // Skip if ID already exists to avoid collisions
        const dup = await findMemberByNationalId(natId);
        if (dup) continue;

        const newUserId = `usr_bulk_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const band = calculateSHIFContribution(sal);

        await createUser({
          id: newUserId,
          name,
          email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
          phone: tel,
          role: 'member',
          passwordHash: 'employee123'
        });

        await createMemberProfile({
          id: newUserId,
          nationalId: encryptData(natId),
          kraPin: encryptData('PENDING'),
          phone: tel,
          email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
          employerId,
          shaStatus: 'REGISTERED',
          grossIncome: sal,
          contributionBand: band
        });

        addedCount++;
      }

      // Update employer count
      await prisma.employer.update({
        where: { id: employerId },
        data: {
          employeesCount: { increment: addedCount }
        }
      });

      await logAuditAction(
        'EMPLOYER_BULK_CSV',
        'employer',
        employerId,
        `Bulk uploaded CSV staff roster. Ingested ${addedCount} employees.`,
        'HR Admin'
      );

      return NextResponse.json({ success: true, count: addedCount });
    }

    return NextResponse.json({ error: 'Invalid request action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
