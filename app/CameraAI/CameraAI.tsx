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
} from 'lucide-react';

// ✅ Import đường dẫn tương đối (tùy cấu trúc folder của bạn)
import { useZLMediaKitWebRTC } from '../hooks/useZLMediaKitWebRTC';

// ═══════════════════════════════════════════════════════════════
// INTERFACES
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
}

interface ZLMStreamInfo {
  app: string;
  stream: string;
  type: 'play' | 'push';
}

type LayoutType = 'grid-2x2' | 'grid-3x3' | 'grid-4x4' | 'grid-6x6' | 'list';

// ═══════════════════════════════════════════════════════════════
// CAMERA DISPLAY COMPONENT
// ═══════════════════════════════════════════════════════════════
interface CameraDisplayProps {
  camera: Camera;
  isFullscreen?: boolean;
  onFullscreen?: (camera: Camera) => void;
  onRemove?: (cameraId: string) => void;
  zlmStreams: Map<string, MediaStream>;
  zlmError: string | null;
  startPlayStream: (cameraId: string, streamInfo: ZLMStreamInfo) => Promise<void>;
  stopStream: (cameraId: string) => Promise<void>;
  getStreamForCamera: (cameraId: string) => MediaStream | null;
}

const CameraDisplay: React.FC<CameraDisplayProps> = ({
  camera,
  isFullscreen = false,
  onFullscreen,
  onRemove,
  zlmStreams,
  zlmError,
  startPlayStream,
  stopStream,
  getStreamForCamera,
}) => {
  const [videoLoaded, setVideoLoaded] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Setup ZLMediaKit stream
  useEffect(() => {
    const streamInfo: ZLMStreamInfo = {
      app: camera.zlmConfig.app,
      stream: camera.zlmConfig.stream,
      type: 'play',
    };

    console.log(`🎬 Starting ZLM stream for ${camera.id}`);
    startPlayStream(camera.id, streamInfo);

    return () => {
      console.log(`🛑 Cleanup ZLM stream for ${camera.id}`);
      stopStream(camera.id);
    };
  }, [camera.id, camera.zlmConfig.app, camera.zlmConfig.stream, startPlayStream, stopStream]);

  // Attach stream to video element
  useEffect(() => {
    if (!videoRef.current) return;

    const stream = getStreamForCamera(camera.id);
    if (stream && stream.getTracks().length > 0) {
      videoRef.current.srcObject = stream;
      console.log(`✅ Stream attached for ${camera.id}`);
      setVideoLoaded(true);
      setVideoError(false);
    }
  }, [camera.id, zlmStreams, getStreamForCamera]);

  const handleReconnect = () => {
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
      className={`relative bg-gray-900 rounded-lg overflow-hidden shadow-lg group ${
        isFullscreen ? 'h-full' : 'aspect-video'
      }`}
    >
      {/* Loading */}
      {!videoLoaded && !videoError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-800 z-10">
          <Loader className="w-8 h-8 text-blue-500 animate-spin" />
          <p className="text-xs text-gray-400 mt-2">Connecting...</p>
          <p className="text-xs text-gray-500 mt-1">
            {camera.zlmConfig.app}/{camera.zlmConfig.stream}
          </p>
        </div>
      )}

      {/* Error */}
      {videoError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-800 text-white z-10">
          <Camera className="w-12 h-12 text-gray-600 mb-2" />
          <p className="text-sm">Stream không khả dụng</p>
          {zlmError && <p className="text-xs text-red-400 mt-1">{zlmError}</p>}
          <p className="text-xs text-gray-500 mt-2">
            {camera.zlmConfig.app}/{camera.zlmConfig.stream}
          </p>
        </div>
      )}

      {/* Video Stream */}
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
        }}
        onError={() => {
          console.error(`❌ Video error for ${camera.id}`);
          setVideoError(true);
          setVideoLoaded(false);
        }}
      />

      {/* Overlay */}
      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all">
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/80 to-transparent p-3">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full animate-pulse bg-green-500"></div>
                <span className="text-white font-semibold text-sm">{camera.name}</span>
                <span className="bg-green-600 px-2 py-0.5 rounded text-xs font-bold">LIVE</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-300">
                <Video className="w-3 h-3" />
                <span>
                  {camera.zlmConfig.app}/{camera.zlmConfig.stream}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="absolute bottom-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          {!isFullscreen && onFullscreen && (
            <button
              onClick={() => onFullscreen(camera)}
              className="bg-green-600/90 hover:bg-green-700 text-white p-2 rounded-lg shadow-lg backdrop-blur-sm"
              title="Fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={handleReconnect}
            className="bg-blue-600/90 hover:bg-blue-700 text-white p-2 rounded-lg shadow-lg backdrop-blur-sm"
            title="Reconnect"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {onRemove && (
            <button
              onClick={() => onRemove(camera.id)}
              className="bg-red-600/90 hover:bg-red-700 text-white p-2 rounded-lg shadow-lg backdrop-blur-sm"
              title="Remove"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Stream info */}
        <div className="absolute bottom-2 left-2 flex items-center gap-2 bg-black/70 text-white px-2 py-1 rounded text-xs backdrop-blur-sm">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span>{camera.url}</span>
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
const CameraViewer: React.FC = () => {
  const {
    streams: zlmStreams,
    loading: zlmLoading,
    error: zlmError,
    startPlayStream,
    stopStream,
    getStreamForCamera,
    setServerConfig,
  } = useZLMediaKitWebRTC();

  const [cameras, setCameras] = useState<Camera[]>([]);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showServerConfig, setShowServerConfig] = useState<boolean>(false);
  const [fullscreenCamera, setFullscreenCamera] = useState<Camera | null>(null);
  const [layout, setLayout] = useState<LayoutType>('grid-4x4');

  // Server config
  const [serverHost, setServerHost] = useState<string>('localhost');
  const [serverPort, setServerPort] = useState<number>(8080);
  const [useHttps, setUseHttps] = useState<boolean>(false);

  // Add camera form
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
        return {
          app: pathParts[0],
          stream: pathParts[1],
        };
      }

      const match = url.match(/\/([^\/]+)\/([^\/\?]+)/);
      if (match) {
        return {
          app: match[1],
          stream: match[2],
        };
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
      zlmConfig: {
        app: finalApp,
        stream: finalStream,
      },
      url: streamUrl || `${finalApp}/${finalStream}`,
      addedAt: new Date().toISOString(),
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
      zlmConfig: {
        app: 'live',
        stream: 'test',
      },
      url: 'live/test',
      addedAt: new Date().toISOString(),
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-2xl p-4 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-500 to-blue-700 p-3 rounded-xl">
              <Camera className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-800">ZLMediaKit Camera Viewer</h1>
              <p className="text-sm text-gray-500">
                <span className="font-semibold text-blue-600">{cameras.length}</span> cameras • 
                <span className="font-semibold text-green-600">{zlmStreams.size}</span> streams
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowServerConfig(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-semibold transition-all"
            >
              <Settings className="w-4 h-4" />
              Server
            </button>

            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as LayoutType)}
              className="px-3 py-2 border-2 border-gray-300 rounded-lg font-semibold focus:outline-none focus:border-blue-500"
            >
              <option value="grid-2x2">2x2</option>
              <option value="grid-3x3">3x3</option>
              <option value="grid-4x4">4x4</option>
              <option value="grid-6x6">6x6</option>
              <option value="list">List</option>
            </select>

            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>

            <button
              onClick={addTestCamera}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold"
            >
              <Video className="w-4 h-4" />
              Test
            </button>

            {cameras.length > 0 && (
              <button
                onClick={removeAllCameras}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>
        </div>

        {zlmError && (
          <div className="mt-3 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            <strong>Error: </strong>
            <span>{zlmError}</span>
          </div>
        )}
      </div>

      {/* Camera Grid */}
      {cameras.length > 0 ? (
        <div className={`grid ${layoutStyles[layout]} gap-4 mb-4`}>
          {cameras.map((camera) => (
            <CameraDisplay
              key={camera.id}
              camera={camera}
              onFullscreen={setFullscreenCamera}
              onRemove={removeCamera}
              zlmStreams={zlmStreams}
              zlmError={zlmError}
              startPlayStream={startPlayStream}
              stopStream={stopStream}
              getStreamForCamera={getStreamForCamera}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-lg p-12 text-center">
          <Camera className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-800 mb-2">Chưa có camera</h3>
          <p className="text-gray-600 mb-4">Thêm camera để bắt đầu</p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => setShowServerConfig(true)}
              className="px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-semibold"
            >
              <Settings className="w-5 h-5 inline mr-2" />
              Config Server
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold"
            >
              <Plus className="w-5 h-5 inline mr-2" />
              Add Camera
            </button>
          </div>
        </div>
      )}

      {/* Add Camera Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold">Add Camera</h2>
              <button onClick={() => setShowAddModal(false)}>
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">Camera Name *</label>
                <input
                  type="text"
                  value={cameraName}
                  onChange={(e) => setCameraName(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  placeholder="Camera 1"
                />
              </div>

              <div className="border-t pt-4">
                <label className="block text-sm font-semibold mb-2">Option 1: URL</label>
                <input
                  type="text"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  placeholder="rtsp://192.168.1.100/live/camera1"
                />
              </div>

              <div className="text-center text-gray-500">- hoặc -</div>

              <div className="border-t pt-4">
                <label className="block text-sm font-semibold mb-2">Option 2: Manual</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">App</label>
                    <input
                      type="text"
                      value={streamApp}
                      onChange={(e) => setStreamApp(e.target.value)}
                      className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      placeholder="live"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Stream</label>
                    <input
                      type="text"
                      value={streamName}
                      onChange={(e) => setStreamName(e.target.value)}
                      className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                      placeholder="camera1"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-3 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={addCameraFromUrl}
                  className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Server Config Modal */}
      {showServerConfig && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold">Server Config</h2>
              <button onClick={() => setShowServerConfig(false)}>
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">Host</label>
                <input
                  type="text"
                  value={serverHost}
                  onChange={(e) => setServerHost(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">Port</label>
                <input
                  type="number"
                  value={serverPort}
                  onChange={(e) => setServerPort(parseInt(e.target.value))}
                  className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={useHttps}
                  onChange={(e) => setUseHttps(e.target.checked)}
                  className="w-4 h-4"
                />
                <label className="text-sm font-semibold">HTTPS</label>
              </div>

              <button
                onClick={applyServerConfig}
                className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Modal */}
      {fullscreenCamera && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <div className="bg-gray-900 p-4 flex items-center justify-between">
            <div>
              <h2 className="text-white text-xl font-bold">{fullscreenCamera.name}</h2>
              <p className="text-gray-400 text-sm">
                {fullscreenCamera.zlmConfig.app}/{fullscreenCamera.zlmConfig.stream}
              </p>
            </div>
            <button
              onClick={() => setFullscreenCamera(null)}
              className="text-white hover:text-red-500"
            >
              <X className="w-8 h-8" />
            </button>
          </div>
          <div className="flex-1 p-4">
            <CameraDisplay
              camera={fullscreenCamera}
              isFullscreen
              zlmStreams={zlmStreams}
              zlmError={zlmError}
              startPlayStream={startPlayStream}
              stopStream={stopStream}
              getStreamForCamera={getStreamForCamera}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraViewer;