
import React, { useState, useRef } from 'react';
import { User } from '../../types';
import { Backend } from '../../services/chatService';
import { X, Camera, Save, Loader2, RefreshCw, Palette } from 'lucide-react';

interface Props {
  user: User;
  onClose: () => void;
  onUpdate: (user: User) => void;
}

const ProfileEditor: React.FC<Props> = ({ user, onClose, onUpdate }) => {
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio || '');
  const [pronouns, setPronouns] = useState(user.pronouns || '');
  const [customStatus, setCustomStatus] = useState(user.customStatus || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    if (!username.trim()) return;
    setLoading(true);
    try {
      const updatedUser = await Backend.updateUser(user.id, {
        username,
        avatarUrl,
        bio,
        pronouns,
        customStatus
      });
      onUpdate(updatedUser);
      onClose();
    } catch (e) {
      alert('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const generateRandomAvatar = () => {
    const seed = Math.random().toString(36).substring(7);
    setAvatarUrl(`https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) setAvatarUrl(ev.target.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-chat-sidebar border border-gray-700 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-4 border-b border-gray-700 bg-chat-bg/50">
          <h2 className="text-white font-bold text-lg">Edit Profile</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center overflow-y-auto no-scrollbar">
          <div className="relative group mb-6">
            <img src={avatarUrl} alt="Avatar" className="w-24 h-24 rounded-full border-4 border-chat-bg bg-gray-800 object-cover" />
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white" onClick={() => fileInputRef.current?.click()}>
              <Camera size={24} />
            </div>
            <button onClick={generateRandomAvatar} className="absolute -bottom-1 -right-1 bg-blue-600 p-2 rounded-full text-white hover:bg-blue-700 shadow-lg" title="Randomize">
              <RefreshCw size={14} />
            </button>
            <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload}/>
          </div>

          <div className="w-full space-y-4">
            <div className="space-y-1">
              <label className="text-xs text-gray-400 uppercase font-bold tracking-wider ml-1">Display Name</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full bg-black/20 border border-gray-700 rounded-xl p-3 text-white focus:border-blue-500 focus:outline-none transition-colors"/>
            </div>
            
            <div className="space-y-1">
              <label className="text-xs text-gray-400 uppercase font-bold tracking-wider ml-1">Custom Status</label>
              <input type="text" value={customStatus} onChange={(e) => setCustomStatus(e.target.value)} placeholder="What are you doing?" className="w-full bg-black/20 border border-gray-700 rounded-xl p-3 text-white focus:border-blue-500 focus:outline-none transition-colors"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-gray-400 uppercase font-bold tracking-wider ml-1">Pronouns</label>
              <input type="text" value={pronouns} onChange={(e) => setPronouns(e.target.value)} placeholder="e.g. they/them" className="w-full bg-black/20 border border-gray-700 rounded-xl p-3 text-white focus:border-blue-500 focus:outline-none transition-colors"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-gray-400 uppercase font-bold tracking-wider ml-1">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} className="w-full bg-black/20 border border-gray-700 rounded-xl p-3 text-white focus:border-blue-500 focus:outline-none transition-colors min-h-[100px] resize-none" placeholder="Tell us about yourself..."/>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-gray-700 bg-chat-bg/50 flex justify-between items-center">
            <button className="p-2 text-gray-400 hover:text-white" title="Theme (Coming Soon)"><Palette size={20}/></button>
            <button onClick={handleSave} disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-xl font-medium flex items-center transition-all disabled:opacity-50">
                {loading ? <Loader2 size={18} className="animate-spin mr-2" /> : <Save size={18} className="mr-2" />}
                Save
            </button>
        </div>
      </div>
    </div>
  );
};

export default ProfileEditor;
