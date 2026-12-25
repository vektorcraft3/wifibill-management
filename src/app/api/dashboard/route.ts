import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PackageModel } from "@/lib/models/Package";
import { PaymentModel } from "@/lib/models/Payment";
import { getCustomerBalances, refreshBillStatuses } from "@/lib/services/ledger";
import { currentPeriod, periodMonthsBack } from "@/lib/utils/format";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET() {
  try {
    await requireAuth("dashboard.view");
    await connectDB();
    await refreshBillStatuses();

    const now = new Date();
    const period = currentPeriod(now);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const months = periodMonthsBack(6, now);

    const [customerCount, activeCount, newThisMonth, monthSummary, monthPayments, balances, overdueBills, recentPayments, recentCustomers, areas, packages] =
      await Promise.all([
        CustomerModel.countDocuments({ archivedAt: null }),
        CustomerModel.countDocuments({ status: "active", archivedAt: null }),
        CustomerModel.countDocuments({ createdAt: { $gte: monthStart }, archivedAt: null }),
        BillModel.aggregate<{ _id: null; totalAmount: number; count: number; paid: number; partial: number; unpaid: number }>([
          { $match: { period, status: { $ne: "void" } } },
          {
            $group: {
              _id: null,
              totalAmount: { $sum: "$totalAmount" },
              count: { $sum: 1 },
              paid: { $sum: { $cond: [{ $eq: ["$status", "paid"] }, 1, 0] } },
              partial: { $sum: { $cond: [{ $eq: ["$status", "partial"] }, 1, 0] } },
              unpaid: { $sum: { $cond: [{ $in: ["$status", ["unpaid", "overdue"]] }, 1, 0] } },
            },
          },
        ]),
        PaymentModel.aggregate<{ _id: string; total: number; count: number }>([
          { $match: { status: "posted", paidAt: { $gte: monthStart } } },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } },
              total: { $sum: "$amount" },
              count: { $sum: 1 },
            },
          },
        ]),
        getCustomerBalances(),
        BillModel.find({ status: "overdue", balance: { $gt: 0 } })
          .sort({ dueDate: 1 })
          .limit(6)
          .lean(),
        PaymentModel.find({ status: "posted" }).sort({ paidAt: -1 }).limit(6).lean(),
        CustomerModel.find({ archivedAt: null }).sort({ createdAt: -1 }).limit(8).lean(),
        AreaModel.find({ isActive: true }).lean(),
        PackageModel.find({ isActive: true }).lean(),
      ]);

    const trendAgg = await PaymentModel.aggregate<{ _id: string; total: number }>([
      { $match: { status: "posted", paidAt: { $gte: new Date(now.getFullYear(), now.getMonth() - 5, 1) } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } },
          total: { $sum: "$amount" },
        },
      },
    ]);
    const trendMap = new Map(trendAgg.map((r) => [r._id, r.total]));
    const collectionTrend = months.map((m) => ({ period: m, amount: trendMap.get(m) || 0 }));

    const summary = monthSummary[0] || { totalAmount: 0, count: 0, paid: 0, partial: 0, unpaid: 0 };
    const billedThisMonth = summary.totalAmount;
    const collectedThisMonth = monthPayments.reduce((s, p) => s + p.total, 0);
    const balanceList = Array.from(balances.values());
    const totalOutstanding = balanceList.reduce((s, b) => s + b.due, 0);
    const overdueCustomers = balanceList.filter((b) => b.overdue > 0).length;

    const paidCount = summary.paid;
    const partialCount = summary.partial;
    const unpaidCount = summary.unpaid;
    const totalBilledCount = summary.count || 1;

    const areaMap = new Map(areas.map((a) => [String(a._id), a]));
    const packageMap = new Map(packages.map((p) => [String(p._id), p]));

    const customerSummary = (c: (typeof recentCustomers)[number]) => {
      const bal = balances.get(String(c._id));
      return {
        _id: String(c._id),
        name: c.name,
        phone: c.phone,
        phoneIntl: c.phoneIntl,
        wifiId: c.wifiId,
        monthlyCharge: c.monthlyCharge,
        status: c.status,
        address: c.address,
        areaName: areaMap.get(String(c.areaId))?.name || "—",
        areaNameBn: (areaMap.get(String(c.areaId)) as { nameBn?: string } | undefined)?.nameBn || "",
        packageLabel: c.packageId ? packageMap.get(String(c.packageId))?.speedLabel || "—" : "—",
        due: bal?.due || 0,
        overdue: bal?.overdue || 0,
        lastPaymentAt: bal?.lastPaymentAt || null,
      };
    };

    const overdueList = overdueBills.map((b) => {
      const bal = balances.get(String(b.customerId));
      return {
        billId: String(b._id),
        customerId: String(b.customerId),
        name: b.customerNameSnapshot,
        wifiId: b.wifiIdSnapshot,
        due: bal?.due || b.balance,
        dueDate: b.dueDate,
        daysOverdue: Math.max(0, Math.floor((Date.now() - new Date(b.dueDate).getTime()) / 86400000)),
      };
    });

    const overdueCustomerDetails = await CustomerModel.find({
      _id: { $in: overdueList.map((o) => o.customerId) },
    }, { phoneIntl: 1 }).lean();
    const overdueCustomerMap = new Map(overdueCustomerDetails.map((c) => [String(c._id), c]));

    return ok(
      serialize({
        kpis: {
          totalCustomers: customerCount,
          activeCustomers: activeCount,
          newThisMonth,
          billedThisMonth,
          invoicesGenerated: summary.count,
          collectedThisMonth,
          collectionRate: billedThisMonth > 0 ? Math.min(100, Math.round((collectedThisMonth / billedThisMonth) * 1000) / 10) : 0,
          totalOutstanding,
          overdueCustomers,
        },
        collectionTrend,
        paymentStatus: {
          paid: paidCount,
          partial: partialCount,
          unpaid: unpaidCount,
          paidPct: Math.round((paidCount / totalBilledCount) * 1000) / 10,
          partialPct: Math.round((partialCount / totalBilledCount) * 1000) / 10,
          unpaidPct: Math.round((unpaidCount / totalBilledCount) * 1000) / 10,
        },
        recentCustomers: recentCustomers.map(customerSummary),
        overdueFollowUp: overdueList.map((o) => ({
          ...o,
          phoneIntl: overdueCustomerMap.get(o.customerId)?.phoneIntl || "",
        })),
        recentPayments: recentPayments.map((p) => ({
          _id: String(p._id),
          receiptNo: p.receiptNo,
          customerName: p.customerNameSnapshot,
          wifiId: p.wifiIdSnapshot,
          amount: p.amount,
          method: p.method,
          paidAt: p.paidAt,
        })),
      })
    );
  } catch (error) {
    return fail(error);
  }
}
