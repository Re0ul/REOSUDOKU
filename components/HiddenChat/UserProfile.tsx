
import React, { useState } from 'react';
import { User } from '../../types';
import { Backend } from '../../services/chatService';
import { X, MessageSquare, Shield, Flag, UserMinus, UserCheck } from 'lucide-react';

interface Props {
  user: User;
  currentUser: User;
  onClose: () => void;
}

const UserProfile: React.FC<Props> = ({ user, currentUser, onClose }) => {
  const [blocked, setBlocked] = useState(currentUser.blockedUsers?.includes(user.id) || false);

  const handleBlock = async () => {
      try {
          await Backend.blockUser(currentUser.id, user.id); 
          setBlocked(true);
      } catch (e) {
          console.error(e);
          setBlocked(true); // Optimistic
      }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
        <div className="bg-chat-sidebar border border-gray-700 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden relative" onClick={e => e.stopPropagation()}>
            <div className="h-28 bg-gradient-to-br from-blue-900 to-purple-900 relative">
                 <button onClick={onClose} className="absolute top-4 right-4 bg-black/20 hover:bg-black/40 text-white p-2 rounded-full backdrop-blur-sm transition-colors">
                    <X size={20} />
                </button>
            </div>
            
            <div className="px-6 pb-6 -mt-14 relative z-10">
                <div className="flex justify-between items-end mb-4">
                     <img src={user.avatarUrl} alt="Avatar" className="w-28 h-28 rounded-full border-4 border-chat-sidebar bg-gray-800 object-cover" />
                     {user.status === 'online' && (
                         <div className="bg-green-500/10 text-green-400 border border-green-500/50 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-2">Online</div>
                     )}
                </div>

                <div className="mb-6">
                    <h2 className="text-2xl font-bold text-white mb-0.5">{user.username}</h2>
                    <div className="flex items-center gap-2 text-sm text-gray-400">
                        {user.pronouns && <span>{user.pronouns}</span>}
                        {user.pronouns && <span>•</span>}
                        <span>{user.customStatus || user.status}</span>
                    </div>
                </div>
                
                <div className="bg-black/20 rounded-xl p-4 border border-white/5 mb-6">
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">About Me</h3>
                    <p className="text-gray-200 text-sm leading-relaxed whitespace-pre-wrap">
                        {user.bio || "No bio provided."}
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-3 mb-4">
                    <button onClick={onClose} className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl font-medium transition-colors">
                        <MessageSquare size={18} /> Message
                    </button>
                </div>
                
                <div className="flex justify-center pt-4 border-t border-white/10">
                    <button 
                        onClick={handleBlock}
                        className={`text-xs flex items-center gap-1 hover:underline ${blocked ? 'text-green-400' : 'text-red-400'}`}
                    >
                        {blocked ? <UserCheck size={12}/> : <UserMinus size={12}/>}
                        {blocked ? 'User Blocked' : 'Block User'}
                    </button>
                </div>
            </div>
        </div>
    </div>
  );
};

export default UserProfile;
