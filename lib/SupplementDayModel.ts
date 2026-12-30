import { Schema, deleteModel, model, models } from "mongoose";

// Which vitamins were taken on one day of the calorie tracker (/calories): one document per person per day
const SupplementDaySchema = new Schema(
    {
        owner: String, // a friend's account id; none = the site's own (lib/admin.ts)
        day: { type: String, required: true, unique: true }, // from supplementDay below
        taken: { type: [String], default: [] }, // SUPPLEMENTS ids from lib/calories.ts
    },
    { timestamps: true },
);

if (process.env.NODE_ENV !== "production" && models.SupplementDay) deleteModel("SupplementDay"); // see PostModel.ts
const SupplementDay = models.SupplementDay || model("SupplementDay", SupplementDaySchema);

export default SupplementDay;

// "YYYY-MM-DD" in California time (lib/calories.ts), with a friend's account id in front since `day` has to be unique
export const supplementDay = (owner: string | null, day: string) => (owner ? `${owner} ${day}` : day);
