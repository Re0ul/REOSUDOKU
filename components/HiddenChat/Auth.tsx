import React, { useState } from 'react';
import { MockBackend, Backend } from '../../services/chatService';
import { User } from '../../types';
import { Lock, User as UserIcon, ArrowRight, Loader2, Heart } from 'lucide-react';

interface Props {
  onLogin: (user: User) => void;
  onExit: () => void;
}

const Auth: React.FC<Props> = ({ onLogin, onExit }) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      let user;
      if (isRegistering) {
        user = await Backend.register(username, password);
      } else {
        user = await Backend.login(username, password);
      }
      onLogin(user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full w-full bg-chat-bg flex flex-col items-center justify-center p-6 animate-fade-in relative">
      <button 
        onClick={onExit} 
        className="absolute top-4 left-4 text-chat-muted hover:text-white"
      >
        Close System
      </button>

      <div className="w-full max-w-sm flex-1 flex flex-col justify-center">
        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-blue-500/20">
            <Lock className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">
            {isRegistering ? 'Create Identity' : 'System Access'}
          </h1>
          <p className="text-chat-muted text-sm text-center">
            Secure Gateway
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="relative">
              <UserIcon className="absolute left-3 top-3.5 text-chat-muted w-5 h-5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="w-full bg-chat-sidebar text-white pl-10 pr-4 py-3 rounded-xl border border-chat-bubbleOther focus:border-blue-500 focus:outline-none transition-all"
                required
              />
            </div>
          </div>
          <div>
            <div className="relative">
              <Lock className="absolute left-3 top-3.5 text-chat-muted w-5 h-5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full bg-chat-sidebar text-white pl-10 pr-4 py-3 rounded-xl border border-chat-bubbleOther focus:border-blue-500 focus:outline-none transition-all"
                required
              />
            </div>
          </div>

          {error && (
            <div className="text-red-500 text-sm text-center bg-red-500/10 py-2 rounded-lg">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl flex items-center justify-center space-x-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <span>{isRegistering ? 'Initialize' : 'Connect'}</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 text-center">
          <button
            onClick={() => setIsRegistering(!isRegistering)}
            className="text-chat-muted hover:text-white text-sm transition-colors"
          >
            {isRegistering ? 'Already have an ID? Login' : 'Need a secure ID? Register'}
          </button>
        </div>
      </div>

      <div className="w-full py-6 flex justify-center items-center text-chat-muted text-xs opacity-70">
        <span className="flex items-center gap-1">
          Made with <Heart size={12} className="text-red-500 fill-red-500" /> by Re0ul
        </span>
      </div>
    </div>
  );
};

export default Auth;