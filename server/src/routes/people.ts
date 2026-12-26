import { Router } from 'express';
import { z } from 'zod';
import { normalizeMonthlyPln } from '../config.js';
import { getDb, withTransaction } from '../db/database.js';
import { getClientIp, requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';
import { newId } from '../services/security.js';

export const peopleRouter = Router();
peopleRouter.use(requireAuth);

function decrementSubscriptionSeat(
  subscriptionId: string,
  orgId: string,
  wasActiveSeat: boolean
): void {
  const db = getDb();
  const sub = db
    .prepare(`
      SELECT id, seats_purchased, seats_active, amount_original, currency, billing_cycle
      FROM subscriptions
      WHERE id = ? AND org_id = ?
    `)
    .get(subscriptionId, orgId) as
    | {
        id: string;
        seats_purchased: number;
        seats_active: number;
        amount_original: number;
        currency: string;
        billing_cycle: string;
      }
    | undefined;

  if (!sub) return;

  const nextSeatsPurchased = Math.max(1, sub.seats_purchased - 1);
  const rawNextActive = wasActiveSeat ? sub.seats_active - 1 : sub.seats_active;
  const nextSeatsActive = Math.max(0, Math.min(rawNextActive, nextSeatsPurchased));

  let nextAmountOriginal = sub.amount_original;
  let nextMonthlyPln = normalizeMonthlyPln(sub.amount_original, sub.currency, sub.billing_cycle);

  // Proportionally reduce subscription spend when paid seat count decreases
  if (sub.seats_purchased > 1 && nextSeatsPurchased < sub.seats_purchased) {
    nextAmountOriginal = Math.max(
      0.01,
      Math.round(sub.amount_original * (nextSeatsPurchased / sub.seats_purchased) * 100) / 100
    );
    nextMonthlyPln = normalizeMonthlyPln(nextAmountOriginal, sub.currency, sub.billing_cycle);
  }

  db.prepare(`
    UPDATE subscriptions
    SET seats_purchased = ?,
        seats_active = ?,
        amount_original = ?,
        amount_pln_monthly = ?,
        updated_at = datetime('now')
    WHERE id = ? AND org_id = ?
  `).run(
    nextSeatsPurchased,
    nextSeatsActive,
    nextAmountOriginal,
    nextMonthlyPln,
    sub.id,
    orgId
  );
}

const addEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  department: z.string().trim().min(2).max(60),
  jobTitle: z.string().trim().min(2).max(80),
  status: z.enum(['ACTIVE', 'OFFBOARDING', 'LEFT']).default('ACTIVE'),
});

peopleRouter.get('/', (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;

  const employees = db
    .prepare("SELECT * FROM employees WHERE org_id = ? ORDER BY CASE status WHEN 'LEFT' THEN 0 WHEN 'OFFBOARDING' THEN 1 ELSE 2 END, full_name ASC")
    .all(orgId) as Array<{
      id: string;
      full_name: string;
      email: string;
      department: string;
      job_title: string;
      status: string;
      offboarding_date: string | null;
    }>;

  const licenses = db
    .prepare(`
      SELECT
        l.id, l.employee_id, l.subscription_id, l.seat_cost_pln,
        l.last_active_at, l.status, l.revoked_at,
        s.vendor_name, s.category
      FROM license_assignments l
      JOIN subscriptions s ON s.id = l.subscription_id
      WHERE l.org_id = ?
      ORDER BY l.seat_cost_pln DESC
    `)
    .all(orgId) as Array<{
      id: string;
      employee_id: string;
      subscription_id: string;
      seat_cost_pln: number;
      last_active_at: string | null;
      status: string;
      revoked_at: string | null;
      vendor_name: string;
      category: string;
    }>;

  const byEmployee = new Map<string, typeof licenses>();
  for (const lic of licenses) {
    const arr = byEmployee.get(lic.employee_id) ?? [];
    arr.push(lic);
    byEmployee.set(lic.employee_id, arr);
  }

  let totalZombieMonthlyPln = 0;
  let totalReclaimedMonthlyPln = 0;

  const enriched = employees.map((emp) => {
    const empLicenses = byEmployee.get(emp.id) ?? [];
    const activeOrZombie = empLicenses.filter((l) => l.status !== 'REVOKED');
    const zombieCost = activeOrZombie
      .filter((l) => l.status === 'INACTIVE_ZOMBIE' || emp.status !== 'ACTIVE')
      .reduce((s, l) => s + l.seat_cost_pln, 0);
    const reclaimedCost = empLicenses
      .filter((l) => l.status === 'REVOKED')
      .reduce((s, l) => s + l.seat_cost_pln, 0);

    totalZombieMonthlyPln += zombieCost;
    totalReclaimedMonthlyPln += reclaimedCost;

    return {
      ...emp,
      licenses: empLicenses,
      activeLicenseCount: activeOrZombie.length,
      monthlyCostPln: Math.round(activeOrZombie.reduce((s, l) => s + l.seat_cost_pln, 0)),
      zombieSavingsMonthlyPln: Math.round(zombieCost),
    };
  });

  res.json({
    employees: enriched,
    summary: {
      totalEmployees: employees.length,
      offboardingOrLeftWithAccess: enriched.filter(
        (e) => e.status !== 'ACTIVE' && e.activeLicenseCount > 0
      ).length,
      totalZombieMonthlyPln: Math.round(totalZombieMonthlyPln),
      totalZombieAnnualPln: Math.round(totalZombieMonthlyPln * 12),
      totalReclaimedAnnualPln: Math.round(totalReclaimedMonthlyPln * 12),
    },
  });
});

