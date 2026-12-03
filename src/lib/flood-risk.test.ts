import { describe, expect, it } from "vitest";
import { buildFloodRiskSnapshot, floodRiskSnapshotSchema } from "./flood-risk";
import { dams, stations } from "./flood-data";
import type { RainReading } from "./official-updates";

const currentStations = stations.map((station) => ({ ...station, observedAt: station.name === "Sg. Klang di Kg. Jawa" ? "03/12/2026 16:30" : null }));
const currentDams = dams.map((dam) => ({ ...dam, observedAt: "03-12-2026 04:30 PM", observedLevel: dam.maxLevelM - 1, observedStored: dam.capacityMm3 * dam.percent / 100 }));
const rainfall: RainReading[] = [
  { id: "1", name: "Stesen Klang", district: "Klang", updatedAt: "03/12/2026 16:30:00", midnightMm: 24, hourMm: 3 },
  { id: "2", name: "Stesen Gombak", district: "Gombak", updatedAt: "03/12/2026 16:30:00", midnightMm: 18, hourMm: 2 },
];

describe("Ringkasan risiko AI", () => {
  it("menggunakan daerah, jumlah dan tempoh hujan yang dipilih", () => {
    const snapshot = buildFloodRiskSnapshot({ district: "Klang", rainfallMm: 40, durationMinutes: 30, stations: currentStations, dams: currentDams, rainfall });

    expect(snapshot.district).toBe("Klang");
    expect(snapshot.scenario).toEqual({ rainfallMm: 40, durationMinutes: 30, intensityMmPerHour: 80 });
    expect(snapshot.stations.map((station) => station.name)).toEqual(["Sg. Klang di Kg. Jawa"]);
    expect(snapshot.rainfall.map((reading) => reading.stationName)).toEqual(["Stesen Klang"]);
  });

  it("tidak memasukkan stesen Tanjung Malim di luar Selangor ke dalam Hulu Selangor", () => {
    const snapshot = buildFloodRiskSnapshot({ district: "Hulu Selangor", rainfallMm: 0, durationMinutes: 60, stations: currentStations, dams: currentDams, rainfall });

    expect(snapshot.stations).toEqual([]);
    expect(snapshot.dams.map((dam) => dam.name)).toEqual(["Empangan Sg. Selangor", "Empangan Tinggi"]);
    expect(snapshot.dataGaps[0]).toContain("Tiada stesen paras air");
  });

  it("mengekalkan bacaan yang tiada sebagai null dan tidak menukarnya kepada sifar", () => {
    const snapshot = buildFloodRiskSnapshot({ district: "Gombak", rainfallMm: 15, durationMinutes: 15, stations: currentStations, dams: currentDams, rainfall: [] });

    expect(snapshot.stations[0]?.observedLevelM).toBeNull();
    expect(snapshot.stations[0]?.source).toBe("Contoh");
    expect(snapshot.rainfall).toEqual([]);
    expect(snapshot.dataGaps.some((gap) => gap.includes("tidak boleh dianggap sifar"))).toBe(true);
  });

  it("menolak daerah di luar senarai dan hujan melebihi had simulasi aplikasi", () => {
    const snapshot = buildFloodRiskSnapshot({ district: "Klang", rainfallMm: 40, durationMinutes: 30, stations: currentStations, dams: currentDams, rainfall });

    expect(floodRiskSnapshotSchema.safeParse({ ...snapshot, district: "Perak" }).success).toBe(false);
    expect(floodRiskSnapshotSchema.safeParse({ ...snapshot, scenario: { ...snapshot.scenario, rainfallMm: 151 } }).success).toBe(false);
  });
});
