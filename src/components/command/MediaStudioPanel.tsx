import React, { useState } from 'react';
import { ArrowRight, Film, Image as ImageIcon, Upload } from 'lucide-react';

const ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;
const IMAGE_SIZES = ['1K', '2K', '4K'] as const;

function fileToBase64(file: File): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const parts = dataUrl.split(',');
      resolve({
        base64: parts[1] || '',
        mimeType: file.type || 'image/png',
        dataUrl,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export const MediaStudioPanel: React.FC = () => {
  // --- Image Generation & Editing ---
  const [imgPrompt, setImgPrompt] = useState(
    'Realistic voxel survival concept art of a fortified pinewood gas station at dusk with warm floodlights, wet PBR asphalt, and armored perimeter spikes, cinematic framing',
  );
  const [quality, setQuality] = useState<'studio' | 'fast'>('studio');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [aspectRatio, setAspectRatio] = useState<string>('16:9');
  const [editSource, setEditSource] = useState<{
    base64: string;
    mimeType: string;
    dataUrl: string;
    name: string;
  } | null>(null);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [generatedImg, setGeneratedImg] = useState<{
    url: string;
    model: string;
    caption?: string;
  } | null>(null);

  // --- Photo-to-Video Animation (gemini-omni-1.2-flash) ---
  const [videoSource, setVideoSource] = useState<{
    base64: string;
    mimeType: string;
    dataUrl: string;
    name: string;
  } | null>(null);
  const [videoPrompt, setVideoPrompt] = useState(
    'Slow cinematic camera push-in with drifting pinewood mist, flickering floodlights, and atmospheric embers.',
  );
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);

  const handleGenerateImage = async () => {
    if (!imgPrompt.trim() || imgLoading) return;
    setImgLoading(true);
    setImgError(null);
    try {
      const resp = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt.trim(),
          quality,
          aspectRatio,
          imageSize,
          sourceImageBase64: editSource?.base64,
          sourceMimeType: editSource?.mimeType,
        }),
      });
      const data = (await resp.json()) as {
        imageUrl?: string;
        model?: string;
        caption?: string;
        error?: string;
      };
      if (!resp.ok || !data.imageUrl) {
        throw new Error(data.error || 'Image generation failed.');
      }
      setGeneratedImg({
        url: data.imageUrl,
        model: data.model || 'gemini-3-pro-image',
        caption: data.caption,
      });
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setImgLoading(false);
    }
  };

  const transferGeneratedToVideo = () => {
    if (!generatedImg) return;
    const match = generatedImg.url.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return;
    setVideoSource({
      mimeType: match[1],
      base64: match[2],
      dataUrl: generatedImg.url,
      name: 'Generated Concept Frame',
    });
  };

  const handleAnimateVideo = async () => {
    if (!videoSource || videoLoading) return;
    setVideoLoading(true);
    setVideoError(null);
    setGeneratedVideoUrl(null);
    try {
      const resp = await fetch('/api/ai/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: videoPrompt.trim(),
          imageBase64: videoSource.base64,
          mimeType: videoSource.mimeType,
          aspectRatio: videoAspect,
        }),
      });
      const data = (await resp.json()) as { videoUrl?: string; error?: string };
      if (!resp.ok || !data.videoUrl) {
        throw new Error(data.error || 'Video animation failed.');
      }
      setGeneratedVideoUrl(data.videoUrl);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video animation failed.');
    } finally {
      setVideoLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left: Image Generation & Editing */}
      <div className="bg-[#0b1019] border border-slate-800 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4" />
              <span>Concept & Texture Forge</span>
            </div>
            <div className="text-[11px] text-slate-400">
              gemini-3-pro-image (Studio) · gemini-nano-banana-2.1 (Fast & Edit)
            </div>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setQuality('studio')}
              className={`px-2 py-1 text-[10px] font-black uppercase cursor-pointer ${
                quality === 'studio' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Studio Pro
            </button>
            <button
              type="button"
              onClick={() => setQuality('fast')}
              className={`px-2 py-1 text-[10px] font-black uppercase cursor-pointer ${
                quality === 'fast' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Nano Fast
            </button>
          </div>
        </div>

        {/* Image Size (1K / 2K / 4K) & Aspect Ratio (8 options) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
              Image Size (Resolution)
            </div>
            <div className="grid grid-cols-3 gap-1">
              {IMAGE_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setImageSize(sz)}
                  className={`py-1.5 text-xs font-black cursor-pointer ${
                    imageSize === sz
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
              Aspect Ratio
            </div>
            <select
              aria-label="Image Aspect Ratio"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#121926] border border-slate-700 text-xs font-bold text-white"
            >
              {ASPECT_RATIOS.map((ar) => (
                <option key={ar} value={ar}>
                  {ar}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional Source Image for Editing */}
        <div className="flex items-center justify-between gap-2 bg-[#121926] border border-slate-800 px-3 py-2">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span>{editSource ? `Edit Source: ${editSource.name}` : 'Upload Image to Edit (Optional)'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void fileToBase64(file).then((res) =>
                  setEditSource({ ...res, name: file.name }),
                );
              }}
            />
          </label>
          {editSource && (
            <button
              type="button"
              onClick={() => setEditSource(null)}
              className="text-[10px] font-bold uppercase text-red-400 hover:text-red-300 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <textarea
          rows={3}
          value={imgPrompt}
          onChange={(e) => setImgPrompt(e.target.value)}
          placeholder="Describe a voxel biome, weapon blueprint, or edit instruction..."
          className="w-full p-2.5 bg-[#121926] border border-slate-700 text-xs text-slate-100 leading-relaxed resize-none"
        />

        <button
          type="button"
          disabled={imgLoading || !imgPrompt.trim()}
          onClick={() => void handleGenerateImage()}
          className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs cursor-pointer"
        >
          {imgLoading
            ? 'Rendering Image...'
            : editSource
              ? 'Apply Image Edit (Nano Banana 2.1)'
              : `Generate ${imageSize} (${aspectRatio}) Image`}
        </button>

        {imgError && (
          <div className="px-3 py-2 bg-red-950/60 border border-red-500/60 text-xs text-red-200">
            {imgError}
          </div>
        )}

        {generatedImg && (
          <div className="bg-[#070b12] border border-slate-800 p-2.5 flex flex-col gap-2">
            <img
              src={generatedImg.url}
              alt="Generated Voxel Fury concept"
              className="w-full max-h-[220px] object-contain bg-black"
            />
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="truncate">Model: {generatedImg.model}</span>
              <button
                type="button"
                onClick={transferGeneratedToVideo}
                className="px-2.5 py-1 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black uppercase text-[10px] flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>Send to Video Animator</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right: Animate Images into Video (gemini-omni-1.2-flash) */}
      <div className="bg-[#0b1019] border border-slate-800 p-4 flex flex-col gap-3">
        <div>
          <div className="text-xs font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
            <Film className="w-4 h-4" />
            <span>Animate Photo to Video (gemini-omni-1.2-flash)</span>
          </div>
          <div className="text-[11px] text-slate-400">
            Upload a frame or transfer a generated concept to synthesize cinematic motion
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 bg-[#121926] border border-slate-800 px-3 py-2">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <span>{videoSource ? `Frame: ${videoSource.name}` : 'Upload Reference Photo'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void fileToBase64(file).then((res) =>
                  setVideoSource({ ...res, name: file.name }),
                );
              }}
            />
          </label>
          <div className="flex gap-1">
            {(['16:9', '9:16'] as const).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => setVideoAspect(ar)}
                className={`px-2 py-1 text-[10px] font-black cursor-pointer ${
                  videoAspect === ar
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>

        {videoSource && (
          <img
            src={videoSource.dataUrl}
            alt="Video animation source frame"
            className="w-full max-h-[140px] object-contain bg-black border border-slate-800"
          />
        )}

        <textarea
          rows={3}
          value={videoPrompt}
          onChange={(e) => setVideoPrompt(e.target.value)}
          placeholder="Describe camera movement, weather, and atmospheric motion..."
          className="w-full p-2.5 bg-[#121926] border border-slate-700 text-xs text-slate-100 leading-relaxed resize-none"
        />

        <button
          type="button"
          disabled={videoLoading || !videoSource}
          onClick={() => void handleAnimateVideo()}
          className="w-full py-2.5 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black uppercase text-xs cursor-pointer disabled:cursor-not-allowed"
        >
          {videoLoading ? 'Synthesizing Video (may take ~30s)...' : `Animate to ${videoAspect} Video`}
        </button>

        {videoError && (
          <div className="px-3 py-2 bg-red-950/60 border border-red-500/60 text-xs text-red-200">
            {videoError}
          </div>
        )}

        {generatedVideoUrl && (
          <div className="bg-[#070b12] border border-sky-500/40 p-2.5">
            <div className="text-[10px] font-bold uppercase text-sky-300 mb-1.5">
              Animated Video Ready
            </div>
            <video controls autoPlay loop src={generatedVideoUrl} className="w-full max-h-[240px]" />
          </div>
        )}
      </div>
    </div>
  );
};
