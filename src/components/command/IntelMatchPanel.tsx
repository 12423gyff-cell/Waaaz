import React, { useMemo, useState } from 'react';
import { ExternalLink, FileText, Search, Sparkles, Upload } from 'lucide-react';
import {
  BIOMES,
  ENEMY_ARCHETYPES,
  FIREARM_WEAPONS,
  MELEE_WEAPONS,
  POIS,
} from '../../data/gameBalanceConfig';
import { WORLD_TRAPS_CONFIG } from '../../data/worldTrapsConfig';

interface CatalogCandidate {
  id: string;
  title: string;
  category: string;
  text: string;
}

function readFileAsBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const parts = dataUrl.split(',');
      resolve({
        base64: parts[1] || '',
        mimeType: file.type || 'application/octet-stream',
      });
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

export const IntelMatchPanel: React.FC = () => {
  // --- 1. Document & File Analyzer (.pdf, .docx, .xlsx, .pptx) ---
  const [docFile, setDocFile] = useState<{ name: string; mimeType: string; base64: string } | null>(
    null,
  );
  const [docQuestion, setDocQuestion] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docAnalysis, setDocAnalysis] = useState<string | null>(null);

  // --- 2. Google Search Grounding (gemini-4-hydrogen + googleSearch) ---
  const [searchQuery, setSearchQuery] = useState(
    'Best greedy meshing optimizations for voxel engines in WebGL2',
  );
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<{
    answer: string;
    sources: Array<{ uri: string; title: string }>;
  } | null>(null);

  // --- 3. Smart Search & Match (gemini-embedding-2 cosine similarity) ---
  const [matchQuery, setMatchQuery] = useState('heavy armor breaking slow trap for Blood Moon boss');
  const [matchImg, setMatchImg] = useState<{ name: string; base64: string; mimeType: string } | null>(
    null,
  );
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<Array<CatalogCandidate & { score: number }>>([]);

  // Build live Voxel Fury semantic catalog from real game config tables
  const catalogItems = useMemo<CatalogCandidate[]>(() => {
    const list: CatalogCandidate[] = [];
    for (const w of Object.values(MELEE_WEAPONS)) {
      list.push({
        id: `melee_${w.id}`,
        title: w.name,
        category: 'Melee Weapon',
        text: `${w.damage} dmg, ${w.postureDamage} posture break, ${w.range}m reach. ${w.special}`,
      });
    }
    for (const f of Object.values(FIREARM_WEAPONS)) {
      list.push({
        id: `firearm_${f.id}`,
        title: f.name,
        category: 'Firearm',
        text: `${f.bodyDamage} body dmg, ${f.rpm} RPM, ${f.magSize} mag, ${f.noiseRadius}m noise radius, ${f.range}m range`,
      });
    }
    for (const t of Object.values(WORLD_TRAPS_CONFIG)) {
      list.push({
        id: `trap_${t.id}`,
        title: t.name,
        category: 'Killbox Trap',
        text: `${t.role}. DPS ${t.dps}, burst ${t.burstDamage}, slow ${Math.round(t.slowRatio * 100)}%, power ${t.wattage}W`,
      });
    }
    for (const e of Object.values(ENEMY_ARCHETYPES)) {
      list.push({
        id: `enemy_${e.id}`,
        title: e.name,
        category: 'Zombie Archetype',
        text: `HP ${e.hp}, speed ${e.speed}m/s, damage ${e.damage}, block DPS ${e.blockDps}, cost ${e.cost}, wave ${e.unlockWave}+. ${e.special}`,
      });
    }
    for (const b of Object.values(BIOMES)) {
      list.push({
        id: `biome_${b.id}`,
        title: b.name,
        category: 'Biome',
        text: `${b.mechanicNote} Fog ${b.fogDensity}, noise x${b.noiseMultiplier}, enemies: ${b.dominantEnemies.join(', ')}`,
      });
    }
    for (const p of POIS) {
      list.push({
        id: `poi_${p.id}`,
        title: p.name,
        category: 'POI Landmark',
        text: `Tier ${p.tier}. ${p.description} Menace spike ${p.menaceSpike}.`,
      });
    }
    return list;
  }, []);

  const runDocAnalysis = async () => {
    if (!docFile || docLoading) return;
    setDocLoading(true);
    setDocError(null);
    try {
      const resp = await fetch('/api/ai/analyze-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: docFile.base64,
          mimeType: docFile.mimeType,
          fileName: docFile.name,
          question: docQuestion.trim(),
        }),
      });
      const data = (await resp.json()) as { analysis?: string; error?: string };
      if (!resp.ok || !data.analysis) {
        throw new Error(data.error || 'Document analysis failed.');
      }
      setDocAnalysis(data.analysis);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Document analysis failed.');
    } finally {
      setDocLoading(false);
    }
  };

  const runGroundedSearch = async () => {
    if (!searchQuery.trim() || searchLoading) return;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const resp = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery.trim() }),
      });
      const data = (await resp.json()) as {
        answer?: string;
        sources?: Array<{ uri: string; title: string }>;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Grounded search failed.');
      setSearchResult({ answer: data.answer || '', sources: data.sources ?? [] });
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Grounded search failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  const runSemanticMatch = async () => {
    if ((!matchQuery.trim() && !matchImg) || matchLoading) return;
    setMatchLoading(true);
    setMatchError(null);
    try {
      const resp = await fetch('/api/ai/embed-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: matchQuery.trim(),
          queryImageBase64: matchImg?.base64,
          queryImageMimeType: matchImg?.mimeType,
          items: catalogItems,
        }),
      });
      const data = (await resp.json()) as {
        matches?: Array<CatalogCandidate & { score: number }>;
        error?: string;
      };
      if (!resp.ok || !data.matches) throw new Error(data.error || 'Embedding match failed.');
      setMatches(data.matches);
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Semantic search failed.');
    } finally {
      setMatchLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Col 1: Document & File Analyzer */}
      <div className="bg-[#0b1019] border border-slate-800 p-3.5 flex flex-col gap-2.5">
        <div className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <FileText className="w-4 h-4" />
          <span>Analyze Docs & Files</span>
        </div>
        <div className="text-[11px] text-slate-400">
          Upload .pdf, .docx, .xlsx, or .pptx for structured extraction (gemini-4-hydrogen)
        </div>

        <label className="px-3 py-2 bg-[#121926] hover:bg-[#1a2436] border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2 cursor-pointer">
          <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">{docFile ? docFile.name : 'Choose PDF / DOCX / XLSX / PPTX'}</span>
          <input
            type="file"
            accept=".pdf,.docx,.xlsx,.pptx,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              void readFileAsBase64(f).then((res) =>
                setDocFile({ name: f.name, mimeType: res.mimeType, base64: res.base64 }),
              );
            }}
          />
        </label>

        <input
          type="text"
          value={docQuestion}
          onChange={(e) => setDocQuestion(e.target.value)}
          placeholder="Optional question (leave blank for full summary)..."
          className="px-2.5 py-1.5 bg-[#121926] border border-slate-700 text-xs text-white placeholder:text-slate-500"
        />

        <button
          type="button"
          disabled={!docFile || docLoading}
          onClick={() => void runDocAnalysis()}
          className="py-2 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs cursor-pointer disabled:cursor-not-allowed"
        >
          {docLoading ? 'Analyzing File...' : 'Analyze Document'}
        </button>

        {docError && (
          <div className="p-2 bg-red-950/60 border border-red-500/60 text-[11px] text-red-200">
            {docError}
          </div>
        )}
        {docAnalysis && (
          <div className="flex-1 max-h-[240px] overflow-y-auto p-2.5 bg-[#070b12] border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
            {docAnalysis}
          </div>
        )}
      </div>

      {/* Col 2: Live Google Search Grounding */}
      <div className="bg-[#0b1019] border border-slate-800 p-3.5 flex flex-col gap-2.5">
        <div className="text-xs font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
          <Search className="w-4 h-4" />
          <span>Google Search Grounding</span>
        </div>
        <div className="text-[11px] text-slate-400">
          Live web-grounded intel & citations via gemini-4-hydrogen + Google Search
        </div>

        <textarea
          rows={2}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Ask for up-to-date facts, strategies, or tech specs..."
          className="w-full p-2 bg-[#121926] border border-slate-700 text-xs text-white resize-none"
        />

        <button
          type="button"
          disabled={!searchQuery.trim() || searchLoading}
          onClick={() => void runGroundedSearch()}
          className="py-2 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs cursor-pointer"
        >
          {searchLoading ? 'Searching Web...' : 'Run Grounded Search'}
        </button>

        {searchError && (
          <div className="p-2 bg-red-950/60 border border-red-500/60 text-[11px] text-red-200">
            {searchError}
          </div>
        )}

        {searchResult && (
          <div className="flex-1 max-h-[260px] overflow-y-auto p-2.5 bg-[#070b12] border border-slate-800 flex flex-col gap-2">
            <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
              {searchResult.answer}
            </div>
            {searchResult.sources.length > 0 && (
              <div className="pt-2 border-t border-slate-800 flex flex-col gap-1">
                <div className="text-[10px] font-black uppercase text-sky-400">
                  Verified Sources
                </div>
                {searchResult.sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-sky-300 hover:underline flex items-center gap-1 truncate"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Col 3: Smart Search & Match (gemini-embedding-2) */}
      <div className="bg-[#0b1019] border border-slate-800 p-3.5 flex flex-col gap-2.5">
        <div className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" />
          <span>Smart Search & Match</span>
        </div>
        <div className="text-[11px] text-slate-400">
          Multimodal semantic ranking across {catalogItems.length} Voxel Fury items (gemini-embedding-2)
        </div>

        <input
          type="text"
          value={matchQuery}
          onChange={(e) => setMatchQuery(e.target.value)}
          placeholder="Search weapons, traps, zombies, biomes by meaning..."
          className="px-2.5 py-1.5 bg-[#121926] border border-slate-700 text-xs text-white"
        />

        <div className="flex items-center justify-between gap-2 bg-[#121926] border border-slate-800 px-2.5 py-1.5">
          <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer truncate">
            <Upload className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{matchImg ? matchImg.name : 'Optional Image Query'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                void readFileAsBase64(f).then((res) =>
                  setMatchImg({ name: f.name, base64: res.base64, mimeType: res.mimeType }),
                );
              }}
            />
          </label>
          {matchImg && (
            <button
              type="button"
              onClick={() => setMatchImg(null)}
              className="text-[10px] font-bold text-red-400 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={(!matchQuery.trim() && !matchImg) || matchLoading}
          onClick={() => void runSemanticMatch()}
          className="py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs cursor-pointer"
        >
          {matchLoading ? 'Computing Embeddings...' : 'Rank Best Matches'}
        </button>

        {matchError && (
          <div className="p-2 bg-red-950/60 border border-red-500/60 text-[11px] text-red-200">
            {matchError}
          </div>
        )}

        <div className="flex-1 max-h-[240px] overflow-y-auto flex flex-col gap-1.5">
          {matches.map((m) => (
            <div
              key={m.id}
              className="p-2 bg-[#070b12] border border-slate-800 flex flex-col gap-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white truncate">{m.title}</span>
                <span className="text-[10px] font-black text-emerald-400 tabular-nums shrink-0">
                  {(m.score * 100).toFixed(1)}%
                </span>
              </div>
              <div className="text-[10px] font-bold uppercase text-amber-400">{m.category}</div>
              <div className="text-[11px] text-slate-400 leading-snug">{m.text}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
