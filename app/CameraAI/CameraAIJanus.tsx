// app/CameraAI/TrafficCameraViewer.tsx

import React, { useRef, useState, useEffect } from 'react';
import {
  Camera,
  Maximize2,
  X,
  Plus,
  Trash2,
  RefreshCw,
  MapPin,
  Search,
  Loader,
  Info,
  Wifi,
} from 'lucide-react';
import { useJanusWHEP } from '../hooks/useJanusWHEP';

// ═══════════════════════════════════════════════════════════════
// INTERFACES
// ═══════════════════════════════════════════════════════════════
interface CameraLocation {
  roadway: string;
  direction: string;
  lat: number;
  lon: number;
}

interface TrafficCamera {
  id: string;
  name: string;
  imageUrl: string;
  originalUrl?: string;
  location: CameraLocation;
  region: string;
  lastUpdate?: string;
  quality?: 'high' | 'medium' | 'low';
  isActive?: boolean;
  
  // ── WHEP/WHIP FIELDS ──
  streamId?: number;      // Stream ID trên Janus Server
  useWebRTC?: boolean;    // true = dùng WHEP, false = dùng ảnh tĩnh
}

type LayoutType = 'grid-2x2' | 'grid-3x3' | 'grid-4x4' | 'grid-6x6' | 'list';
type QualityMode = 'auto' | 'high' | 'medium' | 'low';

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
const TrafficCameraViewer: React.FC = () => {
  // ─────────────────────────────────────────────────────────────
  // JANUS WHEP HOOK
  // ─────────────────────────────────────────────────────────────
  const {
    streams: janusStreams,
    loading: janusLoading,
    error: janusError,
    startWatchCamera,
    stopWatchCamera,
    getStreamForCamera,
  } = useJanusWHEP();

  // ─────────────────────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────────────────────
  const [cameras, setCameras] = useState<TrafficCamera[]>([]);
  const [wsdotCameras, setWsdotCameras] = useState<TrafficCamera[]>([]);
  const [filteredCameras, setFilteredCameras] = useState<TrafficCamera[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [layout, setLayout] = useState<LayoutType>('grid-4x4');
  const [fullscreenCamera, setFullscreenCamera] = useState<TrafficCamera | null>(null);
  const [showWsdotPicker, setShowWsdotPicker] = useState<boolean>(false);
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [refreshInterval] = useState<number>(30000);
  const [qualityMode, setQualityMode] = useState<QualityMode>('auto');

  // ─────────────────────────────────────────────────────────────
  // LAYOUT STYLES
  // ─────────────────────────────────────────────────────────────
  const layoutStyles: Record<LayoutType, string> = {
    'grid-2x2': 'grid-cols-2 grid-rows-2',
    'grid-3x3': 'grid-cols-3 grid-rows-3',
    'grid-4x4': 'grid-cols-4 grid-rows-4',
    'grid-6x6': 'grid-cols-6 grid-rows-6',
    list: 'grid-cols-1',
  };

  // ─────────────────────────────────────────────────────────────
  // AUTO QUALITY
  // ─────────────────────────────────────────────────────────────
  const getOptimalQuality = (): 'high' | 'medium' | 'low' => {
    if (qualityMode !== 'auto') return qualityMode;

    const count = cameras.length;
    if (count <= 4) return 'high';
    if (count <= 9) return 'medium';
    return 'low';
  };

  // ─────────────────────────────────────────────────────────────
  // LOAD WSDOT CAMERAS
  // ─────────────────────────────────────────────────────────────
  const loadWSDOTCameras = async (): Promise<void> => {
    setLoading(true);
    try {
      const response = await fetch(
        'https://wsdot.wa.gov/traffic/api/HighwayCameras/HighwayCamerasREST.svc/GetCamerasAsJson'
      );

      if (!response.ok) throw new Error('API error');

      const data = await response.json();

      const parsedCameras: TrafficCamera[] = data.map((cam: any) => {
        let imageUrl = '';
        if (cam.ImageURL) imageUrl = cam.ImageURL;
        else if (cam.CameraLocation?.ImageURL) imageUrl = cam.CameraLocation.ImageURL;
        else if (cam.Cameras?.length > 0) imageUrl = cam.Cameras[0].ImageURL || '';

        return {
          id: cam.CameraID || cam.Id || `cam-${Math.random()}`,
          name: cam.Title || cam.Description || cam.CameraName || 'Unknown Camera',
          imageUrl: imageUrl || `https://picsum.photos/640/480?random=${Math.random()}`,
          location: {
            roadway: cam.RoadName || cam.Roadway || cam.SRName || '',
            direction: cam.Direction || cam.TravelDirection || '',
            lat: cam.Latitude || 0,
            lon: cam.Longitude || 0,
          },
          region: cam.Region || cam.RegionName || 'Unknown',
          isActive: true,
        };
      });

      setWsdotCameras(parsedCameras);
      setFilteredCameras(parsedCameras);
    } catch (error) {
      console.error('Error loading WSDOT cameras:', error);
      const mock = generateMockCameras();
      setWsdotCameras(mock);
      setFilteredCameras(mock);
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // MOCK CAMERAS
  // ─────────────────────────────────────────────────────────────
  const generateMockCameras = (): TrafficCamera[] => {
    const regions = ['Seattle', 'Spokane', 'Tacoma', 'Vancouver', 'Olympia'];
    const roadways = ['I-5', 'I-90', 'SR-520', 'I-405', 'US-2'];

    return Array.from({ length: 50 }, (_, i) => ({
      id: `mock-${i + 1}`,
      name: `${roadways[i % roadways.length]} at MP ${Math.floor(Math.random() * 100)}`,
      imageUrl: `https://picsum.photos/640/480?random=${i}`,
      location: {
        roadway: roadways[i % roadways.length],
        direction: ['N', 'S', 'E', 'W'][i % 4],
        lat: 47.6 + Math.random() * 0.5,
        lon: -122.3 + Math.random() * 0.5,
      },
      region: regions[i % regions.length],
      isActive: true,
    }));
  };

  // ─────────────────────────────────────────────────────────────
  // TEST: Thêm mock WHEP camera
  // ─────────────────────────────────────────────────────────────
  const addMockWebRTCCamera = () => {
    const mockCam: TrafficCamera = {
      id: `whep-${Date.now()}`,
      name: 'TEST WHEP Camera (Janus Demo)',
      imageUrl: '',
      location: {
        roadway: 'I-5',
        direction: 'N',
        lat: 47.6062,
        lon: -122.3321,
      },
      region: 'Seattle',
      isActive: true,
      useWebRTC: true,
      streamId: 1, // Stream ID trên Janus (thường là 1-10 cho demo)
      quality: getOptimalQuality(),
    };

    setCameras((prev) => [...prev, mockCam]);
  };

  // ─────────────────────────────────────────────────────────────
  // LOAD LẦN ĐẦU
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    loadWSDOTCameras();
  }, []);

  // ─────────────────────────────────────────────────────────────
  // AUTO REFRESH (chỉ cho ảnh tĩnh)
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      setCameras((prev) =>
        prev.map((cam) => {
          if (cam.useWebRTC) return cam; // Skip WebRTC cameras

          return {
            ...cam,
            imageUrl: cam.originalUrl ? `${cam.originalUrl}?t=${Date.now()}` : cam.imageUrl,
            lastUpdate: new Date().toISOString(),
          };
        })
      );
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval]);

  // ─────────────────────────────────────────────────────────────
  // FILTER
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let filtered = [...wsdotCameras];

    if (selectedRegion !== 'all') {
      filtered = filtered.filter((cam) => cam.region === selectedRegion);
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (cam) =>
          cam.name.toLowerCase().includes(lower) ||
          cam.location.roadway.toLowerCase().includes(lower)
      );
    }

    setFilteredCameras(filtered);
  }, [searchTerm, selectedRegion, wsdotCameras]);

  // ─────────────────────────────────────────────────────────────
  // ADD CAMERA
  // ─────────────────────────────────────────────────────────────
  const addCameraFromWSDOT = (wsdotCam: TrafficCamera): void => {
    const newCam: TrafficCamera = {
      ...wsdotCam,
      id: `cam-${Date.now()}-${wsdotCam.id}`,
      originalUrl: wsdotCam.imageUrl,
      lastUpdate: new Date().toISOString(),
      quality: getOptimalQuality(),
    };
    setCameras((prev) => [...prev, newCam]);
  };

  // ─────────────────────────────────────────────────────────────
  // REMOVE CAMERA
  // ─────────────────────────────────────────────────────────────
  const removeCamera = (cameraId: string): void => {
    setCameras((prev) => prev.filter((cam) => cam.id !== cameraId));
  };

  const removeAllCameras = (): void => {
    if (window.confirm('Xóa tất cả cameras đang xem?')) {
      setCameras([]);
    }
  };

  const regions = [...new Set(wsdotCameras.map((cam) => cam.region))].sort();

  // ═══════════════════════════════════════════════════════════════
  // CAMERA DISPLAY COMPONENT - HỖ TRỢ WHEP
  // ═══════════════════════════════════════════════════════════════
  const CameraDisplay: React.FC<{ camera: TrafficCamera; isFullscreen?: boolean }> = ({
    camera,
    isFullscreen = false,
  }) => {
    const [imageLoaded, setImageLoaded] = useState<boolean>(false);
    const [imageError, setImageError] = useState<boolean>(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const quality = getOptimalQuality();

    // ─────────────────────────────────────────────────────────────
    // Setup WHEP stream
    // ─────────────────────────────────────────────────────────────
    useEffect(() => {
      if (!camera.useWebRTC || !camera.streamId) return;

      console.log(`🎬 [Component] Starting WHEP for ${camera.id}`);
      startWatchCamera(camera.id, camera.streamId);

      return () => {
        console.log(`🛑 [Component] Cleanup WHEP for ${camera.id}`);
        stopWatchCamera(camera.id);
      };
    }, [camera.id, camera.useWebRTC, camera.streamId]);

    // ─────────────────────────────────────────────────────────────
    // Gắn stream vào video element
    // ─────────────────────────────────────────────────────────────
    useEffect(() => {
      if (!camera.useWebRTC || !videoRef.current) return;

      const stream = getStreamForCamera(camera.id);
      if (stream && stream.getTracks().length > 0) {
        videoRef.current.srcObject = stream;
        console.log(`✅ [Component] Stream attached for ${camera.id}`);
        setImageLoaded(true);
        setImageError(false);
      }
    }, [camera.id, camera.useWebRTC, janusStreams]);

    return (
      <div
        className={`relative bg-gray-900 rounded-lg overflow-hidden shadow-lg group ${
          isFullscreen ? 'h-full' : 'aspect-video'
        }`}
      >
        {/* Loading */}
        {!imageLoaded && !imageError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-800 z-10">
            <Loader className="w-8 h-8 text-blue-500 animate-spin" />
            {camera.useWebRTC && (
              <p className="text-xs text-gray-400 mt-2">Connecting WHEP...</p>
            )}
          </div>
        )}

        {/* Error */}
        {imageError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-800 text-white z-10">
            <Camera className="w-12 h-12 text-gray-600 mb-2" />
            <p className="text-sm">Camera không khả dụng</p>
            {janusError && <p className="text-xs text-red-400 mt-1">{janusError}</p>}
          </div>
        )}

        {/* ───────────────────────────────────────── */}
        {/* RENDER: Video (WHEP) hoặc Ảnh tĩnh */}
        {/* ───────────────────────────────────────── */}
        {camera.useWebRTC ? (
          // ✅ VIDEO STREAM (WHEP)
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-contain bg-black"
            onLoadedMetadata={() => {
              console.log(`✅ Video loaded for ${camera.id}`);
              setImageLoaded(true);
              setImageError(false);
            }}
            onError={(e) => {
              console.error(`❌ Video error for ${camera.id}:`, e);
              setImageError(true);
              setImageLoaded(false);
            }}
          />
        ) : (
          // ✅ ẢNH TĨNH
          <img
            src={camera.imageUrl}
            alt={camera.name}
            className={`w-full h-full object-contain transition-opacity duration-300 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            onLoad={() => {
              setImageLoaded(true);
              setImageError(false);
            }}
            onError={() => {
              setImageError(true);
              setImageLoaded(false);
            }}
          />
        )}

        {/* ───────────────────────────────────────── */}
        {/* OVERLAY */}
        {/* ───────────────────────────────────────── */}
        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all">
          {/* Header info */}
          <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/80 to-transparent p-3">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div
                    className={`w-2 h-2 rounded-full animate-pulse ${
                      camera.useWebRTC ? 'bg-green-500' : 'bg-blue-500'
                    }`}
                  ></div>
                  <span className="text-white font-semibold text-sm">{camera.name}</span>
                  {camera.useWebRTC && (
                    <span className="bg-green-600 px-2 py-0.5 rounded text-xs font-bold">
                      WHEP LIVE
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-300">
                  <MapPin className="w-3 h-3" />
                  <span>
                    {camera.location.roadway} {camera.location.direction}
                  </span>
                </div>
              </div>
              <div className="bg-blue-600/80 px-2 py-1 rounded text-xs font-bold text-white">
                {quality.toUpperCase()}
              </div>
            </div>
          </div>

          {/* Control buttons */}
          <div className="absolute bottom-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            {!isFullscreen && (
              <button
                onClick={() => setFullscreenCamera(camera)}
                className="bg-green-600/90 hover:bg-green-700 text-white p-2 rounded-lg shadow-lg backdrop-blur-sm"
                title="Fullscreen"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => {
                if (camera.useWebRTC && camera.streamId) {
                  // Reconnect WHEP
                  stopWatchCamera(camera.id);
                  setTimeout(() => {
                    startWatchCamera(camera.id, camera.streamId!);
                  }, 500);
                } else {
                  // Refresh ảnh tĩnh
                  const newUrl = `${camera.originalUrl}?t=${Date.now()}`;
                  setCameras((prev) =>
                    prev.map((c) =>
                      c.id === camera.id
                        ? { ...c, imageUrl: newUrl, lastUpdate: new Date().toISOString() }
                        : c
                    )
                  );
                }
              }}
              className="bg-blue-600/90 hover:bg-blue-700 text-white p-2 rounded-lg shadow-lg backdrop-blur-sm"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => removeCamera(camera.id)}
              className="bg-red-600/90 hover:bg-red-700 text-white p-2 rounded-lg shadow-lg backdrop-blur-sm"
              title="Remove"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Last update */}
          {camera.lastUpdate && !camera.useWebRTC && (
            <div className="absolute bottom-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs backdrop-blur-sm">
              Updated: {new Date(camera.lastUpdate).toLocaleTimeString()}
            </div>
          )}

          {/* WHEP Status */}
          {camera.useWebRTC && (
            <div className="absolute bottom-2 left-2 flex items-center gap-2 bg-black/70 text-white px-2 py-1 rounded text-xs backdrop-blur-sm">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>Stream ID: {camera.streamId}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      {/* ───────────────────────────────────────── */}
      {/* HEADER */}
      {/* ───────────────────────────────────────── */}
      <div className="bg-white rounded-xl shadow-2xl p-4 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-500 to-blue-700 p-3 rounded-xl">
              <Camera className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Traffic Camera Viewer (WHEP)</h1>
              <p className="text-sm text-gray-500">
                <span className="font-semibold text-blue-600">{cameras.length}</span> cameras active •{' '}
                <span className="font-semibold text-green-600">
                  {Array.from(janusStreams.keys()).length}
                </span>{' '}
                WHEP streams • <span>{wsdotCameras.length} available</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quality Mode */}
            <select
              value={qualityMode}
              onChange={(e) => setQualityMode(e.target.value as QualityMode)}
              className="px-3 py-2 border-2 border-gray-300 rounded-lg font-semibold focus:outline-none focus:border-blue-500 text-sm"
            >
              <option value="auto">Auto Quality</option>
              <option value="high">High (720p)</option>
              <option value="medium">Medium (480p)</option>
              <option value="low">Low (360p)</option>
            </select>

            {/* Layout */}
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value as LayoutType)}
              className="px-3 py-2 border-2 border-gray-300 rounded-lg font-semibold focus:outline-none focus:border-blue-500 text-sm"
            >
              <option value="grid-2x2">2x2 Grid</option>
              <option value="grid-3x3">3x3 Grid</option>
              <option value="grid-4x4">4x4 Grid</option>
              <option value="grid-6x6">6x6 Grid</option>
              <option value="list">List View</option>
            </select>

            {/* Auto Refresh */}
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
                autoRefresh
                  ? 'bg-green-600 hover:bg-green-700 text-white'
                  : 'bg-gray-300 hover:bg-gray-400 text-gray-700'
              }`}
            >
              <Wifi className="w-4 h-4" />
              {autoRefresh ? 'Auto Refresh ON' : 'Auto Refresh OFF'}
            </button>

            {/* Test WHEP Button */}
            <button
              onClick={addMockWebRTCCamera}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold transition-all"
            >
              <Wifi className="w-4 h-4" />
              Test WHEP
            </button>

            {/* Add Cameras */}
            <button
              onClick={() => setShowWsdotPicker(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-all"
            >
              <Plus className="w-5 h-5" />
              Add Cameras
            </button>

            {/* Clear All */}
            {cameras.length > 0 && (
              <button
                onClick={removeAllCameras}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-all"
              >
                <Trash2 className="w-4 h-4" />
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Error Display */}
        {janusError && (
          <div className="mt-3 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative">
            <strong className="font-bold">WHEP Error: </strong>
            <span className="block sm:inline">{janusError}</span>
          </div>
        )}
      </div>

      {/* ───────────────────────────────────────── */}
      {/* GRID CAMERAS */}
      {/* ───────────────────────────────────────── */}
      {cameras.length > 0 ? (
        <div className={`grid ${layoutStyles[layout]} gap-4 mb-4`}>
          {cameras.map((camera) => (
            <CameraDisplay key={camera.id} camera={camera} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-lg p-12 mb-4 text-center">
          <Camera className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-800 mb-2">Chưa có camera nào</h3>
          <p className="text-gray-600 mb-4">
            Click "Test WHEP" để thử nghiệm WebRTC hoặc "Add Cameras" để thêm camera WSDOT
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={addMockWebRTCCamera}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold transition-all"
            >
              <Wifi className="w-5 h-5 inline mr-2" />
              Test WHEP Camera
            </button>
            <button
              onClick={() => setShowWsdotPicker(true)}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-all"
            >
              <Plus className="w-5 h-5 inline mr-2" />
              Thêm Camera WSDOT
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────── */}
      {/* MODAL WSDOT PICKER */}
      {/* ───────────────────────────────────────── */}
      {showWsdotPicker && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full h-[90vh] flex flex-col">
            {/* Header */}
            <div className="p-6 border-b flex items-center justify-between flex-shrink-0">
              <div>
                <h2 className="text-2xl font-bold text-gray-800">WSDOT Traffic Cameras</h2>
                <p className="text-sm text-gray-600">Washington State Department of Transportation</p>
              </div>
              <button
                onClick={() => setShowWsdotPicker(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Search & Filter */}
            <div className="p-4 border-b bg-gray-50 space-y-3 flex-shrink-0">
              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="Tìm kiếm theo tên đường, vị trí..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>

                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 font-semibold"
                >
                  <option value="all">All Regions</option>
                  {regions.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>

                <button
                  onClick={loadWSDOTCameras}
                  disabled={loading}
                  className="px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <div className="text-sm text-gray-600">
                Hiển thị <span className="font-bold">{filteredCameras.length}</span> cameras
              </div>
            </div>

            {/* Danh sách camera */}
            <div className="flex-1 overflow-y-auto p-4">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader className="w-12 h-12 text-blue-500 animate-spin" />
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {filteredCameras.map((cam) => (
                    <div
                      key={cam.id}
                      className="border-2 border-gray-200 rounded-lg overflow-hidden hover:border-blue-500 hover:shadow-xl transition-all cursor-pointer group bg-white"
                      onClick={() => {
                        addCameraFromWSDOT(cam);
                        setShowWsdotPicker(false);
                      }}
                    >
                      <div className="aspect-video bg-gray-200 relative overflow-hidden">
                        <img
                          src={cam.imageUrl}
                          alt={cam.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://via.placeholder.com/640x480/1e293b/ffffff?text=Camera+Unavailable';
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <div className="bg-blue-600 rounded-full p-3">
                            <Plus className="w-6 h-6 text-white" />
                          </div>
                        </div>
                      </div>
                      <div className="p-3">
                        <p className="font-semibold text-sm text-gray-800 line-clamp-2 mb-1">
                          {cam.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <MapPin className="w-3 h-3 text-gray-500 flex-shrink-0" />
                          <p className="text-xs text-gray-600 truncate">
                            {cam.location.roadway} {cam.location.direction}
                          </p>
                        </div>
                        <div className="mt-2 text-xs text-gray-500 bg-gray-100 rounded px-2 py-1 inline-block">
                          {cam.region}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
                {fullscreenCamera.location.roadway} {fullscreenCamera.location.direction}
              </p>
            </div>
            <button
              onClick={() => setFullscreenCamera(null)}
              className="text-white hover:text-red-500 transition-colors"
            >
              <X className="w-8 h-8" />
            </button>
          </div>
          <div className="flex-1 p-4">
            <CameraDisplay camera={fullscreenCamera} isFullscreen />
          </div>
        </div>
      )}

      {/* Info Panel */}
      <div className="bg-white rounded-xl shadow-lg p-6 hidden">
        <div className="flex items-start gap-3">
          <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-1" />
          <div>
            <h3 className="font-bold text-lg mb-3">Tính năng nổi bật:</h3>
            <div className="grid md:grid-cols-2 gap-3 text-sm text-gray-700">
              <div>
                <p className="font-semibold text-blue-600 mb-1">Adaptive Quality</p>
                <p>Tự động điều chỉnh chất lượng dựa trên số camera (4 camera = 720p, 9 = 480p, 16+ = 360p)</p>
              </div>
              <div>
                <p className="font-semibold text-green-600 mb-1">Auto Refresh</p>
                <p>Tự động cập nhật mỗi 30 giây</p>
              </div>
              <div>
                <p className="font-semibold text-purple-600 mb-1">WSDOT Integration</p>
                <p>Kết nối trực tiếp API chính thức của Washington DOT</p>
              </div>
              <div>
                <p className="font-semibold text-orange-600 mb-1">Responsive Layout</p>
                <p>Hỗ trợ 2x2, 3x3, 4x4 và list view</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrafficCameraViewer;