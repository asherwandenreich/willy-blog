import { Schema, deleteModel, model, models } from "mongoose";

// The follower list from the last Instagram export loaded on /followback, so the next one can
// show who unfollowed. One document per person, replaced on every load.
const FollowSnapshotSchema = new Schema({ owner: String, followers: { type: [String], required: true } }, { timestamps: true });

if (process.env.NODE_ENV !== "production" && models.FollowSnapshot) deleteModel("FollowSnapshot"); // see PostModel.ts
const FollowSnapshot = models.FollowSnapshot || model("FollowSnapshot", FollowSnapshotSchema);

export default FollowSnapshot;
