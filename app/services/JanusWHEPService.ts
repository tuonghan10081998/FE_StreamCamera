// app/services/JanusWHEPService.ts

// ═══════════════════════════════════════════════════════════════
// JANUS WHEP SERVICE - TẦNG 1: WHEP/WHIP PROTOCOL
// ═══════════════════════════════════════════════════════════════

class JanusWHEPServiceClass {
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private whepSessions: Map<string, string> = new Map(); // cameraId -> WHEP resource URL

  // ─────────────────────────────────────────────────────────────
  // CONFIG
  // ─────────────────────────────────────────────────────────────
  private readonly JANUS_WHEP_ENDPOINT = 'http://localhost:7088/janus/whep'; // Janus WHEP endpoint
  // Hoặc: 'https://your-janus-server.com:7088/janus/whep'
  
  private readonly ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  // ─────────────────────────────────────────────────────────────
  // WATCH STREAM qua WHEP
  // ─────────────────────────────────────────────────────────────
  async watchStream(cameraId: string, streamId: number): Promise<MediaStream> {
    console.log(`📹 [WHEP] Watching stream ${streamId} for camera ${cameraId}`);

    // Tạo PeerConnection
    const pc = new RTCPeerConnection({ iceServers: this.ICE_SERVERS });
    this.peerConnections.set(cameraId, pc);

    // Thêm transceiver để nhận video + audio
    pc.addTransceiver('video', { direction: 'recvonly' });
    pc.addTransceiver('audio', { direction: 'recvonly' });

    // Tạo SDP Offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    // Đợi ICE gathering hoàn tất
    await this.waitForICEGathering(pc);

    // Gửi POST request tới WHEP endpoint
    const whepUrl = `${this.JANUS_WHEP_ENDPOINT}/${streamId}`;
    
    const response = await fetch(whepUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/sdp',
      },
      body: pc.localDescription!.sdp,
    });

    if (!response.ok) {
      throw new Error(`WHEP failed: ${response.status} ${response.statusText}`);
    }

    // Nhận SDP Answer từ Janus
    const answerSdp = await response.text();
    await pc.setRemoteDescription({
      type: 'answer',
      sdp: answerSdp,
    });

    // Lưu WHEP resource URL (để xóa sau)
    const whepResourceUrl = response.headers.get('Location') || whepUrl;
    this.whepSessions.set(cameraId, whepResourceUrl);

    // Nhận remote stream
    const remoteStream = new MediaStream();
    
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timeout waiting for tracks'));
      }, 15000);

      pc.ontrack = (event) => {
        console.log(`📥 [WHEP] Received ${event.track.kind} track`);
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

  // ─────────────────────────────────────────────────────────────
  // STOP STREAM
  // ─────────────────────────────────────────────────────────────
  async stopStream(cameraId: string): Promise<void> {
    const pc = this.peerConnections.get(cameraId);
    const whepUrl = this.whepSessions.get(cameraId);

    if (pc) {
      pc.close();
      this.peerConnections.delete(cameraId);
    }

    // Gửi DELETE request để xóa WHEP session
    if (whepUrl) {
      try {
        await fetch(whepUrl, { method: 'DELETE' });
        console.log(`🛑 [WHEP] Deleted session for ${cameraId}`);
      } catch (err) {
        console.error('Error deleting WHEP session:', err);
      }
      this.whepSessions.delete(cameraId);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // DESTROY
  // ─────────────────────────────────────────────────────────────
  async destroy(): Promise<void> {
    const promises = Array.from(this.peerConnections.keys()).map((id) =>
      this.stopStream(id)
    );
    await Promise.all(promises);
    console.log('🧹 [WHEP] Service destroyed');
  }

  // ─────────────────────────────────────────────────────────────
  // HELPER: Đợi ICE gathering
  // ─────────────────────────────────────────────────────────────
  private waitForICEGathering(pc: RTCPeerConnection): Promise<void> {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') {
        resolve();
      } else {
        pc.addEventListener('icegatheringstatechange', () => {
          if (pc.iceGatheringState === 'complete') {
            resolve();
          }
        });
      }
    });
  }
}

export const JanusWHEPService = new JanusWHEPServiceClass();