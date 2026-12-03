import { Schema, deleteModel, model, models } from "mongoose";

// Willy's 5-year plan (/plan, admins only): one document holding the text as he writes it.
const PlanSchema = new Schema({ body: { type: String, default: "" } }, { timestamps: true });

if (process.env.NODE_ENV !== "production" && models.Plan) deleteModel("Plan"); // see PostModel.ts
const Plan = models.Plan || model("Plan", PlanSchema);

export default Plan;
