import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateFloodRiskSummary } from "@/lib/flood-risk.functions";
import { selangorDistricts, type FloodRiskSnapshot, type FloodRiskSummary, type SelangorDistrict } from "@/lib/flood-risk";
import type { RainDuration } from "@/lib/flood-data";

const riskClasses: Record<FloodRiskSummary["riskLevel"], string> = {
  Rendah: "bg-normal text-background",
  Sederhana: "bg-alert text-foreground",
  Tinggi: "bg-warn text-foreground",
  "Sangat tinggi": "bg-danger text-background",
  "Tidak dapat ditentukan": "bg-secondary text-secondary-foreground",
};

export default function FloodRiskPanel({
  district,
  onDistrictChange,
  rainfallMm,
  onRainfallChange,
  durationMinutes,
  snapshot,
}: {
  district: SelangorDistrict;
  onDistrictChange: (district: SelangorDistrict) => void;
  rainfallMm: number;
  onRainfallChange: (value: number) => void;
  durationMinutes: RainDuration;
  snapshot: FloodRiskSnapshot;
}) {
  const generateSummary = useServerFn(generateFloodRiskSummary);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ key: string; summary: FloodRiskSummary; generatedAt: string } | null>(null);
  const requestKey = JSON.stringify(snapshot);
  const currentResult = result?.key === requestKey ? result : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await generateSummary({ data: snapshot });
      if (response.error || !response.data) {
        setError(response.error ?? "Ringkasan AI tidak tersedia.");
        return;
      }
      setResult({ key: requestKey, summary: response.data, generatedAt: response.generatedAt });
    } catch {
      setError("Sambungan ke perkhidmatan AI terputus. Input anda dikekalkan; sila cuba semula apabila sedia.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-primary/30 bg-card p-4" aria-labelledby="ai-risk-heading">
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
        <div>
          <h2 id="ai-risk-heading" className="text-sm font-semibold">Ringkasan risiko AI</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Analisis indikatif mengikut daerah dan lapisan data semasa.</p>
        </div>
      </div>
      <form className="space-y-3" onSubmit={(event) => void submit(event)}>
        <div className="space-y-1.5">
          <label htmlFor="risk-district" className="text-xs font-medium">Kawasan / daerah</label>
          <Select value={district} onValueChange={(value) => onDistrictChange(value as SelangorDistrict)}>
            <SelectTrigger id="risk-district" aria-label="Kawasan atau daerah analisis"><SelectValue /></SelectTrigger>
            <SelectContent>
              {selangorDistricts.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="risk-rainfall" className="text-xs font-medium">Hujan tambahan (mm)</label>
            <Input
              id="risk-rainfall"
              type="number"
              min={0}
              max={150}
              step={5}
              value={rainfallMm}
              onChange={(event) => onRainfallChange(Math.min(150, Math.max(0, event.target.valueAsNumber || 0)))}
            />
          </div>
          <div className="rounded-md bg-secondary p-2 text-xs">
            <p className="text-muted-foreground">Tempoh dipilih</p>
            <p className="mt-1 font-mono font-medium">{durationMinutes} minit</p>
            <p className="mt-0.5 text-muted-foreground">{snapshot.scenario.intensityMmPerHour.toFixed(1)} mm/jam</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Data digunakan: {snapshot.stations.length} stesen · {snapshot.dams.length} empangan · {snapshot.rainfall.length} cerapan hujan JPS.
        </p>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Sparkles aria-hidden />}
          {loading ? "Menjana ringkasan…" : "Jana ringkasan risiko"}
        </Button>
      </form>

      {error && <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 p-3 text-xs text-foreground">{error}</p>}
      {!currentResult && result && !error && <p role="status" className="text-xs text-muted-foreground">Input telah berubah. Jana semula untuk mendapatkan ringkasan bagi senario terkini.</p>}
      {currentResult && (
        <article className="space-y-3 border-t border-border pt-3" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`rounded px-2 py-1 text-xs font-semibold ${riskClasses[currentResult.summary.riskLevel]}`}>Risiko indikatif: {currentResult.summary.riskLevel}</span>
            <span className="text-[10px] text-muted-foreground">Dijana {new Intl.DateTimeFormat("ms-MY", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", minute: "2-digit" }).format(new Date(currentResult.generatedAt))} MYT</span>
          </div>
          <p className="text-sm leading-relaxed">{currentResult.summary.summary}</p>
          {currentResult.summary.keyFactors.length > 0 && <div>
            <h3 className="text-xs font-semibold">Faktor utama</h3>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted-foreground">{currentResult.summary.keyFactors.map((factor) => <li key={factor}>{factor}</li>)}</ul>
          </div>}
          {currentResult.summary.actions.length > 0 && <div>
            <h3 className="text-xs font-semibold">Langkah berjaga-jaga</h3>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted-foreground">{currentResult.summary.actions.map((action) => <li key={action}>{action}</li>)}</ul>
          </div>}
          {currentResult.summary.limitations.length > 0 && <div>
            <h3 className="text-xs font-semibold">Batas analisis</h3>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted-foreground">{currentResult.summary.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
          </div>}
        </article>
      )}
      <p className="text-[11px] leading-relaxed text-muted-foreground">Ringkasan AI bukan ramalan, pengisytiharan banjir atau amaran rasmi. Rujuk JPS, LUAS, MET Malaysia dan pihak berkuasa tempatan untuk keputusan keselamatan.</p>
    </section>
  );
}
