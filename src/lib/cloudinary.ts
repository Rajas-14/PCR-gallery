import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export function buildPhotoUrls(publicId: string) {
  const thumbUrl = cloudinary.url(publicId, {
    secure: true,
    transformation: [{ width: 600, crop: "limit", fetch_format: "auto", quality: "auto" }],
  });

  const webUrl = cloudinary.url(publicId, {
    secure: true,
    transformation: [{ width: 2000, crop: "limit", fetch_format: "auto", quality: "auto:good" }],
  });

  return { thumbUrl, webUrl };
}

export { cloudinary };