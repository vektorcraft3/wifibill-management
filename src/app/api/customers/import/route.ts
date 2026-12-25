import { Types } from "mongoose";
import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { CustomerModel } from "@/lib/models/Customer";
import { PackageModel } from "@/lib/models/Package";
import { UserModel } from "@/lib/models/User";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { fail, ok } from "@/lib/utils/api";
import { parseBangladeshPhoneOrThrow } from "@/lib/validation/schemas";
import { invalidateWifiIdCache } from "@/lib/services/ledger";

function norm(s: unknown) {
  return String(s ?? "").trim();
}

function normLower(s: unknown) {
  return norm(s).toLowerCase();
}

const HEADER_ALIASES: Record<string, string> = {
  name: "name", customername: "name", customer: "name", "customer name": "name",
  phone: "phone", mobile: "phone", mobilenumber: "phone", "mobile number": "phone", number: "phone",
  wifiid: "wifiId", wifi: "wifiId", "wifi id": "wifiId", id: "wifiId",
  area: "area", areaname: "area", "area name": "area", zone: "area",
  package: "package", packagename: "package", "package name": "package", speed: "package", plan: "package",
  monthlycharge: "monthlyCharge", monthly: "monthlyCharge", bill: "monthlyCharge", amount: "monthlyCharge", price: "monthlyCharge",
  address: "address",
  dueday: "dueDay", "due day": "dueDay",
  status: "status",
  connectiondate: "connectionDate", "connection date": "connectionDate", date: "connectionDate",
  notes: "notes", note: "notes",
  collector: "collector", "collector email": "collector", collectoremail: "collector",
  username: "ispUsername", ispusername: "ispUsername", ispuser: "ispUsername",
  pppoeuser: "ispUsername", pppoeusername: "ispUsername",
  password: "ispPassword", isppassword: "ispPassword", pass: "ispPassword",
  pppoepassword: "ispPassword",
};

function canonicalHeader(h: unknown) {
  const key = normLower(h).replace(/[^a-z0-9]+/g, "");
  return HEADER_ALIASES[key] || HEADER_ALIASES[normLower(h)] || "";
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth("customers.create");
    await connectDB();

    const body = await request.json();
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (rows.length === 0) return fail(new Error("No rows found in file"), 400);
    if (rows.length > 500) return fail(new Error("Maximum 500 rows allowed per import"), 400);

    const [areas, packages, users] = await Promise.all([
      AreaModel.find({ isActive: true }).lean(),
      PackageModel.find({ isActive: true }).lean(),
      UserModel.find({ isActive: true }).select("name email").lean(),
    ]);
    const areaBy = new Map<string, string>();
    for (const a of areas) {
      areaBy.set(normLower(a.name), String(a._id));
      areaBy.set(normLower((a as { nameBn?: string }).nameBn || ""), String(a._id));
      areaBy.set(normLower(a.code), String(a._id));
    }
    const pkgBy = new Map<string, { id: string; price: number }>();
    for (const p of packages) {
      const v = { id: String(p._id), price: p.monthlyPrice };
      pkgBy.set(normLower(p.name), v);
      pkgBy.set(normLower(p.speedLabel), v);
      pkgBy.set(normLower(`${p.name} ${p.speedLabel}`), v);
    }
    const userBy = new Map<string, string>();
    for (const u of users) {
      userBy.set(normLower(u.email), String(u._id));
      userBy.set(normLower(u.name), String(u._id));
    }

    const rawHeaders = Object.keys(rows[0] as Record<string, unknown>);
    const headers = rawHeaders.map((h) => canonicalHeader(h) || norm(h));

    const existingWifi = new Set((await CustomerModel.find({}, { wifiId: 1 }).lean()).map((c) => String(c.wifiId).toUpperCase()));
    let nextWifiNumber = 1285;
    for (const id of existingWifi) {
      const n = parseInt(id.replace(/\D/g, ""), 10);
      if (!Number.isNaN(n) && n >= nextWifiNumber) nextWifiNumber = n + 1;
    }
    const seenWifi = new Set<string>();
    const docs: Record<string, unknown>[] = [];
    const errors: { row: number; message: string }[] = [];

    rows.forEach((raw: Record<string, unknown>, idx: number) => {
      const row: Record<string, unknown> = {};
      rawHeaders.forEach((h, i) => { const key = headers[i]; if (key) row[key] = raw[h]; });
      const name = norm(row.name);
      const phone = norm(row.phone);
      const areaRaw = norm(row.area);
      const packageRaw = norm(row.package);
      const monthlyCharge = Number(row.monthlyCharge || 0);
      const address = norm(row.address);
      const dueDay = row.dueDay ? Math.min(28, Math.max(1, Number(row.dueDay))) : 10;
      const statusRaw = normLower(row.status || "active");
      const status = ["active", "suspended", "disconnected", "pending"].includes(statusRaw) ? statusRaw : "active";
      const collectorRaw = normLower(row.collector);

      const rowNum = idx + 2;
      if (!name || !phone) {
        errors.push({ row: rowNum, message: "Missing required field (name, phone)" });
        return;
      }
      let wifiId = norm(row.wifiId).toUpperCase();
      if (wifiId && (existingWifi.has(wifiId) || seenWifi.has(wifiId))) {
        errors.push({ row: rowNum, message: `Duplicate WiFi ID ${wifiId}` });
        return;
      }
      if (!wifiId) {
        do { wifiId = `NB-${nextWifiNumber++}`; } while (existingWifi.has(wifiId) || seenWifi.has(wifiId));
      }
      let phoneIntl = "";
      try { phoneIntl = parseBangladeshPhoneOrThrow(phone); } catch { phoneIntl = ""; }
      const areaId = areaBy.get(normLower(areaRaw));
      if (areaRaw && !areaId) {
        errors.push({ row: rowNum, message: `Unknown area: ${areaRaw}` });
        return;
      }
      const pkg = packageRaw ? pkgBy.get(normLower(packageRaw)) : null;
      if (packageRaw && !pkg) {
        errors.push({ row: rowNum, message: `Unknown package: ${packageRaw}` });
        return;
      }
      const charge = monthlyCharge > 0 ? monthlyCharge : pkg?.price || 0;

      seenWifi.add(wifiId);
      docs.push({
        name,
        phone,
        phoneIntl,
        alternatePhone: "",
        wifiId,
        areaId: areaId ? new Types.ObjectId(areaId) : null,
        packageId: pkg ? new Types.ObjectId(pkg.id) : null,
        monthlyCharge: charge,
        address,
        connectionDate: row.connectionDate ? new Date(String(row.connectionDate)) : new Date(),
        dueDay: Number.isFinite(dueDay) ? dueDay : 10,
        status,
        assignedCollectorId: collectorRaw && userBy.get(collectorRaw) ? new Types.ObjectId(userBy.get(collectorRaw)) : null,
        ispUsername: norm(row.ispUsername),
        ispPassword: norm(row.ispPassword),
        notes: norm(row.notes),
        createdBy: new Types.ObjectId(actor.id),
        updatedBy: new Types.ObjectId(actor.id),
      });
    });

    let created = 0;
    if (docs.length > 0) {
      const inserted = await CustomerModel.insertMany(docs, { ordered: false });
      created = inserted.length;
      invalidateWifiIdCache();
      await AuditLogModel.create({
        actorUserId: new Types.ObjectId(actor.id),
        action: "customers.import",
        entityType: "Customer",
        entityId: "bulk",
        meta: { created, failed: errors.length },
      });
    }

    return ok({ created, failed: errors.length, errors: errors.slice(0, 50) });
  } catch (error) {
    // insertMany with ordered:false can throw bulk write error after partial success
    if (error && typeof error === "object" && "writeErrors" in error) {
      const e = error as { insertedDocs?: unknown[]; writeErrors?: { index: number; errmsg: string }[] };
      return ok({
        created: e.insertedDocs?.length || 0,
        failed: e.writeErrors?.length || 0,
        errors: (e.writeErrors || []).slice(0, 50).map((w) => ({ row: w.index + 2, message: w.errmsg })),
      });
    }
    return fail(error);
  }
}
