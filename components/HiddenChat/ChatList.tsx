import React, { useEffect, useState } from 'react';
import { User, Conversation } from '../../types';
import { Backend } from '../../services/chatService';
import { LogOut, Plus, Search, MessageSquare, Edit2, ChevronRight } from 'lucide-react';
import ProfileEditor from './ProfileEditor';

interface Props {
  currentUser: User;
  onOpenChat: (user: User) => void;
  onSearch: () => void;
  onLogout: () => void;
}

const ChatList: React.FC<Props> = ({ currentUser: initialUser, onOpenChat, onSearch, onLogout }) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentUser, setCurrentUser] = useState(initialUser);
  const [loading, setLoading] = useState(true);
  const [showProfileEditor, setShowProfileEditor] = useState(false);

  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const convs = await Backend.getConversations(currentUser.id);
        setConversations(convs);
      } catch (e) {
        console.error("Failed to fetch conversations", e);
      } finally {
        setLoading(false);
      }
    };
    fetchConversations();
    const interval = setInterval(fetchConversations, 3000);
    return () => clearInterval(interval);
  }, [currentUser.id]);

  const handleConversationClick = (conv: Conversation) => {
    if (conv.otherUser) {
        onOpenChat(conv.otherUser);
    } else {
        // Fallback should rarely happen with new server logic
        const otherId = conv.participants.find(p => p !== currentUser.id) || 'unknown';
        onOpenChat({
            id: otherId,
            username: 'Unknown',
            status: 'offline',
            lastSeen: 0,
            avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherId}`
        });
    }
  };

  const handleProfileUpdate = (updatedUser: User) => {
    setCurrentUser(updatedUser);
  };

  const formatTime = (ts: number) => {
    const date = new Date(ts);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString();
  };

  return (
    <div className="flex flex-col h-full bg-chat-bg relative">
      {/* Profile Editor Modal */}
      {showProfileEditor && (
        <ProfileEditor 
          user={currentUser} 
          onClose={() => setShowProfileEditor(false)} 
          onUpdate={handleProfileUpdate} 
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-chat-sidebar bg-chat-bg/95 backdrop-blur z-10">
        <div 
          onClick={() => setShowProfileEditor(true)}
          className="flex items-center space-x-3 cursor-pointer group hover:opacity-90 transition-opacity"
        >
          <div className="relative">
            <img src={currentUser.avatarUrl} alt="Me" className="w-10 h-10 rounded-full bg-chat-bubbleOther object-cover border-2 border-transparent group-hover:border-blue-500 transition-colors" />
            <div className="absolute -bottom-1 -right-1 bg-blue-600 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
               <Edit2 size={8} className="text-white" />
            </div>
          </div>
          <div>
            <h1 className="font-bold text-white text-lg flex items-center gap-2">
              {currentUser.username}
            </h1>
            <div className="flex items-center text-xs text-green-400">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-1.5 animate-pulse"></span>
              Online
            </div>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button onClick={onLogout} className="p-2 text-chat-muted hover:text-white transition-colors hover:bg-chat-sidebar rounded-lg">
            <LogOut size={20} />
          </button>
        </div>
      </div>

      {/* Action Bar */}
      <div className="p-4">
        <button 
          onClick={onSearch}
          className="w-full bg-chat-sidebar hover:bg-chat-bubbleOther text-chat-muted hover:text-white py-3 px-4 rounded-xl flex items-center transition-all group border border-transparent hover:border-blue-500/30"
        >
          <Search className="w-5 h-5 mr-3 group-hover:text-blue-400 transition-colors" />
          <span>Find users...</span>
          <Plus className="w-5 h-5 ml-auto group-hover:rotate-90 transition-transform" />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto no-scrollbar">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-40 text-chat-muted">
             <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mb-2"></div>
             <span className="text-sm">Syncing encrypted feeds...</span>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-chat-muted opacity-50">
            <MessageSquare size={48} className="mb-4" />
            <p>No active signals found.</p>
            <button onClick={onSearch} className="mt-4 text-blue-400 hover:underline">Start a transmission</button>
          </div>
        ) : (
          conversations.map(conv => {
            const otherUser = conv.otherUser;
            if (!otherUser) return null; // Should not happen

            return (
              <div 
                key={conv.id}
                onClick={() => handleConversationClick(conv)}
                className="group flex items-center p-4 hover:bg-chat-sidebar cursor-pointer transition-colors border-b border-chat-sidebar/50"
              >
                <div className="relative">
                  <img src={otherUser.avatarUrl} alt="User" className="w-12 h-12 rounded-full bg-gray-700 object-cover" />
                  {conv.unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full ring-2 ring-chat-bg"></span>
                  )}
                  {otherUser.status === 'online' && (
                     <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-chat-bg"></span>
                  )}
                </div>
                
                <div className="ml-4 flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-1">
                    <h3 className="font-semibold text-white truncate group-hover:text-blue-400 transition-colors">
                        {otherUser.username}
                    </h3>
                    {conv.lastMessage && (
                      <span className="text-[10px] text-chat-muted whitespace-nowrap ml-2">
                        {formatTime(conv.lastMessage.timestamp)}
                      </span>
                    )}
                  </div>
                  <div className="flex justify-between items-center">
                    <p className={`text-sm truncate pr-4 ${conv.unreadCount > 0 ? 'text-white font-medium' : 'text-chat-muted'}`}>
                      {conv.lastMessage?.senderId === currentUser.id && <span className="text-blue-400">You: </span>}
                      {conv.lastMessage?.type === 'image' && '📷 Photo'}
                      {conv.lastMessage?.type === 'video' && '🎥 Video'}
                      {conv.lastMessage?.type === 'audio' && '🎤 Audio'}
                      {conv.lastMessage?.type === 'file' && `📄 ${conv.lastMessage.attachments?.[0]?.name || 'File'}`}
                      {conv.lastMessage?.type === 'text' && conv.lastMessage.content}
                    </p>
                    {conv.unreadCount > 0 ? (
                      <div className="min-w-[20px] h-5 px-1.5 bg-blue-500 rounded-full flex items-center justify-center">
                        <span className="text-[10px] font-bold text-white">{conv.unreadCount}</span>
                      </div>
                    ) : (
                       <ChevronRight size={16} className="text-chat-sidebar group-hover:text-chat-muted transition-colors" />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ChatList;