import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const billSchema = new Schema(
  {
    billKey: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    wifiIdSnapshot: { type: String, required: true },
    customerNameSnapshot: { type: String, required: true },
    period: { type: String, required: true, index: true },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },
    baseAmount: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    lateFee: { type: Number, default: 0, min: 0 },
    adjustmentAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balance: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["draft", "unpaid", "partial", "paid", "overdue", "void"],
      default: "unpaid",
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    voidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    voidReason: { type: String, default: "" },
  },
  { timestamps: true }
);

billSchema.index({ status: 1, dueDate: 1 });
billSchema.index({ customerId: 1, status: 1, balance: 1, dueDate: 1 });
billSchema.index({ period: 1, status: 1 });

export type BillDoc = InferSchemaType<typeof billSchema> & { _id: mongoose.Types.ObjectId };
export const BillModel: Model<BillDoc> =
  (mongoose.models.Bill as Model<BillDoc>) || mongoose.model<BillDoc>("Bill", billSchema);
