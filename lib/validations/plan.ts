import { z } from "zod";
import {
  TITLE_MIN,
  TITLE_MAX,
  DESCRIPTION_MIN,
  DESCRIPTION_MAX,
  MAX_IMAGE_SIZE,
  MAX_VIDEO_SIZE,
  VALID_CATEGORY_IDS_LIST,
  VALID_CAMEROON_CITIES_LIST,
} from "@/lib/constants";

export {
  TITLE_MIN,
  TITLE_MAX,
  DESCRIPTION_MIN,
  DESCRIPTION_MAX,
  MAX_IMAGE_SIZE,
  MAX_VIDEO_SIZE,
  VALID_CATEGORY_IDS_LIST,
  VALID_CAMEROON_CITIES_LIST,
};

export const addPlanSchema = z.object({
  titre: z
    .string()
    .min(1, "validation.titleRequired")
    .min(TITLE_MIN, "validation.titleMin")
    .max(TITLE_MAX, "validation.titleMax"),
  description: z
    .string()
    .min(1, "validation.descriptionRequired"),
  categorie_ids: z
    .array(z.string())
    .min(1, "validation.categoryRequired")
    .max(10),
  ville: z
    .string()
    .trim()
    .min(1, "validation.cityRequired"),
  budget: z
    .string()
    .trim()
    .max(80)
    .optional(),
  whatsapp: z
    .string()
    .trim()
    .max(32)
    .refine((val) => !val || /^[+\d\s()-]{6,32}$/.test(val), "validation.whatsappInvalid")
    .optional(),
  image_file: z
    .instanceof(File)
    .nullable()
    .refine(
      (file) => !file || file.size <= MAX_IMAGE_SIZE,
      "imageTooLarge",
    )
    .refine(
      (file) => !file || file.type.startsWith("image/"),
      "errorPublish",
    ),
  video_file: z
    .instanceof(File)
    .nullable()
    .refine(
      (file) => !file || file.size <= MAX_VIDEO_SIZE,
      "videoTooLarge",
    )
    .refine(
      (file) =>
        !file ||
        file.type.startsWith("video/") ||
        /\.(mp4|mov|webm|m4v|3gp|mkv)$/i.test(file.name),
      "errorPublish",
    ),
  // Location is optional - only if user is at the location
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  accuracy: z.number().nullable().optional(),
});

export type AddPlanFormData = z.infer<typeof addPlanSchema>;