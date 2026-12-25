import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const paymentSchema = new Schema(
  {
    receiptNo: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    wifiIdSnapshot: { type: String, required: true },
    customerNameSnapshot: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: {
      type: String,
      enum: ["cash", "bkash", "nagad", "rocket", "bank", "other"],
      default: "cash",
    },
    reference: { type: String, default: "" },
    paidAt: { type: Date, default: Date.now, index: true },
    receivedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    note: { type: String, default: "" },
    status: { type: String, enum: ["posted", "reversed"], default: "posted" },
    reversalReason: { type: String, default: "" },
    reversedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

paymentSchema.index({ status: 1, paidAt: -1 });
paymentSchema.index({ status: 1, customerId: 1, paidAt: -1 });

export type PaymentDoc = InferSchemaType<typeof paymentSchema> & { _id: mongoose.Types.ObjectId };
export const PaymentModel: Model<PaymentDoc> =
  (mongoose.models.Payment as Model<PaymentDoc>) || mongoose.model<PaymentDoc>("Payment", paymentSchema);
