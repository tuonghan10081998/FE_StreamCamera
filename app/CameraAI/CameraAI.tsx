import React, { useRef, useState, useEffect } from 'react';
import {
  Camera,
  Maximize2,
  X,
  Plus,
  Trash2,
  RefreshCw,
  Loader,
  Settings,
  Video,
  Wifi,
  WifiOff,
  Zap,
  Activity,
} from 'lucide-react';

// Mock hook for demonstration
const useZLMediaKitWebRTC = () => {
  const [streams] = useState(new Map<string, MediaStream>());
  const [error] = useState<string | null>(null);

  return {
    startPlayStream: async (id: string, info: any) => {
      console.log('Starting stream:', id, info);
      return Promise.resolve();
    },
    stopStream: (id: string) => {
      console.log('Stopping stream:', id);
    },
    getStreamForCamera: (id: string): MediaStream | null => {
      return streams.get(id) || null;
    },
    setServerConfig: (host: string, port: number, https: boolean) => {
      console.log('Server config:', host, port, https);
    },
    streams,
    error,
  };
};

// ═══════════════════════════════════════════════════════════════
// INTERFACES & TYPES
// ═══════════════════════════════════════════════════════════════
interface ZLMStreamConfig {
  app: string;
  stream: string;
}

interface Camera {
  id: string;
  name: string;
  zlmConfig: ZLMStreamConfig;
  url: string;
  addedAt: string;
  quality?: QualityMode;
}

interface ZLMStreamInfo {
  app: string;
  stream: string;
  type: 'play' | 'push';
}

type LayoutType = 'grid-2x2' | 'grid-3x3' | 'grid-4x4' | 'grid-6x6' | 'list';
type QualityMode = 'auto' | 'high' | 'medium' | 'low';
type ConnectionStatus = 'connecting' | 'connected' | 'error' | 'disconnected';

// ═══════════════════════════════════════════════════════════════
// CAMERA DISPLAY COMPONENT
// ═══════════════════════════════════════════════════════════════
interface CameraDisplayProps {
  camera: Camera;
  isFullscreen?: boolean;
  onFullscreen?: (camera: Camera) => void;
  onRemove?: (cameraId: string) => void;
  onReconnect?: (camera: Camera) => void;
}

