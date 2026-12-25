import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { CustomerModel } from "@/lib/models/Customer";
import { PackageModel } from "@/lib/models/Package";
import { UserModel } from "@/lib/models/User";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { customerSchema, parseBangladeshPhoneOrThrow } from "@/lib/validation/schemas";
import { getCustomerBalances, invalidateWifiIdCache } from "@/lib/services/ledger";
import { Types } from "mongoose";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    await requireAuth("customers.view");
    await connectDB();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const areaId = searchParams.get("areaId") || "";
    const status = searchParams.get("status") || "";
    const packageId = searchParams.get("packageId") || "";
    const dueOnly = searchParams.get("dueOnly") === "true";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 12)));

    const filter: Record<string, unknown> = { archivedAt: null };
    if (areaId && Types.ObjectId.isValid(areaId)) filter.areaId = new Types.ObjectId(areaId);
    if (packageId && Types.ObjectId.isValid(packageId)) filter.packageId = new Types.ObjectId(packageId);
    if (status && status !== "all") filter.status = status;
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { wifiId: { $regex: escaped, $options: "i" } },
        { phone: { $regex: escaped, $options: "i" } },
        { phoneIntl: { $regex: escaped, $options: "i" } },
      ];
    }

    if (dueOnly) {
      const allBalances = await getCustomerBalances();
      const dueIds = Array.from(allBalances.entries())
        .filter(([, b]) => b.due > 0)
        .map(([id]) => new Types.ObjectId(id));
      filter._id = { $in: dueIds.length ? dueIds : [new Types.ObjectId()] };
    }

    const customers = await CustomerModel.find(filter)
      .select({ name: 1, phone: 1, phoneIntl: 1, wifiId: 1, address: 1, ispUsername: 1, ispPassword: 1, monthlyCharge: 1, status: 1, dueDay: 1, connectionDate: 1, notes: 1, followUpStatus: 1, nextFollowUpAt: 1, assignedCollectorId: 1, areaId: 1, packageId: 1 })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const [total, balances, areas, packages, collectors] = await Promise.all([
      CustomerModel.countDocuments(filter),
      getCustomerBalances(customers.map((c) => c._id)),
      AreaModel.find().lean(),
      PackageModel.find().lean(),
      UserModel.find({}, { name: 1 }).lean(),
    ]);

    const areaMap = new Map(areas.map((a) => [String(a._id), a]));
    const packageMap = new Map(packages.map((p) => [String(p._id), p]));
    const collectorMap = new Map(collectors.map((u) => [String(u._id), u.name]));

    const items = customers.map((c) => {
      const bal = balances.get(String(c._id));
      const area = areaMap.get(String(c.areaId));
      return {
        _id: String(c._id),
        name: c.name,
        phone: c.phone,
        phoneIntl: c.phoneIntl,
        wifiId: c.wifiId,
        address: c.address,
        ispUsername: c.ispUsername,
        ispPassword: c.ispPassword,
        monthlyCharge: c.monthlyCharge,
        status: c.status,
        dueDay: c.dueDay,
        connectionDate: c.connectionDate,
        notes: c.notes,
        followUpStatus: c.followUpStatus,
        nextFollowUpAt: c.nextFollowUpAt,
        assignedCollectorId: c.assignedCollectorId ? String(c.assignedCollectorId) : null,
        areaId: String(c.areaId),
        areaName: area?.name || "—",
        areaNameBn: (area as { nameBn?: string } | undefined)?.nameBn || "",
        packageId: c.packageId ? String(c.packageId) : null,
        packageLabel: c.packageId ? packageMap.get(String(c.packageId))?.speedLabel || "—" : "—",
        collectorName: c.assignedCollectorId ? collectorMap.get(String(c.assignedCollectorId)) || "—" : "—",
        due: bal?.due || 0,
        overdue: bal?.overdue || 0,
        lastPaymentAt: bal?.lastPaymentAt || null,
      };
    });

    return ok(serialize({ items, total, page, pages: Math.ceil(total / limit), limit }));
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth("customers.create");
    await connectDB();
    const body = customerSchema.parse(await request.json());
    let phoneIntl = "";
    try { phoneIntl = parseBangladeshPhoneOrThrow(body.phone); } catch { phoneIntl = ""; }
    let wifiId = body.wifiId.toUpperCase().trim();
    if (!wifiId) {
      const { getSuggestedWifiId } = await import("@/lib/services/ledger");
      wifiId = await getSuggestedWifiId();
    }

    const duplicate = await CustomerModel.findOne({ wifiId });
    if (duplicate) return fail(new Error(`WiFi ID ${wifiId} already exists`), 409);

    const customer = await CustomerModel.create({
      name: body.name,
      phone: body.phone,
      phoneIntl,
      alternatePhone: body.alternatePhone || "",
      wifiId,
      areaId: body.areaId && Types.ObjectId.isValid(body.areaId) ? new Types.ObjectId(body.areaId) : null,
      packageId: body.packageId && Types.ObjectId.isValid(body.packageId) ? new Types.ObjectId(body.packageId) : null,
      monthlyCharge: body.monthlyCharge,
      address: body.address,
      connectionDate: body.connectionDate ? new Date(body.connectionDate) : new Date(),
      dueDay: body.dueDay,
      status: body.status,
      assignedCollectorId:
        body.assignedCollectorId && Types.ObjectId.isValid(body.assignedCollectorId)
          ? new Types.ObjectId(body.assignedCollectorId)
          : null,
      ispUsername: body.ispUsername || "",
      ispPassword: body.ispPassword || "",
      notes: body.notes || "",
      createdBy: new Types.ObjectId(user.id),
      updatedBy: new Types.ObjectId(user.id),
    });

    invalidateWifiIdCache();

    await AuditLogModel.create({
      actorUserId: new Types.ObjectId(user.id),
      action: "customers.create",
      entityType: "Customer",
      entityId: String(customer._id),
      meta: { wifiId, name: customer.name },
    });

    return ok(serialize(customer), 201);
  } catch (error) {
    return fail(error);
  }
}
