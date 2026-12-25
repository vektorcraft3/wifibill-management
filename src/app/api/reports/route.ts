import { Types } from "mongoose";
import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PaymentModel } from "@/lib/models/Payment";
import { UserModel } from "@/lib/models/User";
import { fail, ok, serialize } from "@/lib/utils/api";

function dateRange(from?: string, to?: string) {
  const filter: Record<string, unknown> = {};
  if (from) filter.$gte = new Date(from);
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    filter.$lte = end;
  }
  return Object.keys(filter).length ? filter : undefined;
}

export async function GET(request: Request) {
  try {
    await requireAuth("reports.view");
    await connectDB();
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const method = searchParams.get("method") || "";
    const areaId = searchParams.get("areaId") || "";

    const payFilter: Record<string, unknown> = { status: "posted" };
    const paidAt = dateRange(from, to);
    if (paidAt) payFilter.paidAt = paidAt;
    if (method && method !== "all") payFilter.method = method;

    const [payments, billSummary, dueByCustomer, billsForLedger, customers, areas, collectors] = await Promise.all([
      PaymentModel.find(payFilter)
        .select({ customerId: 1, receivedBy: 1, method: 1, amount: 1, paidAt: 1, receiptNo: 1, customerNameSnapshot: 1, wifiIdSnapshot: 1 })
        .sort({ paidAt: -1 })
        .limit(1000)
        .lean(),
      BillModel.aggregate<{
        _id: null; totalBilled: number; totalDue: number; billCount: number;
      }>([
        { $match: { status: { $ne: "void" } } },
        {
          $group: {
            _id: null,
            totalBilled: { $sum: "$totalAmount" },
            totalDue: {
              $sum: {
                $cond: [{ $in: ["$status", ["unpaid", "partial", "overdue"]] }, "$balance", 0],
              },
            },
            billCount: { $sum: 1 },
          },
        },
      ]),
      BillModel.aggregate<{ _id: Types.ObjectId; due: number }>([
        { $match: { status: { $in: ["unpaid", "partial", "overdue"] }, balance: { $gt: 0 } } },
        { $group: { _id: "$customerId", due: { $sum: "$balance" } } },
      ]),
      BillModel.find({ status: { $ne: "void" } }, { issueDate: 1, customerNameSnapshot: 1, wifiIdSnapshot: 1, period: 1, totalAmount: 1 })
        .sort({ issueDate: -1 })
        .limit(60)
        .lean(),
      CustomerModel.find({ archivedAt: null }, { areaId: 1, assignedCollectorId: 1, status: 1 }).lean(),
      AreaModel.find().lean(),
      UserModel.find({}, { name: 1 }).lean(),
    ]);

    const collectorMap = new Map(collectors.map((u) => [String(u._id), u.name]));
    const customerMap = new Map(customers.map((c) => [String(c._id), c]));

    const areaCustomerCounts = new Map<string, number>();
    const areaCustomerIds = new Map<string, Set<string>>();
    const collectorCustomerCounts = new Map<string, number>();
    const collectorCustomerIds = new Map<string, Set<string>>();
    let activeCustomers = 0;
    let suspendedCustomers = 0;

    for (const c of customers) {
      const aid = String(c.areaId || "");
      if (!areaCustomerIds.has(aid)) areaCustomerIds.set(aid, new Set());
      areaCustomerIds.get(aid)!.add(String(c._id));
      areaCustomerCounts.set(aid, (areaCustomerCounts.get(aid) || 0) + 1);

      const cid = String(c.assignedCollectorId || "");
      if (cid) {
        if (!collectorCustomerIds.has(cid)) collectorCustomerIds.set(cid, new Set());
        collectorCustomerIds.get(cid)!.add(String(c._id));
        collectorCustomerCounts.set(cid, (collectorCustomerCounts.get(cid) || 0) + 1);
      }
      if (c.status === "active") activeCustomers++;
      if (c.status === "suspended") suspendedCustomers++;
    }

    const areaCollected = new Map<string, number>();
    const collectorCollected = new Map<string, number>();
    const collectorPaymentCounts = new Map<string, number>();
    const methodTotals = new Map<string, { amount: number; count: number }>();
    let totalCollected = 0;

    const relevantPayments =
      areaId && areaId !== "all"
        ? payments.filter((p) => String(customerMap.get(String(p.customerId))?.areaId || "") === areaId)
        : payments;

    for (const p of relevantPayments) {
      totalCollected += p.amount;
      const m = p.method;
      const mt = methodTotals.get(m) || { amount: 0, count: 0 };
      mt.amount += p.amount;
      mt.count += 1;
      methodTotals.set(m, mt);

      const aid = String(customerMap.get(String(p.customerId))?.areaId || "");
      if (aid) areaCollected.set(aid, (areaCollected.get(aid) || 0) + p.amount);

      const cid = String(p.receivedBy || "");
      if (cid) {
        collectorCollected.set(cid, (collectorCollected.get(cid) || 0) + p.amount);
        collectorPaymentCounts.set(cid, (collectorPaymentCounts.get(cid) || 0) + 1);
      }
    }

    const methodNames = ["cash", "bkash", "nagad", "rocket", "bank", "other"];
    const methodBreakdown = methodNames.map((m) => {
      const v = methodTotals.get(m) || { amount: 0, count: 0 };
      return { method: m, amount: v.amount, count: v.count };
    });

    const areaDue = new Map<string, number>();
    for (const row of dueByCustomer) {
      const aid = String(customerMap.get(String(row._id))?.areaId || "");
      if (aid) areaDue.set(aid, (areaDue.get(aid) || 0) + row.due);
    }

    const areaBreakdown = areas.map((a) => {
      const aid = String(a._id);
      return {
        areaId: aid,
        areaName: a.name,
        areaNameBn: (a as { nameBn?: string }).nameBn || a.name,
        customers: areaCustomerCounts.get(aid) || 0,
        collected: areaCollected.get(aid) || 0,
        due: areaDue.get(aid) || 0,
      };
    });

    const bills = billSummary[0] || { totalBilled: 0, totalDue: 0, billCount: 0 };
    const collectorBreakdown = collectors
      .map((u) => {
        const cid = String(u._id);
        const assignedIds = collectorCustomerIds.get(cid);
        let assignedCollected = 0;
        if (assignedIds) {
          for (const p of relevantPayments) {
            if (assignedIds.has(String(p.customerId))) assignedCollected += p.amount;
          }
        }
        return {
          collectorId: cid,
          name: u.name,
          customers: collectorCustomerCounts.get(cid) || 0,
          collected: (collectorCollected.get(cid) || 0) + assignedCollected,
          payments: collectorPaymentCounts.get(cid) || 0,
        };
      })
      .filter((c) => c.collected > 0 || c.customers > 0)
      .sort((a, b) => b.collected - a.collected);

    const ledger = [
      ...billsForLedger.map((b) => ({
        type: "bill" as const,
        date: b.issueDate,
        customerName: b.customerNameSnapshot,
        wifiId: b.wifiIdSnapshot,
        reference: b.period,
        debit: b.totalAmount,
        credit: 0,
      })),
      ...relevantPayments.slice(0, 60).map((p) => ({
        type: "payment" as const,
        date: p.paidAt,
        customerName: p.customerNameSnapshot,
        wifiId: p.wifiIdSnapshot,
        reference: p.receiptNo,
        debit: 0,
        credit: p.amount,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return ok(
      serialize({
        summary: {
          totalCollected,
          totalBilled: bills.totalBilled,
          totalDue: bills.totalDue,
          paymentCount: relevantPayments.length,
          billCount: bills.billCount,
          activeCustomers,
          suspendedCustomers,
          collectionRate: bills.totalBilled > 0 ? Math.round((totalCollected / bills.totalBilled) * 1000) / 10 : 0,
        },
        methodBreakdown,
        areaBreakdown,
        collectorBreakdown,
        ledger: ledger.slice(0, 60),
        collectorMap: Object.fromEntries(collectorMap),
      })
    );
  } catch (error) {
    return fail(error);
  }
}
