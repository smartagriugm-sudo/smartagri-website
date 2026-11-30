import { Award, GraduationCap, Handshake, Mic2, Sprout, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { localeOf, type Lang } from "./i18n-core";
import { breakableSpaces } from "./text";

// Documentation of smartagri activities, grouped into albums. Content lives in
// src/content/gallery/*.json (one file per album), managed through the /admin
// CMS (gallery collection) or by hand. Photos uploaded via the CMS land in
// public/brand/uploads/gallery and are referenced as /brand/uploads/gallery/...
export const GALLERY_CATEGORIES = [
  "Exhibition",
  "Conference",
  "Field Activity",
  "Workshop & Training",
  "Collaboration",
  "Award",
] as const;
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

// Per-category icon + chip color, cycling the brand palette.
export const categoryMeta: Record<
  GalleryCategory,
  { icon: LucideIcon; chip: string }
> = {
  Exhibition: { icon: Store, chip: "bg-[#0B6477] text-white" },
  Conference: { icon: Mic2, chip: "bg-[#14919B] text-white" },
  "Field Activity": { icon: Sprout, chip: "bg-[#45DFB1] text-[#0B2A22]" },
  "Workshop & Training": { icon: GraduationCap, chip: "bg-[#0AD1C8] text-[#0B2A22]" },
  Collaboration: { icon: Handshake, chip: "bg-[#80ED99] text-[#0B2A22]" },
  Award: { icon: Award, chip: "bg-[#0B6477] text-white" },
};

export type GalleryAlbum = {
  slug: string;
  title: string;
  /** ISO date (YYYY-MM-DD), used for sorting newest first */
  date: string;
  /** Human label shown on the card, derived from `date` (e.g. "August 2025") */
  dateLabel: string;
  category: GalleryCategory;
  location: string;
  excerpt: string;
  /** Optional real cover photo (e.g. /brand/uploads/gallery/foo.webp) */
  cover?: string;
  /** Effective photo count: real photos if uploaded, else the placeholder count */
  photoCount: number;
  /** Real photo paths uploaded via the CMS; when present they replace placeholders */
  photos?: string[];
  /** Optional Indonesian title and excerpt (CMS fields), used when lang is "id" */
  titleId?: string;
  excerptId?: string;
};

// Placeholder cover gradients, cycled when an album has no real cover yet.
export const galleryCovers = [
  "linear-gradient(135deg, #0B6477 0%, #14919B 60%, #0AD1C8 100%)",
  "linear-gradient(135deg, #08313A 0%, #0B6477 70%, #14919B 100%)",
  "linear-gradient(135deg, #14919B 0%, #45DFB1 100%)",
  "linear-gradient(135deg, #0B6477 0%, #45DFB1 100%)",
];

// One JSON file per album, edited through the /admin CMS (or by hand). Dates
// are stored as ISO (YYYY-MM-DD).
type GalleryFile = {
  title: string;
  date: string;
  category: GalleryCategory;
  location: string;
  excerpt: string;
  titleId?: string;
  excerptId?: string;
  cover?: string;
  /** Placeholder tile count used until real photos are uploaded */
  photoCount?: number;
  photos?: string[];
};

const albumFiles = import.meta.glob<GalleryFile>("../content/gallery/*.json", {
  eager: true,
  import: "default",
});

function formatMonthYear(iso: string, lang: Lang = "en") {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(localeOf(lang), {
    month: "long",
    year: "numeric",
  });
}

export const albums: GalleryAlbum[] = Object.entries(albumFiles)
  .map(([path, file]) => ({
    ...file,
    slug: path.split("/").pop()!.replace(/\.json$/, ""),
    photoCount: file.photos?.length || file.photoCount || 0,
  }))
  .sort((a, b) => b.date.localeCompare(a.date))
  .map((album) => ({
    ...album,
    // CMS text may carry no-break spaces that stop it wrapping (lib/text.ts).
    title: breakableSpaces(album.title),
    excerpt: breakableSpaces(album.excerpt),
    titleId: breakableSpaces(album.titleId),
    excerptId: breakableSpaces(album.excerptId),
    dateLabel: formatMonthYear(album.date),
  }));

export function findAlbum(slug: string): GalleryAlbum | undefined {
  return albums.find((album) => album.slug === slug);
}

// Filter pills only list categories that actually have albums.
export const GALLERY_FILTERS: string[] = [
  "All",
  ...GALLERY_CATEGORIES.filter((category) =>
    albums.some((album) => album.category === category),
  ),
];

// ---- Bahasa Indonesia (see lib/i18n.tsx) ----
// Albums without `titleId`/`excerptId` fall back to the English text.
export function localizeAlbum(album: GalleryAlbum, lang: Lang): GalleryAlbum {
  if (lang !== "id") return album;
  return {
    ...album,
    title: album.titleId || album.title,
    excerpt: album.excerptId || album.excerpt,
    dateLabel: formatMonthYear(album.date, lang),
  };
}

const GALLERY_CATEGORY_ID: Record<string, string> = {
  All: "Semua",
  Exhibition: "Pameran",
  Conference: "Konferensi",
  "Field Activity": "Kegiatan Lapangan",
  "Workshop & Training": "Workshop dan Pelatihan",
  Collaboration: "Kolaborasi",
  Award: "Penghargaan",
};

/** Display label for a gallery category or filter ("All"). */
export function galleryCategoryLabel(category: string, lang: Lang): string {
  return lang === "id" ? (GALLERY_CATEGORY_ID[category] ?? category) : category;
}
