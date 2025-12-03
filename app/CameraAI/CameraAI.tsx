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

// Import hook thật
import { useZLMediaKitWebRTC } from '../hooks/useZLMediaKitWebRTC';
import '../CameraAI/cameraAI.css'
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

  // Quality badge color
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

  // Connection status icon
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

  // Setup ZLMediaKit stream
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

  // Attach stream to video element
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
      className={`relative bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-xl overflow-hidden shadow-2xl group border-2 border-gray-700 hover:border-blue-500 transition-all duration-300 ${
        isFullscreen ? 'h-full' : 'aspect-video'
      }`}
    >
      {/* Loading Overlay */}
      {!videoLoaded && !videoError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800 z-10">
          <div className="relative">
            <Loader className="w-12 h-12 text-blue-500 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Zap className="w-6 h-6 text-blue-400 animate-pulse" />
            </div>
          </div>
          <p className="text-sm text-gray-300 mt-4 font-semibold">Đang kết nối...</p>
          <p className="text-xs text-gray-500 mt-1">
            {camera.zlmConfig.app}/{camera.zlmConfig.stream}
          </p>
          
          {/* Progress Bar */}
          <div className="w-48 h-2 bg-gray-700 rounded-full mt-4 overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-300 rounded-full"
              style={{ width: `${loadProgress}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">{loadProgress}%</p>
        </div>
      )}

      {/* Error Overlay */}
      {videoError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-red-900/50 to-gray-900 text-white z-10 backdrop-blur-sm">
          <div className="bg-red-600/20 rounded-full p-6 mb-4 border-2 border-red-500">
            <Camera className="w-16 h-16 text-red-400" />
          </div>
          <p className="text-lg font-bold mb-1">Kết nối thất bại</p>
          <p className="text-sm text-gray-300 mb-2">Stream không khả dụng</p>
          {zlmError && (
            <p className="text-xs text-red-300 bg-red-900/30 px-3 py-1 rounded mb-3 max-w-xs text-center">
              {zlmError}
            </p>
          )}
          <p className="text-xs text-gray-400 mb-4">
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
          setConnectionStatus('connected');
        }}
        onError={(e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
          console.error(`❌ Video error for ${camera.id}:`, e);
          setVideoError(true);
          setVideoLoaded(false);
          setConnectionStatus('error');
        }}
      />

      {/* Overlay Controls */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/60 opacity-0 group-hover:opacity-100 transition-all duration-300">
        {/* Top Bar - Camera Info */}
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
              <div className="flex items-center gap-3 text-xs text-gray-300">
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
            
            {/* Quality Badge */}
            <div className={`${getQualityColor(camera.quality)} px-3 py-1 rounded-lg text-xs font-bold text-white shadow-lg`}>
              {getQualityLabel(camera.quality)}
            </div>
          </div>
        </div>

        {/* Bottom Bar - Controls */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/70 to-transparent p-4">
          <div className="flex items-center justify-between">
            {/* Stream URL Info */}
            <div className="flex items-center gap-2 bg-black/60 text-white px-3 py-2 rounded-lg text-xs backdrop-blur-sm border border-white/10">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="font-mono">{camera.url}</span>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              {!isFullscreen && onFullscreen && (
                <button
                  onClick={() => onFullscreen(camera)}
                  className="group/btn bg-gradient-to-r from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white p-3 rounded-xl shadow-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
                  title="Phóng to"
                >
                  <Maximize2 className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                </button>
              )}
              <button
                onClick={handleReconnect}
                className="group/btn bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white p-3 rounded-xl shadow-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
                title="Kết nối lại"
              >
                <RefreshCw className="w-4 h-4 group-hover/btn:rotate-180 transition-transform duration-500" />
              </button>
             
                <button
                  onClick={() => onRemove(camera.id)}
                  className="group/btn bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white p-3 rounded-xl shadow-lg backdrop-blur-sm transition-all duration-300 hover:scale-110"
                  title="Xóa camera"
                >
                  <Trash2 className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                </button>
             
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
      alert('Vui lòng nhập đầy đủ thông tin stream (app/stream) hoặc URL hợp lệ');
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
      zlmConfig: {
        app: 'live',
        stream: 'test',
      },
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
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-950 p-6">
      {/* Animated Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
      </div>

      {/* Header */}
      <div className="relative bg-gradient-to-r from-slate-800/90 via-slate-900/90 to-slate-800/90 backdrop-blur-xl rounded-2xl shadow-2xl p-6 mb-6 border border-slate-700/50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-br from-blue-500 to-purple-600 p-4 rounded-2xl shadow-lg">
              <Camera className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                ZLMediaKit Camera Viewer
              </h1>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-sm text-gray-400">
                  <span className="font-semibold text-blue-400">{cameras.length}</span> cameras
                </p>
                <span className="text-gray-600">•</span>
                <p className="text-sm text-gray-400">
                  <span className="font-semibold text-green-400">{zlmStreams.size}</span> streams
                </p>
                <span className="text-gray-600">•</span>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-xs text-green-400 font-semibold">ONLINE</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Server Config */}
            <button
              onClick={() => setShowServerConfig(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-gray-700 to-gray-800 hover:from-gray-600 hover:to-gray-700 text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl hover:scale-105"
            >
              <Settings className="w-4 h-4" />
              Server
            </button>

            {/* Quality Mode */}
            <select
              value={qualityMode}
              onChange={(e) => setQualityMode(e.target.value as QualityMode)}
              className="px-4 py-2.5 bg-gradient-to-r from-purple-700 to-purple-800 hover:from-purple-600 hover:to-purple-700 text-white rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all shadow-lg cursor-pointer"
            >
              <option value="auto">⚡ Auto</option>
              <option value="high">🎬 High</option>
              <option value="medium">📹 Medium</option>
              <option value="low">📱 Low</option>
            </select>

            {/* Layout */}
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as LayoutType)}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-700 to-blue-800 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-lg cursor-pointer"
            >
              <option value="grid-2x2">2×2</option>
              <option value="grid-3x3">3×3</option>
              <option value="grid-4x4">4×4</option>
              <option value="grid-6x6">6×6</option>
              <option value="list">List</option>
            </select>

            {/* Add Camera */}
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl hover:scale-105"
            >
              <Plus className="w-4 h-4" />
              Add Camera
            </button>

            {/* Test Camera */}
            <button
              onClick={addTestCamera}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl hover:scale-105"
            >
              <Video className="w-4 h-4" />
              Test
            </button>

            {/* Clear All */}
            {cameras.length > 0 && (
              <button
                onClick={removeAllCameras}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl hover:scale-105"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Error Display */}
        {zlmError && (
          <div className="mt-4 bg-gradient-to-r from-red-900/50 to-red-800/50 border border-red-500/50 text-red-100 px-4 py-3 rounded-xl backdrop-blur-sm">
            <strong className="font-bold">⚠️ Error: </strong>
            <span>{zlmError}</span>
          </div>
        )}
      </div>

      {/* Camera Grid */}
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
        <div className="relative bg-gradient-to-br from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl shadow-2xl p-16 text-center border border-slate-700/50">
          <div className="bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-full w-32 h-32 flex items-center justify-center mx-auto mb-6 border-4 border-blue-500/30">
            <Camera className="w-16 h-16 text-blue-400" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-3">Chưa có camera nào</h3>
          <p className="text-gray-400 mb-8 max-w-md mx-auto">
            Cấu hình server ZLMediaKit và thêm camera từ URL hoặc app/stream để bắt đầu
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => setShowServerConfig(true)}
              className="px-8 py-4 bg-gradient-to-r from-gray-700 to-gray-800 hover:from-gray-600 hover:to-gray-700 text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl hover:scale-105"
            >
              <Settings className="w-5 h-5 inline mr-2" />
              Configure Server
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white rounded-xl font-semibold transition-all shadow-lg hover:shadow-xl hover:scale-105"
            >
              <Plus className="w-5 h-5 inline mr-2" />
              Add Camera
            </button>
          </div>
        </div>
      )}

      {/* Add Camera Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-2xl max-w-lg w-full p-8 border border-slate-700">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">Add Camera</h2>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-300">Camera Name *</label>
                <input
                  type="text"
                  value={cameraName}
                  onChange={(e) => setCameraName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-700/50 border-2 border-slate-600 rounded-xl focus:outline-none focus:border-blue-500 text-white placeholder-gray-500 transition-all"
                  placeholder="Camera Cổng 1"
                />
              </div>

              <div className="border-t border-slate-700 pt-5">
                <label className="block text-sm font-semibold mb-2 text-gray-300">Option 1: Paste URL</label>
                <input
                  type="text"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-700/50 border-2 border-slate-600 rounded-xl focus:outline-none focus:border-blue-500 text-white placeholder-gray-500 transition-all"
                  placeholder="rtsp://192.168.1.100/live/camera1"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Format: rtsp://host/app/stream hoặc http://host/app/stream
                </p>
              </div>

              <div className="text-center text-gray-500 text-sm font-semibold">- hoặc -</div>

              <div className="border-t border-slate-700 pt-5">
                <label className="block text-sm font-semibold mb-2 text-gray-300">Option 2: Manual Input</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">App</label>
                    <input
                      type="text"
                      value={streamApp}
                      onChange={(e) => setStreamApp(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-700/50 border-2 border-slate-600 rounded-lg focus:outline-none focus:border-blue-500 text-white placeholder-gray-500"
                      placeholder="live"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Stream</label>
                    <input
                      type="text"
                      value={streamName}
                      onChange={(e) => setStreamName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-700/50 border-2 border-slate-600 rounded-lg focus:outline-none focus:border-blue-500 text-white placeholder-gray-500"
                      placeholder="camera1"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-semibold transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={addCameraFromUrl}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white rounded-xl font-semibold transition-all shadow-lg"
                >
                  Add Camera
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Server Config Modal */}
      {showServerConfig && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-8 border border-slate-700">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">ZLMediaKit Server</h2>
              <button 
                onClick={() => setShowServerConfig(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-300">Host</label>
                <input
                  type="text"
                  value={serverHost}
                  onChange={(e) => setServerHost(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-700/50 border-2 border-slate-600 rounded-xl focus:outline-none focus:border-blue-500 text-white placeholder-gray-500"
                  placeholder="localhost"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-300">HTTP Port</label>
                <input
                  type="number"
                  value={serverPort}
                  onChange={(e) => setServerPort(parseInt(e.target.value))}
                  className="w-full px-4 py-3 bg-slate-700/50 border-2 border-slate-600 rounded-xl focus:outline-none focus:border-blue-500 text-white placeholder-gray-500"
                  placeholder="8080"
                />
              </div>

              <div className="flex items-center gap-3 p-4 bg-slate-700/30 rounded-xl">
                <input
                  type="checkbox"
                  checked={useHttps}
                  onChange={(e) => setUseHttps(e.target.checked)}
                  className="w-5 h-5 rounded accent-blue-600"
                />
                <label className="text-sm font-semibold text-gray-300">Use HTTPS</label>
              </div>

              <div className="bg-blue-900/30 border border-blue-500/30 rounded-xl p-4">
                <p className="text-xs text-blue-200">
                  <strong className="block mb-1">API Endpoint:</strong>
                  <code className="text-blue-300 break-all">
                    {useHttps ? 'https' : 'http'}://{serverHost}:{serverPort}/index/api/webrtc
                  </code>
                </p>
              </div>

              <button
                onClick={applyServerConfig}
                className="w-full px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white rounded-xl font-semibold transition-all shadow-lg"
              >
                Apply Configuration
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Modal */}
      {fullscreenCamera && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 flex items-center justify-between border-b border-slate-700">
            <div>
              <h2 className="text-white text-2xl font-bold">{fullscreenCamera.name}</h2>
              <p className="text-gray-400 text-sm mt-1">
                {fullscreenCamera.zlmConfig.app}/{fullscreenCamera.zlmConfig.stream}
              </p>
            </div>
            <button
              onClick={() => setFullscreenCamera(null)}
              className="text-white hover:text-red-500 transition-colors bg-slate-800 hover:bg-slate-700 p-3 rounded-xl"
            >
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