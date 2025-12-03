// app/hooks/useZLMediaKitWebRTC.ts

import { useState, useEffect, useCallback, useRef } from 'react';
import { ZLMediaKitWebRTCService } from '../services/ZLMediaKitWebRTCService'; // ✅ Bỏ .js

interface ZLMStreamInfo {
  app: string;
  stream: string;
  type: 'play' | 'push';
}

interface UseZLMediaKitWebRTCReturn {
  streams: Map<string, MediaStream>;
  loading: boolean;
  error: string | null;
  startPlayStream: (cameraId: string, streamInfo: ZLMStreamInfo) => Promise<void>;
  startPushStream: (cameraId: string, streamInfo: ZLMStreamInfo, localStream: MediaStream) => Promise<void>;
  stopStream: (cameraId: string) => Promise<void>;
  getStreamForCamera: (cameraId: string) => MediaStream | null;
  getAvailableStreams: () => Promise<any[]>;
  setServerConfig: (host: string, port: number, useHttps?: boolean) => void;
}

export const useZLMediaKitWebRTC = (): UseZLMediaKitWebRTCReturn => {
  const [streams, setStreams] = useState<Map<string, MediaStream>>(new Map());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const streamInfosRef = useRef<Map<string, ZLMStreamInfo>>(new Map());

  // Cleanup khi unmount
  useEffect(() => {
    return () => {
      console.log('🧹 [HOOK] Cleanup all ZLMediaKit streams');
      ZLMediaKitWebRTCService.destroy();
      streams.forEach((stream) => {
        stream.getTracks().forEach((track) => track.stop());
      });
    };
  }, []);

  // SET SERVER CONFIG
  const setServerConfig = useCallback(
    (host: string, port: number, useHttps: boolean = false): void => {
      ZLMediaKitWebRTCService.setConfig({ host, port, useHttps });
      console.log(`⚙️ [HOOK] ZLMediaKit config updated: ${host}:${port}`);
    },
    []
  );

  // START PLAY STREAM
  const startPlayStream = useCallback(
    async (cameraId: string, streamInfo: ZLMStreamInfo): Promise<void> => {
      if (streams.has(cameraId)) {
        console.log(`✅ Camera ${cameraId} đã có stream`);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        console.log(`📹 [HOOK] Start playing ${cameraId} (${streamInfo.app}/${streamInfo.stream})`);

        const mediaStream = await ZLMediaKitWebRTCService.playStream(cameraId, streamInfo);

        setStreams((prev) => {
          const newMap = new Map(prev);
          newMap.set(cameraId, mediaStream);
          return newMap;
        });

        streamInfosRef.current.set(cameraId, streamInfo);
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

  // START PUSH STREAM
  const startPushStream = useCallback(
    async (
      cameraId: string,
      streamInfo: ZLMStreamInfo,
      localStream: MediaStream
    ): Promise<void> => {
      try {
        setLoading(true);
        setError(null);
        console.log(`📤 [HOOK] Start pushing ${cameraId} (${streamInfo.app}/${streamInfo.stream})`);

        await ZLMediaKitWebRTCService.pushStream(cameraId, streamInfo, localStream);

        streamInfosRef.current.set(cameraId, streamInfo);
        setLoading(false);
        console.log(`✅ [HOOK] Camera ${cameraId} push started`);
      } catch (err: any) {
        console.error(`❌ [HOOK] Push error:`, err);
        setError(err.message || 'Không thể push stream');
        setLoading(false);
      }
    },
    []
  );

  // STOP STREAM
  const stopStream = useCallback(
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

      await ZLMediaKitWebRTCService.stopStream(cameraId);
      streamInfosRef.current.delete(cameraId);

      console.log(`🛑 [HOOK] Stopped ${cameraId}`);
    },
    [streams]
  );

  // GET STREAM
  const getStreamForCamera = useCallback(
    (cameraId: string): MediaStream | null => {
      return streams.get(cameraId) || null;
    },
    [streams]
  );

  // GET AVAILABLE STREAMS from server
  const getAvailableStreams = useCallback(async (): Promise<any[]> => {
    try {
      return await ZLMediaKitWebRTCService.getStreamList();
    } catch (err) {
      console.error('❌ [HOOK] Error getting stream list:', err);
      return [];
    }
  }, []);

  return {
    streams,
    loading,
    error,
    startPlayStream,
    startPushStream,
    stopStream,
    getStreamForCamera,
    getAvailableStreams,
    setServerConfig,
  };
};