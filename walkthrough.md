# Walkthrough — Afya Cover MVP & PostgreSQL Database Integration

We have transitioned **Afya Cover** from a mock, file-based database (`db.json`) to a production-ready relational **PostgreSQL** database service using the **Prisma ORM (v5)**. 

The application has been verified, compiles successfully (`npm run build`), and runs on local port `3000`.

---

## ⚙️ PostgreSQL Database Connection Details

1. **Environment Setup**:
   - The database is configured via the `.env` file at the root:
     `DATABASE_URL="postgresql://postgres:8777@localhost:5432/afya_cover?schema=public"`
   - Uses your local PostgreSQL service (version 18) running on port `5432` with password `8777`.

2. **Schema & Tables (`prisma/schema.prisma`)**:
   - The tables are fully synced on PostgreSQL:
     - `User`: Manages authentication credentials and role flags.
     - `Member`: Patient status, contribution bands, and Json columns for dependants and supplementary covers.
     - `Employer`: Company details and employee count tracking.
     - `Contribution`: Logs payment methods, amounts, and transaction codes.
     - `Claim`: Patient invoices, service details, and status history logs (Json).
     - `Consultation`: Virtual GP doctor diagnosis and notes (encrypted for privacy).
     - `AuditLog`: Secure immutable compliance audits.

3. **Database Seeding (`prisma/seed.js`)**:
   - Initialized database tables with mock testing data (Jane Admin, Dr. Kiprop Bett, Maji Safi HR, Karanja Njoroge, Amina Omondi, and default claims).

---

## 🛠️ Verification & Compile Checks

We ran the Next.js compiler check with our Postgres schema integration. The build succeeded:

```bash
npm run build
```
- **turbopack compilation**: Passed in 13.5 seconds.
- **TypeScript verification**: Finished in 35.4 seconds with 0 warnings.
- **static page routing optimization**: Pre-rendered the static portal pages and resolved dynamic server API parameters.

---

## 3. Phase 2/3 Backlog Architecture Design

The PostgreSQL relational design directly supports all backlog features:
- **Provider Locator**: Map a new `ProviderNetwork` table to PostgreSQL with coordinate fields. The verification endpoint (`/api/sha/check`) joins active member tables.
- **Consent Logs**: A new `ConsentRecord` table `{ id, memberId, providerId, scopes[], timestamp }` maps directly to member IDs in the `Member` table, securing pre-treatment checks.
- **Anomalies / Fraud Checks**: SQL queries on the `Claim` table instantly query duplicates based on `memberId`, `amount`, and `dateOfService` values to flag anomalies before adjudication.
