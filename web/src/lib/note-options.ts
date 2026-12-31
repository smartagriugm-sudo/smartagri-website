import type { Lang } from "./i18n-core";

// The fixed vocabularies of a Field Note, free of the articles themselves so the
// newsroom and its server route can use them without loading every note.
// All Field Note categories selectable in the /admin CMS (keep in sync with
// public/admin/config.yml).
export const NOTE_CATEGORIES = [
  "News",
  "Research",
  "Knowledge",
  "Events",
  "Collaboration Research",
  "Conference",
  "Achievement",
  "Field Activity",
  "Guest Lecture",
  "Information",
  "Public Lecture",
  "Publication",
  "Student Exchange",
  "Uncategorized",
  "Visiting Research",
  "Workshop Training",
] as const;
export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

// Topic tags (keep in sync with public/admin/config.yml and scripts/import-wp.mjs).
export const NOTE_TAGS = [
  "Smart Farming",
  "Precision Agriculture",
  "IoT & Sensors",
  "Drone & UAV",
  "AI & Machine Learning",
  "Remote Sensing",
  "Irrigation",
  "Greenhouse & Indoor Farming",
  "Data Science",
  "Sustainability",
  "SDGs",
  "Student Activity",
  "International Collaboration",
  "Industry Partnership",
  "Community & Farmers",
  "Award",
  "UGM",
  "INAGRITECH 2026",
] as const;

const NOTE_CATEGORY_ID: Record<string, string> = {
  All: "Semua",
  News: "Berita",
  Research: "Riset",
  Knowledge: "Pengetahuan",
  Events: "Acara",
  "Collaboration Research": "Riset Kolaborasi",
  Conference: "Konferensi",
  Achievement: "Prestasi",
  "Field Activity": "Kegiatan Lapangan",
  "Guest Lecture": "Kuliah Tamu",
  Information: "Informasi",
  "Public Lecture": "Kuliah Umum",
  Publication: "Publikasi",
  "Student Exchange": "Pertukaran Mahasiswa",
  Uncategorized: "Lainnya",
  "Visiting Research": "Kunjungan Riset",
  "Workshop Training": "Workshop dan Pelatihan",
};

/** Display label for a note category or filter ("All"). */
export function noteCategoryLabel(category: string, lang: Lang): string {
  return lang === "id" ? (NOTE_CATEGORY_ID[category] ?? category) : category;
}