const CameraDisplay: React.FC<CameraDisplayProps> = ({
  camera,
  isFullscreen = false,
  onFullscreen,
  onRemove,
  onReconnect,
}) => {
  const [videoLoaded, setVideoLoaded] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  const {
    startPlayStream,
    stopStream,
    getStreamForCamera,
    streams: zlmStreams,
    error: zlmError,
  } = useZLMediaKitWebRTC();

  const getQualityColor = (quality?: QualityMode): string => {
    switch (quality) {
      case 'high': return 'bg-green-600';
      case 'medium': return 'bg-yellow-600';
      case 'low': return 'bg-orange-600';
      default: return 'bg-blue-600';
    }
  };

  const getQualityLabel = (quality?: QualityMode): string => {
    switch (quality) {
      case 'high': return 'HD';
      case 'medium': return 'SD';
      case 'low': return 'LD';
      default: return 'AUTO';
    }
  };

  const getStatusIcon = () => {
    switch (connectionStatus) {
      case 'connected':
        return <Wifi className="w-3 h-3 text-green-400" />;
      case 'connecting':
        return <Activity className="w-3 h-3 text-yellow-400 animate-pulse" />;
      case 'error':
        return <WifiOff className="w-3 h-3 text-red-400" />;
      default:
        return <WifiOff className="w-3 h-3 text-gray-400" />;
    }
  };

  useEffect(() => {
    const streamInfo: ZLMStreamInfo = {
      app: camera.zlmConfig.app,
      stream: camera.zlmConfig.stream,
      type: 'play',
    };

    setConnectionStatus('connecting');
    setLoadProgress(0);

    const progressInterval = setInterval(() => {
      setLoadProgress(prev => {
        if (prev >= 90) return prev;
        return prev + 10;
      });
    }, 200);

    console.log(`🎬 Starting ZLM stream for ${camera.id}`);
    startPlayStream(camera.id, streamInfo)
      .then(() => {
        clearInterval(progressInterval);
        setLoadProgress(100);
      })
      .catch((err) => {
        clearInterval(progressInterval);
        setConnectionStatus('error');
        console.error('Stream start error:', err);
      });

    return () => {
      clearInterval(progressInterval);
      console.log(`🛑 Cleanup ZLM stream for ${camera.id}`);
      stopStream(camera.id);
    };
  }, [camera.id, camera.zlmConfig.app, camera.zlmConfig.stream]);

  useEffect(() => {
    if (!videoRef.current) return;

    const stream = getStreamForCamera(camera.id);
    if (stream && stream.getTracks().length > 0) {
      videoRef.current.srcObject = stream;
      console.log(`✅ Stream attached for ${camera.id}`);
      setVideoLoaded(true);
      setVideoError(false);
      setConnectionStatus('connected');
    }
  }, [camera.id, zlmStreams]);

  const handleReconnect = () => {
    setConnectionStatus('connecting');
    setVideoError(false);
    setVideoLoaded(false);
    stopStream(camera.id);
    setTimeout(() => {
      startPlayStream(camera.id, {
        app: camera.zlmConfig.app,
        stream: camera.zlmConfig.stream,
        type: 'play',
      });
    }, 500);
  };

  return (
    <div
      className={`relative bg-white rounded-xl overflow-hidden shadow-lg group border-2 border-gray-200 hover:border-blue-400 transition-all duration-300 ${
        isFullscreen ? 'h-full' : 'aspect-video'
      }`}
    >
      {!videoLoaded && !videoError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 z-10">
          <div className="relative">
            <Loader className="w-12 h-12 text-blue-600 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Zap className="w-6 h-6 text-blue-500 animate-pulse" />
            </div>
          </div>
          <p className="text-sm text-gray-700 mt-4 font-semibold">Đang kết nối...</p>
          <p className="text-xs text-gray-500 mt-1">
            {camera.zlmConfig.app}/{camera.zlmConfig.stream}
          </p>
          <div className="w-48 h-2 bg-gray-200 rounded-full mt-4 overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-300 rounded-full"
              style={{ width: `${loadProgress}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 mt-2">{loadProgress}%</p>
        </div>
      )}

      {videoError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-red-50 to-gray-50 text-gray-900 z-10">
          <div className="bg-red-100 rounded-full p-6 mb-4 border-2 border-red-300">
            <Camera className="w-16 h-16 text-red-600" />
          </div>
          <p className="text-lg font-bold mb-1">Kết nối thất bại</p>
          <p className="text-sm text-gray-600 mb-2">Stream không khả dụng</p>
          {zlmError && (
            <p className="text-xs text-red-700 bg-red-100 px-3 py-1 rounded mb-3 max-w-xs text-center">
              {zlmError}
            </p>
          )}
          <p className="text-xs text-gray-500 mb-4">
            {camera.zlmConfig.app}/{camera.zlmConfig.stream}
          </p>
          <button
            onClick={handleReconnect}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-all"
          >
            <RefreshCw className="w-4 h-4" />
            Thử lại
          </button>
        </div>
      )}

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="w-full h-full object-contain bg-black"
        onLoadedMetadata={() => {
          console.log(`✅ Video loaded for ${camera.id}`);
          setVideoLoaded(true);
          setVideoError(false);
          setConnectionStatus('connected');
        }}
        onError={(e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
          console.error(`❌ Video error for ${camera.id}:`, e);
          setVideoError(true);
          setVideoLoaded(false);
          setConnectionStatus('error');
        }}
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/70 opacity-0 group-hover:opacity-100 transition-all duration-300">
        <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/90 via-black/70 to-transparent p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-3 h-3 rounded-full animate-pulse ${
                  connectionStatus === 'connected' ? 'bg-green-500' :
                  connectionStatus === 'connecting' ? 'bg-yellow-500' :
                  'bg-red-500'
                }`}></div>
                <span className="text-white font-bold text-base">{camera.name}</span>
                <span className="bg-green-600 px-2 py-1 rounded-md text-xs font-bold text-white shadow-lg">
                  LIVE
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-200">
                <div className="flex items-center gap-1 bg-black/40 px-2 py-1 rounded">
                  <Video className="w-3 h-3" />
                  <span>{camera.zlmConfig.app}/{camera.zlmConfig.stream}</span>
                </div>
                <div className="flex items-center gap-1 bg-black/40 px-2 py-1 rounded">
                  {getStatusIcon()}
                  <span className="capitalize">{connectionStatus}</span>
                </div>
              </div>
            </div>
            <div className={`${getQualityColor(camera.quality)} px-3 py-1 rounded-lg text-xs font-bold text-white shadow-lg`}>
              {getQualityLabel(camera.quality)}
            </div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/70 to-transparent p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 bg-black/60 text-white px-3 py-2 rounded-lg text-xs backdrop-blur-sm border border-white/10">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="font-mono">{camera.url}</span>
            </div>

            <div className="flex gap-2">
              {!isFullscreen && onFullscreen && (
                <button
                  onClick={() => onFullscreen(camera)}
                  className="group/btn bg-green-600 hover:bg-green-700 text-white p-3 rounded-xl shadow-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
                  title="Phóng to"
                >
                  <Maximize2 className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                </button>
              )}
              <button
                onClick={handleReconnect}
                className="group/btn bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-xl shadow-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
                title="Kết nối lại"
              >
                <RefreshCw className="w-4 h-4 group-hover/btn:rotate-180 transition-transform duration-500" />
              </button>
              {onRemove && (
                <button
                  onClick={() => onRemove(camera.id)}
                  className="group/btn bg-red-600 hover:bg-red-700 text-white p-3 rounded-xl shadow-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
                  title="Xóa camera"
                >
                  <Trash2 className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
const CameraViewer: React.FC = () => {
  const { setServerConfig, streams: zlmStreams, error: zlmError } = useZLMediaKitWebRTC();

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showServerConfig, setShowServerConfig] = useState<boolean>(false);
  const [fullscreenCamera, setFullscreenCamera] = useState<Camera | null>(null);
  const [layout, setLayout] = useState<LayoutType>('grid-4x4');
  const [qualityMode, setQualityMode] = useState<QualityMode>('auto');

  const [serverHost, setServerHost] = useState<string>('localhost');
  const [serverPort, setServerPort] = useState<number>(8080);
  const [useHttps, setUseHttps] = useState<boolean>(false);

  const [cameraName, setCameraName] = useState<string>('');
  const [streamUrl, setStreamUrl] = useState<string>('');
  const [streamApp, setStreamApp] = useState<string>('live');
  const [streamName, setStreamName] = useState<string>('');

  const layoutStyles: Record<LayoutType, string> = {
    'grid-2x2': 'grid-cols-2 grid-rows-2',
    'grid-3x3': 'grid-cols-3 grid-rows-3',
    'grid-4x4': 'grid-cols-4 grid-rows-4',
    'grid-6x6': 'grid-cols-6 grid-rows-6',
    list: 'grid-cols-1',
  };

  const parseStreamUrl = (url: string): { app: string; stream: string } | null => {
    try {
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('/').filter((p) => p);
      if (pathParts.length >= 2) {
        return { app: pathParts[0], stream: pathParts[1] };
      }
      const match = url.match(/\/([^\/]+)\/([^\/\?]+)/);
      if (match) {
        return { app: match[1], stream: match[2] };
      }
    } catch (e) {
      console.error('Error parsing URL:', e);
    }
    return null;
  };

  const applyServerConfig = () => {
    setServerConfig(serverHost, serverPort, useHttps);
    setShowServerConfig(false);
  };

  const addCameraFromUrl = () => {
    if (!cameraName.trim()) {
      alert('Vui lòng nhập tên camera');
      return;
    }

    let finalApp = streamApp;
    let finalStream = streamName;

    if (streamUrl.trim()) {
      const parsed = parseStreamUrl(streamUrl);
      if (parsed) {
        finalApp = parsed.app;
        finalStream = parsed.stream;
      }
    }

    if (!finalApp || !finalStream) {
      alert('Vui lòng nhập đầy đủ thông tin stream');
      return;
    }

    const newCamera: Camera = {
      id: `cam-${Date.now()}`,
      name: cameraName,
      zlmConfig: { app: finalApp, stream: finalStream },
      url: streamUrl || `${finalApp}/${finalStream}`,
      addedAt: new Date().toISOString(),
      quality: qualityMode,
    };

    setCameras((prev) => [...prev, newCamera]);
    setCameraName('');
    setStreamUrl('');
    setStreamApp('live');
    setStreamName('');
    setShowAddModal(false);
  };

  const addTestCamera = () => {
    const testCam: Camera = {
      id: `test-${Date.now()}`,
      name: 'Test Camera',
      zlmConfig: { app: 'live', stream: 'test' },
      url: 'live/test',
      addedAt: new Date().toISOString(),
      quality: qualityMode,
    };
    setCameras((prev) => [...prev, testCam]);
  };

  const removeCamera = (cameraId: string) => {
    setCameras((prev) => prev.filter((cam) => cam.id !== cameraId));
  };

  const removeAllCameras = () => {
    if (window.confirm('Xóa tất cả cameras?')) {
      setCameras([]);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-100/30 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-gray-100/40 rounded-full blur-3xl"></div>
      </div>

      <div className="relative bg-white rounded-2xl shadow-lg p-6 mb-6 border border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-blue-600 p-4 rounded-2xl shadow-md">
              <Camera className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">ZLMediaKit Camera Viewer</h1>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-sm text-gray-600">
                  <span className="font-semibold text-blue-600">{cameras.length}</span> cameras
                </p>
                <span className="text-gray-300">•</span>
                <p className="text-sm text-gray-600">
                  <span className="font-semibold text-green-600">{zlmStreams.size}</span> streams
                </p>
                <span className="text-gray-300">•</span>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-xs text-green-600 font-semibold">ONLINE</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowServerConfig(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-all shadow-sm hover:shadow-md"
            >
              <Settings className="w-4 h-4" />
              Server
            </button>

            <select
              value={qualityMode}
              onChange={(e) => setQualityMode(e.target.value as QualityMode)}
              className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm cursor-pointer"
            >
              <option value="auto">⚡ Auto</option>
              <option value="high">🎬 High</option>
              <option value="medium">📹 Medium</option>
              <option value="low">📱 Low</option>
            </select>

            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as LayoutType)}
              className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm cursor-pointer"
            >
              <option value="grid-2x2">2×2</option>
              <option value="grid-3x3">3×3</option>
              <option value="grid-4x4">4×4</option>
              <option value="grid-6x6">6×6</option>
              <option value="list">List</option>
            </select>

            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold transition-all shadow-md hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              Add Camera
            </button>

            <button
              onClick={addTestCamera}
              className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-all shadow-md hover:shadow-lg"
            >
              <Video className="w-4 h-4" />
              Test
            </button>

            {cameras.length > 0 && (
              <button
                onClick={removeAllCameras}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-all shadow-md hover:shadow-lg"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>
        </div>

        {zlmError && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl">
            <strong className="font-bold">⚠️ Error: </strong>
            <span>{zlmError}</span>
          </div>
        )}
      </div>

      {cameras.length > 0 ? (
        <div className={`relative grid ${layoutStyles[layout]} gap-6`}>
          {cameras.map((camera) => (
            <CameraDisplay
              key={camera.id}
              camera={camera}
              onFullscreen={setFullscreenCamera}
              onRemove={removeCamera}
            />
          ))}
        </div>
      ) : (
        <div className="relative bg-white rounded-2xl shadow-lg p-16 text-center border border-gray-200">
          <div className="bg-blue-50 rounded-full w-32 h-32 flex items-center justify-center mx-auto mb-6 border-4 border-blue-100">
            <Camera className="w-16 h-16 text-blue-600" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900 mb-3">Chưa có camera nào</h3>
          <p className="text-gray-600 mb-8 max-w-md mx-auto">
            Cấu hình server ZLMediaKit và thêm camera để bắt đầu
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => setShowServerConfig(true)}
              className="px-8 py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-all shadow-md hover:shadow-lg"
            >
              <Settings className="w-5 h-5 inline mr-2" />
              Configure Server
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold transition-all shadow-md hover:shadow-lg"
            >
              <Plus className="w-5 h-5 inline mr-2" />
              Add Camera
            </button>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-8 border border-gray-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Add Camera</h2>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-700">Camera Name *</label>
                <input
                  type="text"
                  value={cameraName}
                  onChange={(e) => setCameraName(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  placeholder="Camera Cổng 1"
                />
              </div>

              <div className="border-t border-gray-200 pt-5">
                <label className="block text-sm font-semibold mb-2 text-gray-700">Option 1: Paste URL</label>
                <input
                  type="text"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  placeholder="rtsp://192.168.1.100/live/camera1"
                />
              </div>

              <div className="text-center text-gray-400 text-sm font-semibold">- hoặc -</div>

              <div className="border-t border-gray-200 pt-5">
                <label className="block text-sm font-semibold mb-2 text-gray-700">Option 2: Manual Input</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">App</label>
                    <input
                      type="text"
                      value={streamApp}
                      onChange={(e) => setStreamApp(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-gray-900"
                      placeholder="live"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Stream</label>
                    <input
                      type="text"
                      value={streamName}
                      onChange={(e) => setStreamName(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-gray-900"
                      placeholder="camera1"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={addCameraFromUrl}
                  className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold"
                >
                  Add Camera
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showServerConfig && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border border-gray-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Server Config</h2>
              <button onClick={() => setShowServerConfig(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-700">Host</label>
                <input
                  type="text"
                  value={serverHost}
                  onChange={(e) => setServerHost(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                  placeholder="localhost"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-700">Port</label>
                <input
                  type="number"
                  value={serverPort}
                  onChange={(e) => setServerPort(parseInt(e.target.value))}
                  className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                  placeholder="8080"
                />
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={useHttps}
                  onChange={(e) => setUseHttps(e.target.checked)}
                  className="w-5 h-5 rounded accent-blue-600"
                />
                <label className="text-sm font-semibold text-gray-700">Use HTTPS</label>
              </div>

              <button
                onClick={applyServerConfig}
                className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {fullscreenCamera && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <div className="bg-gray-900 p-6 flex items-center justify-between">
            <h2 className="text-white text-2xl font-bold">{fullscreenCamera.name}</h2>
            <button onClick={() => setFullscreenCamera(null)} className="text-white hover:text-red-500">
              <X className="w-8 h-8" />
            </button>
          </div>
          <div className="flex-1 p-6 bg-black">
            <CameraDisplay camera={fullscreenCamera} isFullscreen />
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraViewer;