# Afya Cover: A digital Health Insurance & Claims Platform

Afya Cover is a digital health insurance enrollment and claims platform built for the Kenyan market. It complies with Kenya's Social Health Authority (SHA) and its Social Health Insurance Fund (SHIF) (replacing NHIF as of October 2024), layers on optional private supplementary coverages, and manages end-to-end medical claims.

![Afya Cover Dashboard UI Mockup](./public/afya_cover_frontend_mockup.png)

Designed as a mobile-first, low-bandwidth tolerant MVP, the platform includes a local sandbox phone simulation directly on the interface, letting you dial USSD codes, receive SMS notifications, and approve M-Pesa STK pushes in real time.

---

## 🚀 Getting Started

To launch and run the project locally, follow these steps:

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Development Server
```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser to view the application.

---

## 🎭 Sandbox Portal Guide & Demo Logins

Afya Cover features four distinct portal scopes operating on a shared, persistent JSON database (`db.json`). Changes made in one portal update the database instantly and trigger SMS alerts on the simulated phone:

### 1. Individual Member Portal (`/member`)
*Verify SHIF registration, calculate contribution band, top up with private cover, file claims, and consult doctors via telemedicine.*
- **OTP Phone Login**: `+254712345678` (Karanja Njoroge - registered member) or `+254798765432` (Amina Omondi - self-employed unregistered member). Any other phone number will automatically create a frictionless new member profile.

### 2. Employer Group Portal (`/employer`)
*Manage group rosters, upload employees in bulk (CSV), reconcile monthly statutory billing invoices, and remit payments.*
- **HR Admin Credentials**: `hr@majisafi.co.ke` / `hr123` (associated with *Maji Safi Kenya Ltd*).

### 3. Healthcare Provider Portal (`/provider`)
*Check patient status by National ID to verify active SHIF + private cover pre-treatment, and dispatch direct hospital invoices.*
- **Doctor Credentials**: `dr.kiprop@afyacover.co.ke` / `doc123` (representing *Nairobi West Hospital*).

### 4. Insurer Adjudication Dashboard (`/admin`)
*Assess, verify, and approve/reject claims using decrypted diagnostics and receipts, and check the immutable audit trail.*
- **Adjudicator Credentials**: `jane.admin@afyacover.co.ke` / `admin123`.

---

## 📱 Interactive USSD & SMS Simulator

Renders as a smartphone widget in the bottom-right corner of every screen. 

1. **USSD Menu Dialer**: Click **Dial** to initialize code `*384*12#`. Use numerical prompts to:
   - **Option 1**: Check SHIF status by National ID (looks up the decrypted database).
   - **Option 2**: Pay supplementary premiums via M-Pesa.
   - **Option 3**: Track latest claim status in real time.
   - **Option 4**: Register dependants to the active caller profile.
2. **SMS Inbox**: Captures all incoming transaction receipts, contribution deadline warnings, OTP verification codes, and claim approvals.
3. **M-Pesa STK Prompt**: Authorize premium payouts by entering your simulated 4-digit PIN.

---

## 🔒 Trust, Security & Compliance

- **Kenya Data Protection Act 2019**: All PII (National ID, KRA PIN, patient consultation notes, and medical diagnoses) are encrypted in the local database file using mock secure buffers. Diagnoses are decrypted only within authorized Adjudicator and Provider desks.
- **Auditability**: Operational state changes (SHA enrollments, remittances, status updates) write an immutable append-only record to `db.auditLogs`, visible inside the Adjudication dashboard log reader.
