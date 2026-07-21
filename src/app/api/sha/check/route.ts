import { NextResponse } from 'next/server';
import { readDB, writeDB, decryptData, encryptData, logAuditAction, Member } from '@/lib/db';

// Helper to calculate SHIF band
export function calculateSHIFContribution(gross: number): number {
  const percentage = gross * 0.0275;
  const contribution = Math.max(300, percentage); // minimum 300 KSh
  return Math.round(contribution);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nationalId, checkOnly, memberId, kraPin, grossIncome, dependants, action } = body;
    const db = readDB();

    // 1. If it's a simple status check
    if (checkOnly) {
      if (!nationalId) {
        return NextResponse.json({ error: 'National ID is required' }, { status: 400 });
      }

      // Search database for matching national ID (decrypt first)
      const foundMember = db.members.find(
        (m) => decryptData(m.nationalId) === nationalId.trim()
      );

      if (foundMember) {
        // Resolve member name from user table
        const user = db.users.find((u) => u.id === foundMember.id);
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
      const dup = db.members.find(
        (m) => m.id !== memberId && decryptData(m.nationalId) === nationalId.trim()
      );
      if (dup) {
        return NextResponse.json({ error: 'This National ID is already registered.' }, { status: 400 });
      }

      const memberIndex = db.members.findIndex((m) => m.id === memberId);
      if (memberIndex === -1) {
        return NextResponse.json({ error: 'Member profile not found.' }, { status: 404 });
      }

      const gross = parseFloat(grossIncome) || 0;
      const band = calculateSHIFContribution(gross);

      // Update member details
      db.members[memberIndex].nationalId = encryptData(nationalId.trim());
      db.members[memberIndex].kraPin = encryptData(kraPin.trim());
      db.members[memberIndex].grossIncome = gross;
      db.members[memberIndex].contributionBand = band;
      db.members[memberIndex].shaStatus = 'REGISTERED'; // Registered but unpaid yet
      db.members[memberIndex].dependants = dependants || [];

      // Update user name in users table if needed
      const userIndex = db.users.findIndex((u) => u.id === memberId);
      if (userIndex !== -1) {
        logAuditAction(
          'SHA_ENROLL',
          'member',
          memberId,
          `Completed SHA/SHIF enrollment. Band KSh ${band}/mo. Dependants count: ${dependants?.length || 0}`,
          db.users[userIndex].name
        );
      }

      writeDB(db);
      return NextResponse.json({
        success: true,
        member: db.members[memberIndex]
      });
    }

    // 3. List Employer Roster
    if (action === 'list_roster') {
      const { employerId } = body;
      const employer = db.employers.find((e) => e.id === employerId);
      if (!employer) {
        return NextResponse.json({ error: 'Employer not found.' }, { status: 404 });
      }

      const rosterMembers = db.members.filter((m) => m.employerId === employerId);
      const employees = rosterMembers.map((m) => {
        const u = db.users.find((user) => user.id === m.id);
        return {
          id: m.id,
          name: u ? u.name : 'Employee',
          phone: m.phone,
          nationalId: decryptData(m.nationalId),
          grossIncome: m.grossIncome,
          contributionBand: m.contributionBand,
          shaStatus: m.shaStatus
        };
      });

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
      const dup = db.members.find((m) => decryptData(m.nationalId) === nationalId.trim());
      if (dup) {
        return NextResponse.json({ error: 'National ID is already registered.' }, { status: 400 });
      }

      // Add to users
      db.users.push({
        id: newUserId,
        name,
        email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
        phone: phone || '',
        role: 'member',
        passwordHash: 'employee123'
      });

      // Add to members
      db.members.push({
        id: newUserId,
        nationalId: encryptData(nationalId.trim()),
        kraPin: encryptData('PENDING'),
        phone: phone || '',
        email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
        employerId,
        shaStatus: 'REGISTERED',
        grossIncome: gross,
        contributionBand: band,
        dependants: [],
        supplementaryCovers: []
      });

      // Increment employer count
      const empIndex = db.employers.findIndex((e) => e.id === employerId);
      if (empIndex !== -1) {
        db.employers[empIndex].employeesCount += 1;
      }

      logAuditAction(
        'EMPLOYEE_MANUAL_ADD',
        'member',
        newUserId,
        `Added employee ${name} manually. Band KSh ${band}/mo`,
        'HR Admin'
      );

      writeDB(db);
      return NextResponse.json({ success: true });
    }

    // 5. Bulk Upload CSV Roster Ingestion
    if (action === 'bulk_upload_csv') {
      const { employerId, csvText } = body;
      const lines = csvText.split('\n');
      let addedCount = 0;

      const empIndex = db.employers.findIndex((e) => e.id === employerId);
      if (empIndex === -1) {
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

        // Skip if ID already exists to avoid collisions in demo
        const dup = db.members.find((m) => decryptData(m.nationalId) === natId);
        if (dup) continue;

        const newUserId = `usr_bulk_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const band = calculateSHIFContribution(sal);

        db.users.push({
          id: newUserId,
          name,
          email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
          phone: tel,
          role: 'member',
          passwordHash: 'employee123'
        });

        db.members.push({
          id: newUserId,
          nationalId: encryptData(natId),
          kraPin: encryptData('PENDING'),
          phone: tel,
          email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@company.co.ke`,
          employerId,
          shaStatus: 'REGISTERED',
          grossIncome: sal,
          contributionBand: band,
          dependants: [],
          supplementaryCovers: []
        });

        addedCount++;
      }

      db.employers[empIndex].employeesCount += addedCount;

      logAuditAction(
        'EMPLOYER_BULK_CSV',
        'employer',
        employerId,
        `Bulk uploaded CSV staff roster. Ingested ${addedCount} employees.`,
        'HR Admin'
      );

      writeDB(db);
      return NextResponse.json({ success: true, count: addedCount });
    }

    return NextResponse.json({ error: 'Invalid request action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
