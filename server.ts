import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Shared server-side Gemini clients (v1 default + v1beta for Live, TTS, Genie 4)
function getApiKey(): string {
  return process.env.GEMINI_API_KEY || '';
}

const ai = new GoogleGenAI({
  apiKey: getApiKey(),
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const v1BetaAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function formatError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(msg)) {
    return {
      status: 403,
      message: 'API key missing or unauthorized. Select a valid key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Select a billing-enabled key in Settings > Secrets.',
    };
  }
  return { status: 500, message: msg };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(getApiKey()),
      timestamp: Date.now(),
    });
  });

  // 1. Genie 4 Playable World Session (Server mints interaction + ephemeral auth token)
  app.post('/api/genie/session', async (_req, res) => {
    try {
      if (!getApiKey()) {
        return res.status(400).json({ error: 'GEMINI_API_KEY is not configured in Secrets.' });
      }
      const interaction = await v1BetaAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      });
      const tokenResp = await v1BetaAi.interactions.authTokens.create(
        interaction.id,
        { api_version: 'v1beta' },
      );
      res.json({
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const { status, message } = formatError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Gemini TTS (Unary WAV directly from gemini-3.8-flash-lite-tts or gemini-3.8-flash-tts)
  app.post('/api/ai/tts', async (req, res) => {
    try {
      const {
        text,
        voiceName = 'Charon',
        style = 'Calm, authoritative tactical field commander',
        mode = 'single',
        secondSpeakerText,
        secondVoiceName = 'Kore',
      } = req.body as {
        text?: string;
        voiceName?: string;
        style?: string;
        mode?: 'single' | 'dialogue';
        secondSpeakerText?: string;
        secondVoiceName?: string;
      };

      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'Text is required for TTS.' });
      }

      if (mode === 'dialogue' && secondSpeakerText?.trim()) {
        const response = await v1BetaAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Commander: ${text.trim()}`,
                  speechMetadata: {
                    speaker: 'Commander',
                    style,
                  },
                },
                {
                  text: `Recon: ${secondSpeakerText.trim()}`,
                  speechMetadata: {
                    speaker: 'Recon',
                    style: 'Alert, urgent field scout reporting on radio',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: 'Commander',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                  },
                  {
                    speaker: 'Recon',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: secondVoiceName } },
                  },
                ],
              },
            },
          },
        });
        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          return res.status(502).json({ error: 'No audio returned from Gemini TTS.' });
        }
        return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
      }

      const response = await v1BetaAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim(),
                speechMetadata: { style },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'No audio returned from Gemini TTS.' });
      }
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err) {
      const { status, message } = formatError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Image Generation & Editing (gemini-3-pro-image / gemini-nano-banana-2.1)
  app.post('/api/ai/image', async (req, res) => {
    try {
      const {
        prompt,
        quality = 'studio',
        aspectRatio = '16:9',
        imageSize = '1K',
        sourceImageBase64,
        sourceMimeType = 'image/png',
      } = req.body as {
        prompt?: string;
        quality?: 'studio' | 'fast';
        aspectRatio?: string;
        imageSize?: '1K' | '2K' | '4K';
        sourceImageBase64?: string;
        sourceMimeType?: string;
      };

      if (!prompt || !prompt.trim()) {
        return res.status(400).json({ error: 'Prompt is required.' });
      }

      // Use gemini-nano-banana-2.1 for editing / general aspect ratios or gemini-3-pro-image for studio 1K/2K/4K
      const model =
        sourceImageBase64
          ? 'gemini-nano-banana-2.1'
          : quality === 'studio'
            ? 'gemini-3-pro-image'
            : 'gemini-nano-banana-2.1';

      const parts: Array<
        { text: string } | { inlineData: { data: string; mimeType: string } }
      > = [];

      if (sourceImageBase64) {
        parts.push({
          inlineData: {
            data: sourceImageBase64,
            mimeType: sourceMimeType,
          },
        });
      }
      parts.push({ text: prompt.trim() });

      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio,
            imageSize,
          },
        },
      });

      let imageUrl: string | null = null;
      let caption = '';
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageUrl) {
        return res.status(502).json({ error: caption || 'Model did not return an image.' });
      }
      res.json({ imageUrl, caption, model });
    } catch (err) {
      const { status, message } = formatError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Animate Image to Video via Interactions API (gemini-omni-1.2-flash)
  app.post('/api/ai/video', async (req, res) => {
    try {
      const {
        prompt,
        imageBase64,
        mimeType = 'image/png',
        aspectRatio = '16:9',
      } = req.body as {
        prompt?: string;
        imageBase64?: string;
        mimeType?: string;
        aspectRatio?: '16:9' | '9:16';
      };

      if (!imageBase64) {
        return res.status(400).json({ error: 'An uploaded image is required to animate.' });
      }

      const ratio: '16:9' | '9:16' = aspectRatio === '9:16' ? '9:16' : '16:9';
      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: imageBase64,
            },
            {
              type: 'text',
              text:
                prompt?.trim() ||
                'Slow cinematic atmospheric motion with drifting mist, subtle dynamic lighting, and physical depth.',
            },
          ],
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: ratio,
          },
        },
        { timeout: 300000 },
      );

      const videoPart = interaction.output_video;
      if (!videoPart?.data) {
        return res.status(502).json({ error: 'Video generation returned no video payload.' });
      }
      const videoMime = videoPart.mime_type || 'video/mp4';
      res.json({
        videoUrl: `data:${videoMime};base64,${videoPart.data}`,
        aspectRatio: ratio,
      });
    } catch (err) {
      const { status, message } = formatError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Analyze Docs & Files (.pdf, .docx, .xlsx, .pptx) with gemini-4-hydrogen
  app.post('/api/ai/analyze-doc', async (req, res) => {
    try {
      const { fileBase64, mimeType, fileName, question } = req.body as {
        fileBase64?: string;
        mimeType?: string;
        fileName?: string;
        question?: string;
      };

      if (!fileBase64 || !mimeType) {
        return res.status(400).json({ error: 'File content and MIME type are required.' });
      }

      const promptText = question?.trim()
        ? `Analyze the attached file "${fileName || 'document'}" and answer this question concisely with structured bullet points and key extracted figures: ${question.trim()}`
        : `Analyze the attached file "${fileName || 'document'}". Provide: (1) Executive summary, (2) Key structured data/tables/metrics extracted, and (3) Actionable takeaways.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: fileBase64,
              },
            },
            { text: promptText },
          ],
        },
      });

      res.json({
        analysis: response.text || 'No analysis text generated.',
        fileName,
      });
    } catch (err) {
      const { status, message } = formatError(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Search Grounding with gemini-4-hydrogen + googleSearch
  app.post('/api/ai/search', async (req, res) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query || !query.trim()) {
        return res.status(400).json({ error: 'Search query is required.' });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: query.trim(),
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .map((c: { web?: { uri?: string; title?: string } }) => c.web)
        .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
        .map((w) => ({ uri: w.uri, title: w.title || w.uri }));

      res.json({
        answer: response.text || '',
        sources,
      });
    } catch (err) {
      const { status, message } = formatError(err);
      res.status(status).json({ error: message });
    }
  });

  // 7. Smart Search & Match via gemini-embedding-2 + cosine similarity
  app.post('/api/ai/embed-match', async (req, res) => {
    try {
      const { query, queryImageBase64, queryImageMimeType, items } = req.body as {
        query?: string;
        queryImageBase64?: string;
        queryImageMimeType?: string;
        items?: Array<{ id: string; title: string; category: string; text: string }>;
      };

      if ((!query || !query.trim()) && !queryImageBase64) {
        return res.status(400).json({ error: 'Provide a text query or image to match.' });
      }
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Candidate items are required.' });
      }

      const queryContents: Array<
        string | { inlineData: { data: string; mimeType: string } }
      > = [];
      if (query?.trim()) queryContents.push(query.trim());
      if (queryImageBase64) {
        queryContents.push({
          inlineData: {
            data: queryImageBase64,
            mimeType: queryImageMimeType || 'image/png',
          },
        });
      }

      const queryEmbedResp = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: queryContents.length === 1 ? queryContents[0] : queryContents,
      });

      const queryVec = queryEmbedResp.embeddings?.[0]?.values;
      if (!queryVec) {
        return res.status(502).json({ error: 'Failed to compute query embedding.' });
      }

      const itemTexts = items.map((it) => `${it.title} (${it.category}): ${it.text}`);
      const itemsEmbedResp = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: itemTexts,
      });

      const scored = items.map((item, idx) => {
        const vec = itemsEmbedResp.embeddings?.[idx]?.values ?? [];
        return {
          ...item,
          score: Number(cosineSimilarity(queryVec, vec).toFixed(4)),
        };
      });

      scored.sort((a, b) => b.score - a.score);
      res.json({ matches: scored.slice(0, 8) });
    } catch (err) {
      const { status, message } = formatError(err);
      res.status(status).json({ error: message });
    }
  });

  const server = http.createServer(app);

  // 8. Real-Time Voice Conversations via Gemini Live API (gemini-4-live) on /ws/live
  const wss = new WebSocketServer({ server, path: '/ws/live' });
  wss.on('connection', async (clientWs) => {
    let session: Awaited<ReturnType<typeof v1BetaAi.live.connect>> | null = null;
    try {
      session = await v1BetaAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } },
          },
          systemInstruction:
            'You are OVERWATCH, the tactical field AI advisor for Voxel Fury survival FPS. Give concise, high-impact combat, killbox base defense, weapon timing, and biome survival guidance in English or Arabic matching the player.',
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ status: 'connected' }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== clientWs.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text }),
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text }),
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(
                JSON.stringify({
                  error: err instanceof Error ? err.message : 'Live session error',
                }),
              );
            }
          },
          onclose: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ status: 'closed' }));
            }
          },
        },
      });
    } catch (err) {
      const { message } = formatError(err);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const msg = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.text) {
          session.sendRealtimeInput({ text: msg.text });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // Ignore cleanup errors
      }
    });
  });

  // Mount Vite middleware in development, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Voxel Fury server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
