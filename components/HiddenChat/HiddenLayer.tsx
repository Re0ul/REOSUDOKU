
import React, { useState, useEffect, useRef } from 'react';
import Auth from './Auth';
import ChatList from './ChatList';
import UserSearch from './UserSearch';
import ChatRoom from './ChatRoom';
import CallOverlay from './CallOverlay';
import { User, Call, CallType } from '../../types';
import { Backend } from '../../services/chatService';
import { Phone, Video, X } from 'lucide-react';

interface Props {
  onExit: () => void;
}

type View = 'list' | 'search' | 'room';

const HiddenLayer: React.FC<Props> = ({ onExit }) => {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<View>('list');
  const [activeChatUser, setActiveChatUser] = useState<User | null>(null);
  
  // Call State
  const [activeCall, setActiveCall] = useState<Call | null>(null);
  const [incomingCall, setIncomingCall] = useState<any | null>(null); // Call + caller info
  const callPollRef = useRef<any>(null);

  useEffect(() => {
    if (!user) return;
    
    // Poll for incoming calls
    const checkCalls = async () => {
        try {
            if (activeCall) return; // Don't check if busy
            const call = await Backend.checkIncomingCalls(user.id);
            if (call) {
                setIncomingCall(call);
            } else {
                setIncomingCall(null);
            }
        } catch (e) { console.error(e); }
    };
    
    callPollRef.current = setInterval(checkCalls, 2000);
    return () => clearInterval(callPollRef.current);
  }, [user, activeCall]);

  if (!user) {
    return <Auth onLogin={setUser} onExit={onExit} />;
  }

  const handleOpenChat = (otherUser: User) => {
    setActiveChatUser(otherUser);
    setView('room');
  };

  const startCall = async (receiverId: string, type: CallType) => {
    try {
        const call = await Backend.initiateCall(receiverId, type);
        // We assume Backend.initiateCall returns the call object
        // Add caller info locally for UI consistency if needed
        setActiveCall({ ...call, status: 'offering' });
    } catch (e) {
        alert('Could not connect call.');
    }
  };

  const acceptCall = () => {
      if (incomingCall) {
          setActiveCall(incomingCall);
          setIncomingCall(null);
      }
  };

  const rejectCall = async () => {
      if (incomingCall) {
          await Backend.endCall(incomingCall.id);
          setIncomingCall(null);
      }
  };

  return (
    <div className="h-full w-full bg-chat-bg text-chat-text flex flex-col overflow-hidden fixed inset-0">
      {/* Incoming Call Modal */}
      {incomingCall && !activeCall && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
              <div className="bg-gray-800 p-8 rounded-2xl flex flex-col items-center shadow-2xl border border-gray-700 w-80">
                  <img src={incomingCall.caller?.avatarUrl} className="w-24 h-24 rounded-full mb-4 border-4 border-gray-700 bg-black animate-pulse shadow-lg" />
                  <h2 className="text-xl font-bold text-white mb-1">{incomingCall.caller?.username || 'Unknown'}</h2>
                  <p className="text-blue-400 mb-8 font-medium">Incoming {incomingCall.type} call...</p>
                  <div className="flex gap-8">
                      <button onClick={rejectCall} className="p-4 bg-red-500 rounded-full text-white hover:bg-red-600 shadow-lg shadow-red-500/30 transition-transform hover:scale-110">
                          <X size={24} />
                      </button>
                      <button onClick={acceptCall} className="p-4 bg-green-500 rounded-full text-white hover:bg-green-600 shadow-lg shadow-green-500/30 transition-transform hover:scale-110 animate-bounce">
                          {incomingCall.type === 'video' ? <Video size={24} /> : <Phone size={24} />}
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Active Call Overlay */}
      {activeCall && (
          <CallOverlay 
             call={activeCall} 
             currentUser={user} 
             onClose={() => setActiveCall(null)} 
          />
      )}

      {view === 'list' && (
        <ChatList 
          currentUser={user} 
          onOpenChat={handleOpenChat} 
          onSearch={() => setView('search')}
          onLogout={() => setUser(null)}
        />
      )}
      {view === 'search' && (
        <UserSearch 
          onSelectUser={handleOpenChat} 
          onBack={() => setView('list')} 
        />
      )}
      {view === 'room' && activeChatUser && (
        <ChatRoom 
          currentUser={user} 
          otherUser={activeChatUser} 
          onBack={() => setView('list')} 
          onCall={(type) => startCall(activeChatUser.id, type)}
        />
      )}
    </div>
  );
};

export default HiddenLayer;
