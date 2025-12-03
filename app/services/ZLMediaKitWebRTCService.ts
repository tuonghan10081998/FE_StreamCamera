// app/services/ZLMediaKitWebRTCService.ts

interface ZLMConfig {
  host: string;
  port: number;
  useHttps: boolean;
}

interface ZLMStreamInfo {
  app: string;
  stream: string;
  type: 'play' | 'push';
}

interface ZLMWebRTCAnswer {
  code: number;
  id: string;
  sdp: string;
  type: string;
}

class ZLMediaKitWebRTCServiceClass {
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private sessionIds: Map<string, string> = new Map();

  private config: ZLMConfig = {
    host: 'localhost',
    port: 8080,
    useHttps: false,
  };

  private readonly ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  setConfig(config: Partial<ZLMConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('⚙️ [ZLM] Config updated:', this.config);
  }

  private getBaseUrl(): string {
    const protocol = this.config.useHttps ? 'https' : 'http';
    return `${protocol}://${this.config.host}:${this.config.port}`;
  }

  async playStream(cameraId: string, streamInfo: ZLMStreamInfo): Promise<MediaStream> {
    console.log(`📹 [ZLM] Playing stream ${streamInfo.app}/${streamInfo.stream}`);

    const pc = new RTCPeerConnection({ iceServers: this.ICE_SERVERS });
    this.peerConnections.set(cameraId, pc);

    pc.addTransceiver('video', { direction: 'recvonly' });
    pc.addTransceiver('audio', { direction: 'recvonly' });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    await this.waitForICEGathering(pc);

    const webrtcUrl = `${this.getBaseUrl()}/index/api/webrtc`;
    
    const requestBody = {
      api: webrtcUrl,
      streamurl: `${streamInfo.app}/${streamInfo.stream}`,
      sdp: pc.localDescription!.sdp,
      type: 'play',
    };

    console.log('🔄 [ZLM] Sending offer to:', webrtcUrl);

    const response = await fetch(webrtcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`ZLMediaKit WebRTC failed: ${response.status}`);
    }

    const answer: ZLMWebRTCAnswer = await response.json();
    console.log('📥 [ZLM] Received answer:', answer);

    if (answer.code !== 0) {
      throw new Error(`ZLMediaKit error code: ${answer.code}`);
    }

    await pc.setRemoteDescription({
      type: 'answer',
      sdp: answer.sdp,
    });

    this.sessionIds.set(cameraId, answer.id);

    const remoteStream = new MediaStream();
    
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timeout waiting for tracks'));
      }, 15000);

      pc.ontrack = (event) => {
        console.log(`📥 [ZLM] Received ${event.track.kind} track`);
        event.streams[0].getTracks().forEach((track) => {
          remoteStream.addTrack(track);
        });

        if (remoteStream.getTracks().length >= 1) {
          clearTimeout(timeout);
          resolve(remoteStream);
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log(`🔌 ICE State: ${pc.iceConnectionState}`);
        if (pc.iceConnectionState === 'failed') {
          clearTimeout(timeout);
          reject(new Error('ICE connection failed'));
        }
      };
    });
  }

  async pushStream(
    cameraId: string,
    streamInfo: ZLMStreamInfo,
    localStream: MediaStream
  ): Promise<void> {
    console.log(`📤 [ZLM] Pushing stream ${streamInfo.app}/${streamInfo.stream}`);

    const pc = new RTCPeerConnection({ iceServers: this.ICE_SERVERS });
    this.peerConnections.set(cameraId, pc);

    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    await this.waitForICEGathering(pc);

    const webrtcUrl = `${this.getBaseUrl()}/index/api/webrtc`;
    
    const requestBody = {
      api: webrtcUrl,
      streamurl: `${streamInfo.app}/${streamInfo.stream}`,
      sdp: pc.localDescription!.sdp,
      type: 'push',
    };

    const response = await fetch(webrtcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`ZLMediaKit push failed: ${response.status}`);
    }

    const answer: ZLMWebRTCAnswer = await response.json();

    if (answer.code !== 0) {
      throw new Error(`ZLMediaKit error: ${answer.code}`);
    }

    await pc.setRemoteDescription({
      type: 'answer',
      sdp: answer.sdp,
    });

    this.sessionIds.set(cameraId, answer.id);
  }

  async stopStream(cameraId: string): Promise<void> {
    const pc = this.peerConnections.get(cameraId);
    const sessionId = this.sessionIds.get(cameraId);

    if (pc) {
      pc.close();
      this.peerConnections.delete(cameraId);
    }

    if (sessionId) {
      console.log(`🛑 [ZLM] Stopped session ${sessionId}`);
      this.sessionIds.delete(cameraId);
    }
  }

  async getStreamList(): Promise<any[]> {
    try {
      const url = `${this.getBaseUrl()}/index/api/getMediaList`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to get stream list: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.code === 0 && data.data) {
        return data.data;
      }
      
      return [];
    } catch (error) {
      console.error('❌ [ZLM] Error getting stream list:', error);
      return [];
    }
  }

  async destroy(): Promise<void> {
    const promises = Array.from(this.peerConnections.keys()).map((id) =>
      this.stopStream(id)
    );
    await Promise.all(promises);
    console.log('🧹 [ZLM] Service destroyed');
  }

  private waitForICEGathering(pc: RTCPeerConnection): Promise<void> {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') {
        resolve();
      } else {
        const checkState = () => {
          if (pc.iceGatheringState === 'complete') {
            pc.removeEventListener('icegatheringstatechange', checkState);
            resolve();
          }
        };
        pc.addEventListener('icegatheringstatechange', checkState);
      }
    });
  }

  getConnectionState(cameraId: string): RTCPeerConnectionState | null {
    const pc = this.peerConnections.get(cameraId);
    return pc ? pc.connectionState : null;
  }

  getIceConnectionState(cameraId: string): RTCIceConnectionState | null {
    const pc = this.peerConnections.get(cameraId);
    return pc ? pc.iceConnectionState : null;
  }
}

export const ZLMediaKitWebRTCService = new ZLMediaKitWebRTCServiceClass();