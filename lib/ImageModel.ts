import { Schema, deleteModel, model, models } from "mongoose";
import Post from "./PostModel";
import Project from "./ProjectModel";
import WardrobeItem from "./WardrobeModel";

// Cover images for blogs and projects, and wardrobe photos, uploaded by admins. Kept in MongoDB (the site has no other file
// storage); each is shrunk in the browser first, so they stay small. Served by app/images/[id]/route.ts,
// to anyone unless it's `private` (wardrobe photos: admins only, like the wardrobe itself).
const ImageSchema = new Schema({ data: { type: Buffer, required: true }, type: { type: String, required: true }, private: Boolean }, { timestamps: true });

if (process.env.NODE_ENV !== "production" && models.Image) deleteModel("Image"); // see PostModel.ts
const Image = models.Image || model("Image", ImageSchema);

export default Image;

export const isImageId = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);

// Delete an image once no post, project or wardrobe item uses it, so replaced or abandoned uploads don't pile up in the database
export async function deleteUnusedImage(id: unknown) {
    if (!isImageId(id)) return;
    const uses = await Promise.all([Post.exists({ image: id }), Project.exists({ image: id }), WardrobeItem.exists({ $or: [{ image: id }, { back: id }] })]);
    if (!uses.some(Boolean)) await Image.deleteOne({ _id: id });
}
