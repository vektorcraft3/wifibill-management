import fs from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { Types } from "mongoose";
import { connectDB } from "../src/lib/db/mongoose";
import { CustomerModel } from "../src/lib/models/Customer";
import { AuditLogModel } from "../src/lib/models/AuditLog";
import { parseBangladeshPhoneOrThrow } from "../src/lib/validation/schemas";

loadEnvConfig(process.cwd());

function parseCsv(content: string): Record<string, string>[] {
  const lines = content.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(field.trim());
        field = "";
      } else {
        field += ch;
      }
    }
    out.push(field.trim());
    return out;
  };
  const headers = parseLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { if (h) row[h] = values[i] ?? ""; });
    return row;
  });
}

async function main() {
  const csvPath = process.argv[2] || path.join(process.cwd(), "customers-info (1).csv");
  const rows = parseCsv(fs.readFileSync(csvPath, "utf-8"));
  await connectDB();

  let created = 0;
  let skipped = 0;
  let failed = 0;
  const failures: { row: number; message: string }[] = [];
  const actorId = new Types.ObjectId();

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const name = (r.name || "").trim();
    const phone = (r.phone || "").trim();
    const wifiId = (r.wifiId || "").trim().toUpperCase();
    try {
      if (!name || !phone) throw new Error("Missing name or phone");
      let phoneIntl = "";
      try { phoneIntl = parseBangladeshPhoneOrThrow(phone); } catch { phoneIntl = ""; }
      if (!wifiId) throw new Error("Missing wifiId");
      const exists = await CustomerModel.findOne({ wifiId });
      if (exists) { skipped++; continue; }
      await CustomerModel.create({
        name,
        phone,
        phoneIntl,
        wifiId,
        address: (r.address || "").trim(),
        ispUsername: (r.username || "").trim(),
        ispPassword: (r.password || "").trim(),
        areaId: null,
        packageId: null,
        monthlyCharge: 0,
        status: "active",
        createdBy: actorId,
        updatedBy: actorId,
      });
      created++;
    } catch (err) {
      failed++;
      failures.push({ row: i + 2, message: err instanceof Error ? err.message : String(err) });
    }
  }

  if (created > 0) {
    await AuditLogModel.create({
      actorUserId: actorId,
      action: "customers.import",
      entityType: "Customer",
      entityId: "bulk",
      meta: { created, skipped, failed, source: path.basename(csvPath) },
    });
  }
  console.log(JSON.stringify({ total: rows.length, created, skipped, failed, failures: failures.slice(0, 20) }, null, 2));
  process.exit(0);
}

void main();
