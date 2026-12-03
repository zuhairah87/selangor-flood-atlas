import { z } from "zod";
import { damStatus, rainIntensityMmPerHour, simulatedLevel, status, type Dam, type RainDuration, type Station } from "./flood-data";
import type { RainReading } from "./official-updates";
import { pointInSelangor } from "./selangor-boundary";

export const selangorDistricts = [
  "Gombak",
  "Hulu Langat",
  "Hulu Selangor",
  "Klang",
  "Kuala Langat",
  "Kuala Selangor",
  "Petaling",
  "Sabak Bernam",
  "Sepang",
] as const;
export type SelangorDistrict = (typeof selangorDistricts)[number];

const stationStatusSchema = z.enum(["Normal", "Waspada", "Amaran", "Bahaya"]);
const damStatusSchema = z.enum(["Rendah", "Normal", "Tinggi", "Hampir limpah"]);

export const floodRiskSnapshotSchema = z.object({
  district: z.enum(selangorDistricts),
  scenario: z.object({
    rainfallMm: z.number().min(0).max(150),
    durationMinutes: z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60)]),
    intensityMmPerHour: z.number().min(0).max(600),
  }).strict(),
  stations: z.array(z.object({
    name: z.string().max(160),
    observedLevelM: z.number().nullable(),
    simulatedLevelM: z.number(),
    status: stationStatusSchema,
    observedAt: z.string().max(40).nullable(),
    source: z.enum(["JPS", "Contoh"]),
  }).strict()).max(20),
  dams: z.array(z.object({
    name: z.string().max(160),
    percent: z.number().min(0).max(150),
    status: damStatusSchema,
    observedLevelM: z.number().nullable(),
    observedStoredMm3: z.number().nullable(),
    capacityMm3: z.number().positive(),
    observedAt: z.string().max(40).nullable(),
    source: z.enum(["LUAS", "Contoh"]),
  }).strict()).max(10),
  rainfall: z.array(z.object({
    stationName: z.string().max(160),
    updatedAt: z.string().max(40),
    midnightMm: z.number().min(0),
    hourMm: z.number().min(0),
  }).strict()).max(12),
  dataGaps: z.array(z.string().max(300)).max(12),
}).strict();

export type FloodRiskSnapshot = z.infer<typeof floodRiskSnapshotSchema>;

export const floodRiskSummarySchema = z.object({
  riskLevel: z.enum(["Rendah", "Sederhana", "Tinggi", "Sangat tinggi", "Tidak dapat ditentukan"]),
  summary: z.string().min(1).max(1600),
  keyFactors: z.array(z.string().min(1).max(300)).max(5),
  actions: z.array(z.string().min(1).max(300)).max(5),
  limitations: z.array(z.string().min(1).max(300)).max(5),
}).strict();
export type FloodRiskSummary = z.infer<typeof floodRiskSummarySchema>;

type CurrentStation = Station & { observedAt: string | null };
type CurrentDam = Dam & {
  observedAt: string | null;
  observedLevel: number | null;
  observedStored: number | null;
};

function rounded(value: number) {
  return Math.round(value * 100) / 100;
}

/** Hanya data daerah dipilih dimasukkan; cerapan yang tiada kekal null, bukan sifar. */
export function buildFloodRiskSnapshot({
  district,
  rainfallMm,
  durationMinutes,
  stations,
  dams,
  rainfall,
}: {
  district: SelangorDistrict;
  rainfallMm: number;
  durationMinutes: RainDuration;
  stations: CurrentStation[];
  dams: CurrentDam[];
  rainfall: RainReading[];
}): FloodRiskSnapshot {
  const districtStations = stations
    .filter((station) => station.district === district && pointInSelangor(station.lat, station.lng))
    .map((station) => {
      const simulatedLevelM = simulatedLevel(station, rainfallMm);
      return {
        name: station.name,
        observedLevelM: station.observedAt ? station.level : null,
        simulatedLevelM: rounded(simulatedLevelM),
        status: status(station, simulatedLevelM).label,
        observedAt: station.observedAt,
        source: station.observedAt ? "JPS" as const : "Contoh" as const,
      };
    });
  const districtDams = dams
    .filter((dam) => dam.district === district)
    .map((dam) => ({
      name: dam.name,
      percent: dam.percent,
      status: damStatus(dam.percent).label,
      observedLevelM: dam.observedLevel,
      observedStoredMm3: dam.observedStored,
      capacityMm3: dam.capacityMm3,
      observedAt: dam.observedAt,
      source: dam.observedAt ? "LUAS" as const : "Contoh" as const,
    }));
  const districtRainfall = rainfall
    .filter((reading) => reading.district.toLowerCase() === district.toLowerCase())
    .slice(0, 12)
    .map((reading) => ({
      stationName: reading.name,
      updatedAt: reading.updatedAt,
      midnightMm: reading.midnightMm,
      hourMm: reading.hourMm,
    }));

  const dataGaps: string[] = [];
  if (districtStations.length === 0) dataGaps.push("Tiada stesen paras air sepadan dalam aplikasi untuk daerah ini; ini bukan bukti bahawa tiada risiko.");
  const sampleStations = districtStations.filter((station) => station.source === "Contoh").length;
  if (sampleStations > 0) dataGaps.push(`${sampleStations} stesen menggunakan data contoh kerana tiada padanan cerapan rasmi.`);
  if (districtDams.length === 0) dataGaps.push("Tiada empangan daerah ini dalam senarai aplikasi; jangan anggap tiada empangan atau tasik lain.");
  const sampleDams = districtDams.filter((dam) => dam.source === "Contoh").length;
  if (sampleDams > 0) dataGaps.push(`${sampleDams} empangan menggunakan peratus contoh kerana bacaan LUAS tidak tersedia.`);
  if (districtRainfall.length === 0) dataGaps.push("Tiada cerapan hujan JPS sepadan untuk daerah ini; jumlah hujan cerapan tidak boleh dianggap sifar.");
  dataGaps.push("Paras sungai selepas hujan ialah simulasi tambahan, bukan model hidrologi atau ramalan banjir.");
  dataGaps.push("Ramalan MET Malaysia tidak dimasukkan sebagai ukuran hujan.");

  return {
    district,
    scenario: {
      rainfallMm,
      durationMinutes,
      intensityMmPerHour: rounded(rainIntensityMmPerHour(rainfallMm, durationMinutes)),
    },
    stations: districtStations,
    dams: districtDams,
    rainfall: districtRainfall,
    dataGaps,
  };
}
