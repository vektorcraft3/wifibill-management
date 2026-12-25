import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const customerSchema = new Schema(
  {
    wifiId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    phoneIntl: { type: String, default: "", index: true },
    alternatePhone: { type: String, default: "" },
    address: { type: String, default: "", trim: true },
    areaId: { type: Schema.Types.ObjectId, ref: "Area", default: null, index: true },
    packageId: { type: Schema.Types.ObjectId, ref: "Package", default: null },
    monthlyCharge: { type: Number, default: 0, min: 0 },
    connectionDate: { type: Date, default: Date.now },
    dueDay: { type: Number, default: 10, min: 1, max: 28 },
    status: {
      type: String,
      enum: ["active", "suspended", "disconnected", "pending"],
      default: "active",
      index: true,
    },
    assignedCollectorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    followUpStatus: {
      type: String,
      enum: ["none", "contacted", "promise", "dispute", "no_response"],
      default: "none",
    },
    nextFollowUpAt: { type: Date, default: null },
    ispUsername: { type: String, default: "", trim: true },
    ispPassword: { type: String, default: "", trim: true },
    notes: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

customerSchema.index({ archivedAt: 1, status: 1, createdAt: -1 });
customerSchema.index({ archivedAt: 1, areaId: 1 });
customerSchema.index({ name: "text", wifiId: "text", phone: "text", phoneIntl: "text" });

export type CustomerDoc = InferSchemaType<typeof customerSchema> & { _id: mongoose.Types.ObjectId };
export const CustomerModel: Model<CustomerDoc> =
  (mongoose.models.Customer as Model<CustomerDoc>) ||
  mongoose.model<CustomerDoc>("Customer", customerSchema);
