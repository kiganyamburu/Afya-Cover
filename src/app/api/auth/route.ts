import { NextResponse } from 'next/server';
import { readDB, writeDB, logAuditAction } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { email, password, phone, role, mode } = await request.json();
    const db = readDB();

    if (mode === 'signup') {
      // Handle Onboarding / Signup
      const id = `usr_${Date.now()}`;
      
      // Check if user already exists
      const existingUser = db.users.find(
        (u) => u.email === email || (phone && u.phone === phone)
      );
      if (existingUser) {
        return NextResponse.json(
          { error: 'User with this email or phone already exists.' },
          { status: 400 }
        );
      }

      // Add to users
      const newUser = {
        id,
        name: email.split('@')[0], // placeholder name
        email,
        phone: phone || '',
        role: role || 'member',
        passwordHash: password || 'password123'
      };
      
      db.users.push(newUser);

      // If user is a member, initialize member profile
      if (role === 'member') {
        db.members.push({
          id,
          nationalId: '', // To be filled in SHA wizard
          kraPin: '',
          phone: phone || '',
          email,
          employerId: null,
          shaStatus: 'UNREGISTERED',
          grossIncome: 0,
          contributionBand: 0,
          dependants: [],
          supplementaryCovers: []
        });
        logAuditAction('MEMBER_SIGNUP', 'member', id, 'Signed up new member profile', newUser.name);
      } else if (role === 'employer') {
        db.employers.push({
          id,
          companyName: 'New Company Ltd',
          kraPin: '',
          businessRegNo: '',
          employeesCount: 0
        });
        logAuditAction('EMPLOYER_SIGNUP', 'employer', id, 'Signed up new employer profile', newUser.name);
      }

      writeDB(db);
      return NextResponse.json({ success: true, user: newUser });
    }

    // Default Login
    let user;
    if (phone) {
      // Phone-based OTP Simulation
      user = db.users.find((u) => u.phone === phone && u.role === role);
      if (!user) {
        // Auto-create user for frictionless login in MVP
        const id = `usr_${Date.now()}`;
        const name = `Member ${phone.slice(-4)}`;
        user = {
          id,
          name,
          email: `${name.toLowerCase().replace(' ', '')}@afyacover.co.ke`,
          phone,
          role: role || 'member',
          passwordHash: 'otp_bypass'
        };
        db.users.push(user);
        if (role === 'member') {
          db.members.push({
            id,
            nationalId: '',
            kraPin: '',
            phone,
            email: user.email,
            employerId: null,
            shaStatus: 'UNREGISTERED',
            grossIncome: 0,
            contributionBand: 0,
            dependants: [],
            supplementaryCovers: []
          });
        }
        writeDB(db);
        logAuditAction('AUTO_SIGNUP_OTP', role || 'member', id, `OTP frictionless sign-in auto-created user`, name);
      } else {
        logAuditAction('LOGIN_OTP', role, user.id, `Logged in via phone OTP simulation`, user.name);
      }
      return NextResponse.json({ success: true, user });
    } else {
      // Email / Password Login
      user = db.users.find(
        (u) => u.email === email && u.passwordHash === password && u.role === role
      );
      if (!user) {
        return NextResponse.json(
          { error: 'Invalid credentials or role. Please try again.' },
          { status: 401 }
        );
      }
      logAuditAction('LOGIN_PASSWORD', role, user.id, `Logged in via password`, user.name);
      return NextResponse.json({ success: true, user });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
