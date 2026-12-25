import { Types } from "mongoose";
import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { CustomerModel } from "@/lib/models/Customer";
import { getCustomerBalances, refreshBillStatuses } from "@/lib/services/ledger";
import { ageOfOverdue } from "@/lib/utils/format";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    await requireAuth("due.view");
    await connectDB();
    await refreshBillStatuses();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const areaId = searchParams.get("areaId") || "";
    const aging = searchParams.get("aging") || "";

    const filter: Record<string, unknown> = { archivedAt: null };
    if (areaId && Types.ObjectId.isValid(areaId)) filter.areaId = new Types.ObjectId(areaId);
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { wifiId: { $regex: escaped, $options: "i" } },
        { phone: { $regex: escaped, $options: "i" } },
        { phoneIntl: { $regex: escaped, $options: "i" } },
      ];
    }

    const [customers, balances, areas] = await Promise.all([
      CustomerModel.find(filter)
        .select({ name: 1, wifiId: 1, phone: 1, phoneIntl: 1, address: 1, areaId: 1, monthlyCharge: 1, followUpStatus: 1, nextFollowUpAt: 1, status: 1 })
        .lean(),
      getCustomerBalances(),
      AreaModel.find().lean(),
    ]);

    const areaMap = new Map(areas.map((a) => [String(a._id), a]));

    const bucketOf = (days: number): string => {
      if (days <= 0) return "notDue";
      if (days <= 7) return "1to7";
      if (days <= 30) return "8to30";
      if (days <= 60) return "31to60";
      return "60plus";
    };

    let items = customers
      .map((c) => {
        const bal = balances.get(String(c._id));
        const due = bal?.due || 0;
        const dueDate = bal?.oldestDueDate ? new Date(bal.oldestDueDate) : null;
        const daysOverdue = dueDate && bal && bal.overdue > 0 ? ageOfOverdue(dueDate) : 0;
        const area = areaMap.get(String(c.areaId));
        return {
          _id: String(c._id),
          name: c.name,
          wifiId: c.wifiId,
          phone: c.phone,
          phoneIntl: c.phoneIntl,
          address: c.address,
          areaName: area?.name || "—",
          areaNameBn: (area as { nameBn?: string } | undefined)?.nameBn || "",
          monthlyCharge: c.monthlyCharge,
          due,
          overdue: bal?.overdue || 0,
          daysOverdue,
          agingBucket: bucketOf(daysOverdue),
          dueDate: dueDate ? dueDate.toISOString() : null,
          lastPaymentAt: bal?.lastPaymentAt || null,
          followUpStatus: c.followUpStatus,
          nextFollowUpAt: c.nextFollowUpAt,
          status: c.status,
        };
      })
      .filter((c) => c.due > 0);

    const buckets = { notDue: 0, "1to7": 0, "8to30": 0, "31to60": 0, "60plus": 0 };
    const bucketAmounts = { notDue: 0, "1to7": 0, "8to30": 0, "31to60": 0, "60plus": 0 };
    for (const c of items) {
      buckets[c.agingBucket as keyof typeof buckets] += 1;
      bucketAmounts[c.agingBucket as keyof typeof bucketAmounts] += c.due;
    }

    if (aging && aging !== "all") items = items.filter((c) => c.agingBucket === aging);

    items.sort((a, b) => b.daysOverdue - a.daysOverdue || b.due - a.due);

    return ok(
      serialize({
        items,
        summary: {
          totalDue: items.reduce((s, c) => s + c.due, 0),
          overdueCount: items.filter((c) => c.daysOverdue > 0).length,
          dueCount: items.length,
          buckets,
          bucketAmounts,
        },
      })
    );
  } catch (error) {
    return fail(error);
  }
}
