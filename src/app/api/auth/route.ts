import { NextResponse } from 'next/server';
import { 
  prisma, 
  findUserByEmail, 
  findUserByPhoneAndRole, 
  createUser, 
  createMemberProfile, 
  createEmployerProfile, 
  logAuditAction 
} from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { email, password, phone, role, mode } = await request.json();

    if (mode === 'signup') {
      const id = `usr_${Date.now()}`;
      
      // Check if user already exists
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            email ? { email } : {},
            phone ? { phone } : {}
          ]
        }
      });

      if (existingUser) {
        return NextResponse.json(
          { error: 'User with this email or phone already exists.' },
          { status: 400 }
        );
      }

      // Create new user in PostgreSQL
      const newUser = await createUser({
        id,
        name: email ? email.split('@')[0] : 'Member',
        email: email || `${id}@afyacover.co.ke`,
        phone: phone || '',
        role: role || 'member',
        passwordHash: password || 'password123'
      });

      // Initialize corresponding profile
      if (role === 'member') {
        await createMemberProfile({
          id,
          nationalId: '',
          kraPin: '',
          phone: phone || '',
          email: email || `${id}@afyacover.co.ke`,
          employerId: null,
          shaStatus: 'UNREGISTERED',
          grossIncome: 0,
          contributionBand: 0
        });
        await logAuditAction('MEMBER_SIGNUP', 'member', id, 'Signed up new member profile', newUser.name);
      } else if (role === 'employer') {
        await createEmployerProfile({
          id,
          companyName: 'New Company Ltd',
          kraPin: '',
          businessRegNo: ''
        });
        await logAuditAction('EMPLOYER_SIGNUP', 'employer', id, 'Signed up new employer profile', newUser.name);
      }

      return NextResponse.json({ success: true, user: newUser });
    }

    // Default Login Flow
    let user;
    if (phone) {
      // Phone-based OTP Simulation
      user = await findUserByPhoneAndRole(phone, role || 'member');
      if (!user) {
        // Frictionless auto-signup in MVP
        const id = `usr_${Date.now()}`;
        const name = `Member ${phone.slice(-4)}`;
        const userEmail = `${name.toLowerCase().replace(/\s/g, '')}@afyacover.co.ke`;
        
        user = await createUser({
          id,
          name,
          email: userEmail,
          phone,
          role: role || 'member',
          passwordHash: 'otp_bypass'
        });

        if (role === 'member') {
          await createMemberProfile({
            id,
            nationalId: '',
            kraPin: '',
            phone,
            email: userEmail,
            employerId: null,
            shaStatus: 'UNREGISTERED',
            grossIncome: 0,
            contributionBand: 0
          });
        }
        await logAuditAction('AUTO_SIGNUP_OTP', role || 'member', id, `OTP frictionless sign-in auto-created user`, name);
      } else {
        await logAuditAction('LOGIN_OTP', role || 'member', user.id, `Logged in via phone OTP simulation`, user.name);
      }
      return NextResponse.json({ success: true, user });
    } else {
      // Email / Password Login
      user = await prisma.user.findFirst({
        where: {
          email,
          passwordHash: password,
          role
        }
      });

      if (!user) {
        return NextResponse.json(
          { error: 'Invalid credentials or role. Please try again.' },
          { status: 401 }
        );
      }

      await logAuditAction('LOGIN_PASSWORD', role, user.id, `Logged in via password`, user.name);
      return NextResponse.json({ success: true, user });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