peopleRouter.post('/', requireRole('ADMIN', 'IT_SECURITY'), (req, res) => {
  const parsed = addEmployeeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Nieprawidłowe dane pracownika.' });
    return;
  }
  const d = parsed.data;
  const db = getDb();
  const orgId = req.authUser!.orgId;

  const duplicate = db
    .prepare('SELECT id FROM employees WHERE org_id = ? AND LOWER(email) = LOWER(?)')
    .get(orgId, d.email);
  if (duplicate) {
    res.status(409).json({ error: 'Pracownik z tym adresem e-mail już istnieje w organizacji.' });
    return;
  }

  const id = newId('emp');

  db.prepare(`
    INSERT INTO employees (id, org_id, full_name, email, department, job_title, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, orgId, d.fullName, d.email, d.department, d.jobTitle, d.status);

  writeAuditLog({
    orgId,
    actorUserId: req.authUser!.id,
    actorEmail: req.authUser!.email,
    action: 'EMPLOYEE_ADDED',
    resourceType: 'employee',
    resourceId: id,
    details: { fullName: d.fullName, email: d.email, department: d.department },
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent') ?? '',
    severity: 'INFO',
  });

  res.status(201).json({ id });
});

peopleRouter.post('/:id/offboard', requireRole('ADMIN', 'IT_SECURITY'), (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;
  const employee = db
    .prepare('SELECT id, full_name, email, status FROM employees WHERE id = ? AND org_id = ?')
    .get(String(req.params.id ?? ''), orgId) as
    | { id: string; full_name: string; email: string; status: string }
    | undefined;

  if (!employee) {
    res.status(404).json({ error: 'Nie znaleziono pracownika.' });
    return;
  }

  const openLicenses = db
    .prepare(`
      SELECT id, subscription_id, seat_cost_pln, status
      FROM license_assignments
      WHERE employee_id = ? AND org_id = ? AND status != 'REVOKED'
    `)
    .all(employee.id, orgId) as Array<{
      id: string;
      subscription_id: string;
      seat_cost_pln: number;
      status: string;
    }>;

  const reclaimedMonthlyPln = openLicenses.reduce((s, l) => s + l.seat_cost_pln, 0);

  withTransaction(() => {
    db.prepare(`
      UPDATE employees
      SET status = 'LEFT', offboarding_date = COALESCE(offboarding_date, date('now'))
      WHERE id = ? AND org_id = ?
    `).run(employee.id, orgId);

    const revokeStmt = db.prepare(`
      UPDATE license_assignments
      SET status = 'REVOKED', revoked_at = datetime('now')
      WHERE id = ? AND org_id = ?
    `);

    for (const lic of openLicenses) {
      revokeStmt.run(lic.id, orgId);
      decrementSubscriptionSeat(lic.subscription_id, orgId, lic.status === 'ACTIVE');
    }

    writeAuditLog({
      orgId,
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'OFFBOARDING_KILL_SWITCH_EXECUTED',
      resourceType: 'employee',
      resourceId: employee.id,
      details: {
        employeeName: employee.full_name,
        employeeEmail: employee.email,
        revokedLicensesCount: openLicenses.length,
        reclaimedMonthlyPln: Math.round(reclaimedMonthlyPln),
        reclaimedAnnualPln: Math.round(reclaimedMonthlyPln * 12),
      },
      ipAddress: getClientIp(req),
      userAgent: req.get('user-agent') ?? '',
      severity: 'SECURITY',
    });
  });

  res.json({
    ok: true,
    revokedCount: openLicenses.length,
    reclaimedMonthlyPln: Math.round(reclaimedMonthlyPln),
    reclaimedAnnualPln: Math.round(reclaimedMonthlyPln * 12),
  });
});

peopleRouter.post('/licenses/:licenseId/revoke', requireRole('ADMIN', 'IT_SECURITY', 'FINANCE'), (req, res) => {
  const db = getDb();
  const orgId = req.authUser!.orgId;

  const lic = db
    .prepare(`
      SELECT l.id, l.subscription_id, l.seat_cost_pln, l.status, e.full_name, s.vendor_name
      FROM license_assignments l
      JOIN employees e ON e.id = l.employee_id
      JOIN subscriptions s ON s.id = l.subscription_id
      WHERE l.id = ? AND l.org_id = ?
    `)
    .get(String(req.params.licenseId ?? ''), orgId) as
    | {
        id: string;
        subscription_id: string;
        seat_cost_pln: number;
        status: string;
        full_name: string;
        vendor_name: string;
      }
    | undefined;

  if (!lic) {
    res.status(404).json({ error: 'Nie znaleziono przypisania licencji.' });
    return;
  }
  if (lic.status === 'REVOKED') {
    res.json({ ok: true, alreadyRevoked: true, savedMonthlyPln: 0, savedAnnualPln: 0 });
    return;
  }

  withTransaction(() => {
    db.prepare(`
      UPDATE license_assignments SET status = 'REVOKED', revoked_at = datetime('now')
      WHERE id = ? AND org_id = ?
    `).run(lic.id, orgId);

    decrementSubscriptionSeat(lic.subscription_id, orgId, lic.status === 'ACTIVE');

    writeAuditLog({
      orgId,
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'ZOMBIE_LICENSE_REVOKED',
      resourceType: 'license_assignment',
      resourceId: lic.id,
      details: {
        employee: lic.full_name,
        vendor: lic.vendor_name,
        savedAnnualPln: Math.round(lic.seat_cost_pln * 12),
      },
      ipAddress: getClientIp(req),
      userAgent: req.get('user-agent') ?? '',
      severity: 'SECURITY',
    });
  });

  res.json({
    ok: true,
    savedMonthlyPln: Math.round(lic.seat_cost_pln),
    savedAnnualPln: Math.round(lic.seat_cost_pln * 12),
  });
});
