import { NextResponse } from 'next/server';
import { readDB, writeDB, decryptData, logAuditAction, Dependant } from '@/lib/db';
import { calculateSHIFContribution } from '../sha/check/route';

export async function POST(request: Request) {
  try {
    // In Africa's Talking USSD, parameters are sent as URL-encoded or JSON. We support both.
    let body: any = {};
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await request.formData();
      formData.forEach((value, key) => {
        body[key] = value;
      });
    } else {
      body = await request.json();
    }

    const { text = '', phoneNumber = '', sessionId = '' } = body;
    const steps = text ? text.split('*') : [];
    const db = readDB();

    let responseText = '';

    // Step 0: Main Menu
    if (steps.length === 0) {
      responseText = `CON Afya Cover SHA Service:
1. Check SHIF Status
2. Pay Supplementary Cover
3. Track Latest Claim
4. Register Dependant`;
      return new Response(responseText, { headers: { 'Content-Type': 'text/plain' } });
    }

    const choice = steps[0];

    // Option 1: Check SHIF Status
    if (choice === '1') {
      if (steps.length === 1) {
        responseText = 'CON Enter National ID Number:';
      } else {
        const idInput = steps[1].trim();
        const member = db.members.find((m) => decryptData(m.nationalId) === idInput);
        if (member) {
          const user = db.users.find((u) => u.id === member.id);
          responseText = `END Name: ${user ? user.name : 'Member'}
SHIF Status: ${member.shaStatus}
Gross Declared: KSh ${member.grossIncome}
Monthly Band: KSh ${member.contributionBand}`;
        } else {
          responseText = 'END ID Number not found. Please register at afyacover.co.ke';
        }
      }
    }

    // Option 2: Pay Supplementary Premium
    else if (choice === '2') {
      if (steps.length === 1) {
        responseText = `CON Choose Supplementary Plan:
1. Outpatient Top-up (KSh 800)
2. Inpatient Silver (KSh 1,200)
3. Telemedicine Bundle (KSh 300)`;
      } else if (steps.length === 2) {
        const planChoice = steps[1];
        let planName = '';
        let premium = 0;
        if (planChoice === '1') { planName = 'Outpatient Top-up'; premium = 800; }
        else if (planChoice === '2') { planName = 'Inpatient Silver'; premium = 1200; }
        else if (planChoice === '3') { planName = 'Telemedicine Bundle'; premium = 300; }

        if (!planName) {
          responseText = 'END Invalid choice.';
        } else {
          responseText = `CON Pay KSh ${premium} for ${planName}.
Enter M-Pesa Number (e.g. 0712345678):`;
        }
      } else if (steps.length === 3) {
        const planChoice = steps[1];
        const mpesaPhone = steps[2].trim();
        
        let planKey = '';
        let amount = 0;
        if (planChoice === '1') { planKey = 'outpatient'; amount = 800; }
        else if (planChoice === '2') { planKey = 'inpatient'; amount = 1200; }
        else if (planChoice === '3') { planKey = 'telemedicine'; amount = 300; }

        // Find member by their USSD Dialing phone number
        const callerPhone = '+' + phoneNumber.replace(/^\+/, ''); // standardise format
        // For testing, check if user exists with callerPhone or let them fallback
        const user = db.users.find((u) => u.phone === callerPhone || u.phone.includes(mpesaPhone.slice(-9)));
        const member = user ? db.members.find((m) => m.id === user.id) : db.members[0]; // fallback to karanaj for demo

        if (member) {
          // Trigger a mock M-Pesa STK Push internally
          const transactionCode = 'MPX' + Math.random().toString(36).substring(2, 9).toUpperCase();
          const contributionId = `tx_ussd_${Date.now()}`;
          
          db.contributions.push({
            id: contributionId,
            policyId: planKey,
            memberId: member.id,
            employerId: member.employerId,
            amount,
            period: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
            paymentMethod: 'mpesa',
            transactionCode,
            status: 'COMPLETED',
            timestamp: new Date().toISOString()
          });

          // Activate cover
          const existingCoverIndex = member.supplementaryCovers.findIndex((c) => c.planType === planKey);
          const newCover = {
            planType: planKey as any,
            planTier: 'silver' as any,
            premium: amount,
            startDate: new Date().toISOString().split('T')[0],
            status: 'ACTIVE' as const
          };

          if (existingCoverIndex !== -1) {
            member.supplementaryCovers[existingCoverIndex] = newCover;
          } else {
            member.supplementaryCovers.push(newCover);
          }

          logAuditAction(
            'USSD_PAYMENT',
            'contribution',
            contributionId,
            `Paid KSh ${amount} for ${planKey} cover via USSD.`,
            user ? user.name : 'USSD Caller'
          );

          writeDB(db);
          responseText = `END M-Pesa STK Push sent to ${mpesaPhone}.
Once PIN is entered, ${planKey} cover will activate. Transaction: ${transactionCode}`;
        } else {
          responseText = 'END Phone number not registered. Please sign up on the web portal first.';
        }
      }
    }

    // Option 3: Track Latest Claim
    else if (choice === '3') {
      if (steps.length === 1) {
        responseText = 'CON Enter National ID Number:';
      } else {
        const idInput = steps[1].trim();
        const member = db.members.find((m) => decryptData(m.nationalId) === idInput);
        if (member) {
          const claims = db.claims.filter((c) => c.memberId === member.id);
          if (claims.length > 0) {
            // Sort by service date
            const latest = claims.sort((a, b) => b.id.localeCompare(a.id))[0];
            responseText = `END Latest Claim Tracker:
ID: ${latest.id}
Provider: ${latest.providerName}
Amount: KSh ${latest.amount}
Status: ${latest.status}
Comments: ${latest.comments || 'Pending review'}`;
          } else {
            responseText = 'END No claims found under this ID.';
          }
        } else {
          responseText = 'END National ID not registered.';
        }
      }
    }

    // Option 4: Register Dependant
    else if (choice === '4') {
      if (steps.length === 1) {
        responseText = 'CON Enter Dependant Full Name:';
      } else if (steps.length === 2) {
        responseText = `CON Select Relationship:
1. Spouse
2. Child
3. Parent`;
      } else if (steps.length === 3) {
        const depName = steps[1].trim();
        const relChoice = steps[2];
        
        let relationship: 'spouse' | 'child' | 'parent' = 'child';
        if (relChoice === '1') relationship = 'spouse';
        else if (relChoice === '3') relationship = 'parent';

        // Find member by their USSD caller phone
        const cleanPhone = '+' + phoneNumber.replace(/^\+/, '');
        const user = db.users.find((u) => u.phone === cleanPhone);
        const member = user ? db.members.find((m) => m.id === user.id) : null;

        if (member) {
          const depId = `dep_ussd_${Date.now()}`;
          const newDep: Dependant = {
            id: depId,
            name: depName,
            relationship,
            dob: '2000-01-01' // placeholder
          };
          
          member.dependants.push(newDep);
          logAuditAction(
            'USSD_ADD_DEPENDANT',
            'member',
            member.id,
            `Registered dependant ${depName} (${relationship}) via USSD`,
            user?.name || 'USSD'
          );
          writeDB(db);

          responseText = `END Dependant ${depName} (${relationship}) registered successfully to your profile.`;
        } else {
          // For sandbox simplicity, fallback to Karanja if user dialing is not found, but tell them
          responseText = `END Error: Caller phone (${cleanPhone}) is not registered. Please log in on the web to associate your phone.`;
        }
      }
    }

    else {
      responseText = 'END Invalid option selected.';
    }

    return new Response(responseText, { headers: { 'Content-Type': 'text/plain' } });
  } catch (error: any) {
    return new Response(`END Error: ${error.message}`, { headers: { 'Content-Type': 'text/plain' } });
  }
}
