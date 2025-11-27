
import React, { useEffect, useRef, useState } from 'react';
import { Call, User, CallSignal, CallType } from '../../types';
import { Backend } from '../../services/chatService';
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff, Maximize2, Minimize2 } from 'lucide-react';

interface Props {
  call: Call;
  currentUser: User;
  onClose: () => void;
}

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

const CallOverlay: React.FC<Props> = ({ call, currentUser, onClose }) => {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [callStatus, setCallStatus] = useState<'connecting' | 'connected' | 'ended'>('connecting');
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(call.type === 'video');
  const [isMaximized, setIsMaximized] = useState(true);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnection = useRef<RTCPeerConnection | null>(null);
  const lastSignalTime = useRef<number>(0);
  const pollingRef = useRef<any>(null);

  const isCaller = call.callerId === currentUser.id;
  const otherUserId = isCaller ? call.receiverId : call.callerId;
  const [otherUser, setOtherUser] = useState<User | null>(null);

  // Initialize Call
  useEffect(() => {
    const init = async () => {
      // Fetch user info for UI
      const user = await Backend.getUser(otherUserId);
      if (user) setOtherUser(user);

      // Get Media
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: call.type === 'video',
          audio: true
        });
        setLocalStream(stream);
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        // Setup Peer Connection
        const pc = new RTCPeerConnection(ICE_SERVERS);
        peerConnection.current = pc;

        // Add Tracks
        stream.getTracks().forEach(track => pc.addTrack(track, stream));

        // Handle Remote Stream
        pc.ontrack = (event) => {
          setRemoteStream(event.streams[0]);
          if (remoteVideoRef.current) remoteVideoRef.current.srcObject = event.streams[0];
          setCallStatus('connected');
        };

        // Handle ICE Candidates
        pc.onicecandidate = (event) => {
          if (event.candidate) {
            Backend.sendSignal(call.id, 'candidate', event.candidate, currentUser.id);
          }
        };

        // Connection State Changes
        pc.onconnectionstatechange = () => {
           if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
               handleEndCall();
           }
        };

        // Start Signaling Logic
        if (isCaller) {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await Backend.sendSignal(call.id, 'offer', offer, currentUser.id);
        }

        // Start Polling Loop
        pollingRef.current = setInterval(checkSignals, 1000);

      } catch (e) {
        console.error("Media/PC Error", e);
        handleEndCall();
      }
    };
    init();

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      if (peerConnection.current) peerConnection.current.close();
      if (localStream) localStream.getTracks().forEach(t => t.stop());
    };
  }, []);

  const checkSignals = async () => {
    try {
        const { signals, status } = await Backend.getSignals(call.id, lastSignalTime.current);
        
        if (status === 'ended' || status === 'rejected') {
            handleEndCall();
            return;
        }

        const pc = peerConnection.current;
        if (!pc) return;

        for (const sig of signals) {
            if (sig.senderId === currentUser.id) continue; // Skip own signals
            lastSignalTime.current = Math.max(lastSignalTime.current, sig.timestamp);

            if (sig.type === 'offer' && !isCaller) {
                await pc.setRemoteDescription(new RTCSessionDescription(sig.data));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await Backend.sendSignal(call.id, 'answer', answer, currentUser.id);
            } else if (sig.type === 'answer' && isCaller) {
                await pc.setRemoteDescription(new RTCSessionDescription(sig.data));
            } else if (sig.type === 'candidate') {
                try {
                    await pc.addIceCandidate(new RTCIceCandidate(sig.data));
                } catch (e) { console.error("Error adding candidate", e); }
            }
        }
    } catch (e) {
        console.error("Signaling Error", e);
    }
  };

  const handleEndCall = async () => {
      setCallStatus('ended');
      if (peerConnection.current) peerConnection.current.close();
      if (localStream) localStream.getTracks().forEach(t => t.stop());
      clearInterval(pollingRef.current);
      await Backend.endCall(call.id);
      setTimeout(onClose, 1000); // Close after 1s
  };

  const toggleMic = () => {
      if (localStream) {
          localStream.getAudioTracks().forEach(track => track.enabled = !micOn);
          setMicOn(!micOn);
      }
  };

  const toggleCamera = () => {
      if (localStream) {
          localStream.getVideoTracks().forEach(track => track.enabled = !cameraOn);
          setCameraOn(!cameraOn);
      }
  };

  if (!isMaximized) {
      return (
          <div className="fixed top-4 right-4 z-50 w-32 h-48 bg-gray-900 rounded-xl overflow-hidden shadow-2xl border border-white/20 cursor-pointer animate-fade-in" onClick={() => setIsMaximized(true)}>
               <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
               <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 hover:opacity-100 transition-opacity">
                   <Maximize2 className="text-white" />
               </div>
          </div>
      );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col animate-fade-in">
        {/* Remote Video (Main) */}
        <div className="flex-1 relative overflow-hidden">
            {remoteStream ? (
                <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900">
                    <img src={otherUser?.avatarUrl} className="w-32 h-32 rounded-full mb-4 animate-pulse" />
                    <span className="text-xl font-bold text-white tracking-wider">{callStatus === 'connecting' ? 'Connecting...' : 'Call Ended'}</span>
                </div>
            )}
            
            <button onClick={() => setIsMaximized(false)} className="absolute top-4 left-4 p-2 bg-black/40 rounded-full text-white hover:bg-black/60 z-10">
                <Minimize2 />
            </button>
        </div>

        {/* Local Video (PiP) */}
        <div className="absolute top-4 right-4 w-32 md:w-48 aspect-[3/4] bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-white/10">
             <video ref={localVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${cameraOn ? '' : 'hidden'}`} />
             {!cameraOn && <div className="w-full h-full flex items-center justify-center text-gray-500 bg-gray-900"><VideoOff /></div>}
        </div>

        {/* Controls */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-6 bg-black/60 backdrop-blur-md px-8 py-4 rounded-full border border-white/10 shadow-2xl">
            <button onClick={toggleMic} className={`p-4 rounded-full transition-all ${micOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-white text-black'}`}>
                {micOn ? <Mic size={24}/> : <MicOff size={24}/>}
            </button>
            
            <button onClick={handleEndCall} className="p-4 rounded-full bg-red-600 hover:bg-red-700 text-white scale-110 shadow-lg shadow-red-600/30">
                <PhoneOff size={32}/>
            </button>

            {call.type === 'video' && (
                <button onClick={toggleCamera} className={`p-4 rounded-full transition-all ${cameraOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-white text-black'}`}>
                    {cameraOn ? <Video size={24}/> : <VideoOff size={24}/>}
                </button>
            )}
        </div>
    </div>
  );
};

export default CallOverlay;
