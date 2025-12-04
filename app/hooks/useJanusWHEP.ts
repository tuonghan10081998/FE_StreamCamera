// ═══════════════════════════════════════════════════════════════
// USE JANUS WHEP - TẦNG 2: REACT HOOK
// ═══════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, useRef } from 'react';
import { JanusWHEPService } from '../services/JanusWHEPService.js';

interface UseJanusWHEPReturn {
  streams: Map<string, MediaStream>;
  loading: boolean;
  error: string | null;
  startWatchCamera: (cameraId: string, streamId: number) => Promise<void>;
  stopWatchCamera: (cameraId: string) => Promise<void>;
  getStreamForCamera: (cameraId: string) => MediaStream | null;
}

export const useJanusWHEP = (): UseJanusWHEPReturn => {
  const [streams, setStreams] = useState<Map<string, MediaStream>>(new Map());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const streamIdsRef = useRef<Map<string, number>>(new Map());

  // ─────────────────────────────────────────────────────────────
  // CLEANUP khi unmount
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      console.log('🧹 [HOOK] Cleanup all WHEP streams');
      JanusWHEPService.destroy();
      streams.forEach((stream) => {
        stream.getTracks().forEach((track) => track.stop());
      });
    };
  }, []);

  // ─────────────────────────────────────────────────────────────
  // START WATCH
  // ─────────────────────────────────────────────────────────────
  const startWatchCamera = useCallback(
    async (cameraId: string, streamId: number): Promise<void> => {
      if (streams.has(cameraId)) {
        console.log(`✅ Camera ${cameraId} đã có stream`);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        console.log(`📹 [HOOK] Start watching ${cameraId} (streamId: ${streamId})`);

        const mediaStream = await JanusWHEPService.watchStream(cameraId, streamId);

        setStreams((prev) => {
          const newMap = new Map(prev);
          newMap.set(cameraId, mediaStream);
          return newMap;
        });

        streamIdsRef.current.set(cameraId, streamId);
        setLoading(false);
        console.log(`✅ [HOOK] Camera ${cameraId} stream READY`);
      } catch (err: any) {
        console.error(`❌ [HOOK] Error:`, err);
        setError(err.message || 'Không thể kết nối camera');
        setLoading(false);
      }
    },
    [streams]
  );

  // ─────────────────────────────────────────────────────────────
  // STOP WATCH
  // ─────────────────────────────────────────────────────────────
  const stopWatchCamera = useCallback(
    async (cameraId: string): Promise<void> => {
      const stream = streams.get(cameraId);

      if (stream) {
        stream.getTracks().forEach((track) => track.stop());

        setStreams((prev) => {
          const newMap = new Map(prev);
          newMap.delete(cameraId);
          return newMap;
        });
      }

      await JanusWHEPService.stopStream(cameraId);
      streamIdsRef.current.delete(cameraId);

      console.log(`🛑 [HOOK] Stopped ${cameraId}`);
    },
    [streams]
  );

  // ─────────────────────────────────────────────────────────────
  // GET STREAM
  // ─────────────────────────────────────────────────────────────
  const getStreamForCamera = useCallback(
    (cameraId: string): MediaStream | null => {
      return streams.get(cameraId) || null;
    },
    [streams]
  );

  return {
    streams,
    loading,
    error,
    startWatchCamera,
    stopWatchCamera,
    getStreamForCamera,
  };
};