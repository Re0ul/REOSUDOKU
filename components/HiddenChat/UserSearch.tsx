import React, { useState, useEffect } from 'react';
import { User } from '../../types';
import { Backend } from '../../services/chatService';
import { ArrowLeft, Search, User as UserIcon } from 'lucide-react';

interface Props {
  onSelectUser: (user: User) => void;
  onBack: () => void;
}

const UserSearch: React.FC<Props> = ({ onSelectUser, onBack }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const search = async () => {
      setSearching(true);
      try {
          const users = await Backend.searchUsers(query);
          setResults(users);
      } catch(e) {
          console.error(e);
      } finally {
          setSearching(false);
      }
    };
    
    const timeout = setTimeout(search, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  return (
    <div className="flex flex-col h-full bg-chat-bg">
      <div className="flex items-center p-4 border-b border-chat-sidebar gap-4">
        <button onClick={onBack} className="text-chat-muted hover:text-white transition-colors">
          <ArrowLeft size={24} />
        </button>
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-2.5 text-chat-muted w-5 h-5" />
          <input 
            type="text" 
            placeholder="Search global directory..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-chat-sidebar text-white pl-10 pr-4 py-2 rounded-xl focus:outline-none focus:ring-1 focus:ring-blue-500"
            autoFocus
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {searching ? (
          <div className="p-4 text-center text-chat-muted text-sm">Scanning nodes...</div>
        ) : results.length === 0 ? (
          <div className="p-8 text-center text-chat-muted">
            <UserIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p>No identities found matching "{query}"</p>
          </div>
        ) : (
          results.map(user => (
            <div 
              key={user.id} 
              onClick={() => onSelectUser(user)}
              className="flex items-center p-3 hover:bg-chat-sidebar rounded-xl cursor-pointer transition-colors mb-1"
            >
              <img src={user.avatarUrl} alt={user.username} className="w-10 h-10 rounded-full bg-gray-700" />
              <div className="ml-3">
                <div className="font-semibold text-white">{user.username}</div>
                <div className={`text-xs ${user.status === 'online' ? 'text-green-400' : 'text-gray-500'}`}>
                   {user.status === 'online' ? 'Online' : 'Offline'}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default UserSearch;