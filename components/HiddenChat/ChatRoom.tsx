
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { User, Message, Attachment, CallType } from '../../types';
import { Backend } from '../../services/chatService';
import { ArrowLeft, Send, Image as ImageIcon, CheckCheck, Trash2, Smile, X, CornerUpLeft, StickyNote, Reply, Edit3, Mic, Square, Play, Pause, Paperclip, Video, File, Download, Plus, ZoomIn, Pin, MoreVertical, Copy, Forward, Star, Ban, Volume2, Info, ChevronDown, Search, Phone } from 'lucide-react';
import UserProfile from './UserProfile';

interface Props {
  currentUser: User;
  otherUser: User;
  onBack: () => void;
  onCall?: (type: CallType) => void;
}

const DEFAULT_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '😠', '🔥', '🎉'];
const ALL_EMOJIS = [
  '😀','😃','😄','😁','😆','😅','😂','🤣','😊','😇','🙂','🙃','😉','😌','😍','🥰','😘','😗','😙','😚','😋','😛','😝','😜','🤪','🤨','🧐','🤓','😎','🤩',
  '🥳','😏','😒','😞','😔','😟','😕','🙁','☹️','😣','😖','😫','😩','🥺','😢','😭','😤','😠','😡','🤬','🤯','😳','🥵','🥶','😱','😨','😰','😥','😓','🤗',
  '🤔','🤭','🤫','🤥','😶','😐','😑','😬','🙄','😯','😦','😧','😮','😲','🥱','😴','🤤','😪','😵','🤐','🥴','🤢','🤮','🤧','😷','🤒','🤕','🤑','🤠','😈',
  '👻','💀','☠️','👽','👾','🤖','🎃','😺','👋','✋','🖐','✋','🖖','👌','🤏','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','🖕','👇','👍','👎','✊','👊','🤛','🤜',
  '👏','🙌','👐','🤲','🤝','🙏','✍️','💅','💪','🧠','👀','👁','💋','🩸'
];

const ChatRoom: React.FC<Props> = ({ currentUser, otherUser, onBack, onCall }) => {
  // State
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState<string | null>(null);
  
  // Interaction State
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const [pinnedMessage, setPinnedMessage] = useState<Message | null>(null);
  
  // UI Overlays
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [viewingProfile, setViewingProfile] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<Attachment | null>(null);
  
  // Search
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Audio
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordingIntervalRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Refs
  const scrollRef = useRef<HTMLDivElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  
  // Swipe Logic
  const [swipeOffset, setSwipeOffset] = useState<Record<string, number>>({});
  const touchStartRef = useRef<number | null>(null);
  const swipedMsgIdRef = useRef<string | null>(null);

  const conversationId = Backend.getConversationId(currentUser.id, otherUser.id);

  // --- Synchronization & Lifecycle ---

  useEffect(() => {
    let mounted = true;
    const syncData = async () => {
      try {
        const msgs = await Backend.getMessages(conversationId);
        if (mounted) {
          setMessages(msgs);
          setPinnedMessage(msgs.find(m => m.isPinned) || null);
          setLoading(false);
          // Simulate typing status randomly for immersion if backend doesn't support socket
          if (otherUser.status === 'online' && Math.random() > 0.8) {
              setOtherUserTyping(true);
              setTimeout(() => setOtherUserTyping(false), 3000);
          }
        }
      } catch (e) {}
    };
    syncData();
    Backend.markRead(conversationId, currentUser.id);
    const interval = setInterval(syncData, 2000);
    return () => { mounted = false; clearInterval(interval); };
  }, [conversationId]);

  useEffect(() => {
    if (scrollRef.current && !loading && !isSearching) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 300;
      if (isNearBottom || messages.length < 10) {
        scrollRef.current.scrollTo({ top: scrollHeight, behavior: 'smooth' });
      }
    }
  }, [messages.length, loading, replyTo, isSearching]);

  // --- Handlers ---

  const handleSend = async (content = inputText, type: Message['type'] = 'text', attachments: Attachment[] = []) => {
    if ((!content && attachments.length === 0) && type === 'text') return;
    
    // Reset States
    setReplyTo(null);
    setShowEmojiPicker(false);
    
    if (editingMessage) {
        if (type === 'text') {
            await Backend.editMessage(editingMessage.id, content);
            setMessages(prev => prev.map(m => m.id === editingMessage.id ? { ...m, content, isEdited: true } : m));
            setEditingMessage(null);
            setInputText('');
        }
        return;
    }

    if (type === 'text') setInputText('');

    const tempMsg: Message = {
      id: 'temp-' + Date.now(),
      conversationId,
      senderId: currentUser.id,
      receiverId: otherUser.id,
      content,
      type,
      attachments,
      timestamp: Date.now(),
      reactions: {},
      readBy: [currentUser.id],
      replyToId: replyTo?.id,
      replyToMessage: replyTo || undefined
    };

    setMessages(prev => [...prev, tempMsg]); // Optimistic update

    try {
      await Backend.sendMessage({
          conversationId,
          senderId: currentUser.id,
          receiverId: otherUser.id,
          content,
          type,
          attachments,
          reactions: {},
          replyToId: replyTo?.id
      });
    } catch (e) {
      console.error(e); // Undo optimistic in real app
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, isMedia: boolean) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;

      const attachments: Attachment[] = [];
      const promises = Array.from(files).map((file: File) => new Promise<void>(resolve => {
          const reader = new FileReader();
          reader.onload = (ev) => {
              const fileType = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file';
              attachments.push({
                  id: Math.random().toString(36),
                  type: fileType,
                  url: ev.target?.result as string,
                  name: file.name,
                  size: (file.size / 1024 / 1024).toFixed(2) + ' MB'
              });
              resolve();
          };
          reader.readAsDataURL(file);
      }));

      await Promise.all(promises);
      
      let msgType: Message['type'] = 'file';
      if (isMedia) {
          msgType = attachments.some(a => a.type === 'video') ? 'video' : 'image';
      }

      handleSend(attachments.length > 1 ? `${attachments.length} attachments` : '', msgType, attachments);
      e.target.value = '';
  };

  const handleReaction = async (msgId: string, emoji: string) => {
      // Optimistic
      setMessages(prev => prev.map(m => {
          if (m.id === msgId) {
              const reactions = { ...m.reactions };
              if (reactions[currentUser.id] === emoji) delete reactions[currentUser.id];
              else reactions[currentUser.id] = emoji;
              return { ...m, reactions };
          }
          return m;
      }));
      await Backend.reactToMessage(msgId, currentUser.id, emoji);
      setSelectedMessage(null);
  };

  const handlePin = async (msg: Message) => {
      await Backend.editMessage(msg.id, undefined, !msg.isPinned);
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, isPinned: !m.isPinned } : m));
      setPinnedMessage(msg.isPinned ? null : msg);
      setSelectedMessage(null);
  };

  const handleDelete = async (msgId: string, mode: 'me' | 'everyone') => {
      await Backend.deleteMessage(msgId, mode);
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, isDeleted: true } : m));
      setSelectedMessage(null);
  };

  // --- Audio Recording ---
  const startRecording = async () => {
      try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          
          let mimeType = 'audio/webm';
          if (!MediaRecorder.isTypeSupported('audio/webm')) {
              mimeType = 'audio/mp4'; // Safari fallback
              if (!MediaRecorder.isTypeSupported('audio/mp4')) {
                  mimeType = ''; // Default
              }
          }

          const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
          audioChunksRef.current = [];
          
          recorder.ondataavailable = (e) => {
              if (e.data.size > 0) {
                  audioChunksRef.current.push(e.data);
              }
          };

          recorder.onstop = () => {
             const blob = new Blob(audioChunksRef.current, { type: mimeType || 'audio/webm' });
             const reader = new FileReader();
             reader.readAsDataURL(blob);
             reader.onloadend = () => {
                 const base64data = reader.result as string;
                 if (base64data) {
                    handleSend('', 'audio', [{
                        id: 'audio-'+Date.now(),
                        type: 'audio',
                        url: base64data,
                        name: 'Voice Message',
                        size: 'Audio'
                    }]);
                 }
             };
             stream.getTracks().forEach(track => track.stop());
          };

          recorder.start();
          mediaRecorderRef.current = recorder;
          setIsRecording(true);
          setRecordingTime(0);
          recordingIntervalRef.current = setInterval(() => setRecordingTime(t => t+1), 1000);
      } catch(e) { 
          alert('Microphone access denied. Please allow permission.'); 
          console.error(e);
      }
  };

  const stopRecording = () => {
      if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;
      mediaRecorderRef.current.stop();
      if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
      setIsRecording(false);
  };

  const toggleAudio = (id: string, url: string) => {
      if (playingAudioId === id) {
          audioRef.current?.pause();
          setPlayingAudioId(null);
      } else {
          if (audioRef.current) audioRef.current.pause();
          const audio = new Audio(url);
          audio.onended = () => setPlayingAudioId(null);
          audio.play();
          audioRef.current = audio;
          setPlayingAudioId(id);
      }
  };

  // --- Gestures (Swipe to Reply) ---
  const handleTouchStart = (e: React.TouchEvent, msgId: string) => {
    touchStartRef.current = e.touches[0].clientX;
    swipedMsgIdRef.current = msgId;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartRef.current === null || !swipedMsgIdRef.current) return;
    const diff = e.touches[0].clientX - touchStartRef.current;
    if (diff > 0 && diff < 100) setSwipeOffset({ [swipedMsgIdRef.current]: diff });
  };
  const handleTouchEnd = () => {
    if (swipedMsgIdRef.current && (swipeOffset[swipedMsgIdRef.current] || 0) > 50) {
        const msg = messages.find(m => m.id === swipedMsgIdRef.current);
        if (msg) setReplyTo(msg);
    }
    setSwipeOffset({});
    touchStartRef.current = null;
    swipedMsgIdRef.current = null;
  };

  // --- Rendering Helpers ---
  const renderContentWithGIFs = (content: string) => {
      if (!content) return null;
      // Simple regex to check for image/gif urls
      const urlRegex = /(https?:\/\/[^\s]+?\.(?:png|jpg|jpeg|gif|webp))/gi;
      const parts = content.split(urlRegex);
      
      return parts.map((part, idx) => {
          if (part.match(urlRegex)) {
              return <img key={idx} src={part} alt="GIF" className="max-w-full rounded-lg my-1 max-h-48 block" />;
          }
          return <span key={idx}>{part}</span>;
      });
  };

  const renderAttachments = (msg: Message) => {
    if (!msg.attachments || msg.attachments.length === 0) return null;
    const isGrid = msg.attachments.length > 1;

    return (
        <div className={`grid gap-1 mt-1 ${isGrid ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {msg.attachments.map(att => (
                <div key={att.id} className="relative overflow-hidden rounded-lg">
                    {att.type === 'image' && (
                        <img 
                           src={att.url} 
                           className="w-full h-full object-cover max-h-80 cursor-pointer hover:opacity-90 transition-opacity" 
                           onClick={() => setLightboxMedia(att)}
                        />
                    )}
                    {att.type === 'video' && (
                        <div className="relative cursor-pointer group" onClick={() => setLightboxMedia(att)}>
                             <video src={att.url} className="w-full max-h-80 bg-black" />
                             <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/10 transition-colors">
                                <Play size={32} className="text-white fill-white"/>
                             </div>
                        </div>
                    )}
                    {att.type === 'file' && (
                        <div className="flex items-center gap-3 p-3 bg-black/20 rounded-lg cursor-pointer hover:bg-black/30" onClick={() => {
                            const a = document.createElement('a'); a.href = att.url; a.download = att.name || 'file'; a.click();
                        }}>
                            <File size={24} className="text-blue-400" />
                            <div className="flex-1 min-w-0">
                                <div className="font-bold truncate text-sm text-white">{att.name}</div>
                                <div className="text-xs text-gray-400">{att.size}</div>
                            </div>
                            <Download size={16} className="text-gray-400" />
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
  };

  const filteredMessages = messages.filter(m => {
      if (!isSearching || !searchQuery) return true;
      return m.content?.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="flex flex-col h-full bg-chat-bg relative font-sans">
        {/* Overlays */}
        {viewingProfile && (
            <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm animate-fade-in">
                <UserProfile user={otherUser} onClose={() => setViewingProfile(false)} currentUser={currentUser} />
            </div>
        )}

        {lightboxMedia && (
            <div className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center p-4 animate-fade-in">
                <button className="absolute top-4 right-4 text-white/80 hover:text-white p-2" onClick={() => setLightboxMedia(null)}><X size={32}/></button>
                {lightboxMedia.type === 'image' ? (
                    <img src={lightboxMedia.url} className="max-w-full max-h-full rounded shadow-2xl" />
                ) : (
                    <video src={lightboxMedia.url} controls autoPlay className="max-w-full max-h-full rounded" />
                )}
                <div className="absolute bottom-10 text-white text-center">
                    <p className="font-bold">{lightboxMedia.name}</p>
                    <a href={lightboxMedia.url} download={lightboxMedia.name} className="inline-flex items-center gap-2 mt-2 bg-white/20 hover:bg-white/30 px-4 py-2 rounded-full transition-colors text-sm">
                        <Download size={16}/> Save to Device
                    </a>
                </div>
            </div>
        )}

        {/* Header */}
        <div className="flex flex-col z-20 bg-chat-bg/95 backdrop-blur border-b border-chat-sidebar shadow-md">
            <div className="flex items-center p-3 h-16">
                <button onClick={onBack} className="mr-2 p-2 text-chat-muted hover:text-white rounded-full hover:bg-chat-sidebar transition-colors">
                    <ArrowLeft size={20} />
                </button>
                
                {isSearching ? (
                     <div className="flex-1 flex items-center bg-chat-sidebar rounded-lg px-3 py-1 mr-2">
                        <input 
                            autoFocus
                            type="text" 
                            placeholder="Search in chat..."
                            className="bg-transparent border-none outline-none text-white w-full text-sm py-1"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        <button onClick={() => { setIsSearching(false); setSearchQuery(''); }} className="text-gray-400 hover:text-white"><X size={16}/></button>
                     </div>
                ) : (
                    <div className="flex items-center flex-1 cursor-pointer group min-w-0" onClick={() => setViewingProfile(true)}>
                        <div className="relative shrink-0">
                            <img src={otherUser.avatarUrl} alt={otherUser.username} className="w-10 h-10 rounded-full bg-gray-700 object-cover border border-chat-sidebar group-hover:border-blue-500 transition-colors" />
                            {otherUser.status === 'online' && <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-chat-bg"></span>}
                        </div>
                        <div className="ml-3 truncate">
                            <h2 className="font-bold text-white text-sm flex items-center gap-2 truncate">
                                {otherUser.username} 
                                {otherUser.status === 'busy' && <span className="text-[10px] bg-red-500/20 text-red-400 px-1 rounded">BUSY</span>}
                            </h2>
                            <div className="text-xs text-chat-muted flex items-center gap-1">
                                {otherUserTyping ? (
                                    <span className="text-green-400 font-bold animate-pulse">typing...</span>
                                ) : (
                                    <span className="truncate">{otherUser.customStatus || (otherUser.status === 'online' ? 'Online' : 'Last seen recently')}</span>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => onCall?.('audio')} className="p-2 text-chat-muted hover:text-white hover:bg-chat-sidebar rounded-full"><Phone size={20} /></button>
                    <button onClick={() => onCall?.('video')} className="p-2 text-chat-muted hover:text-white hover:bg-chat-sidebar rounded-full"><Video size={20} /></button>
                    <div className="w-px h-6 bg-gray-700 mx-1"></div>
                    <button onClick={() => setIsSearching(!isSearching)} className="p-2 text-chat-muted hover:text-white hover:bg-chat-sidebar rounded-full"><Search size={20} /></button>
                    <button className="p-2 text-chat-muted hover:text-white hover:bg-chat-sidebar rounded-full"><MoreVertical size={20} /></button>
                </div>
            </div>
            {/* Pinned Message */}
            {pinnedMessage && (
                <div 
                    onClick={() => {
                        const el = document.getElementById(`msg-${pinnedMessage.id}`);
                        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el?.classList.add('bg-yellow-500/10');
                        setTimeout(() => el?.classList.remove('bg-yellow-500/10'), 1000);
                    }}
                    className="flex items-center justify-between px-4 py-1 bg-chat-sidebar/50 text-xs text-chat-muted cursor-pointer hover:bg-chat-sidebar border-t border-gray-800"
                >
                    <div className="flex items-center gap-2 truncate">
                        <Pin size={12} className="text-yellow-500 fill-yellow-500" />
                        <span className="font-bold text-white">Pinned:</span>
                        <span className="truncate max-w-[200px]">{pinnedMessage.content || 'Attachment'}</span>
                    </div>
                    <ChevronDown size={12} />
                </div>
            )}
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1 no-scrollbar z-0 relative" ref={scrollRef}>
             <div className="absolute inset-x-0 -z-10 h-full opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at center, #3b82f6 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
            
            {filteredMessages.map((msg, i) => {
                const isMe = msg.senderId === currentUser.id;
                const prevMsg = filteredMessages[i-1];
                const isGrouped = prevMsg && prevMsg.senderId === msg.senderId && (msg.timestamp - prevMsg.timestamp < 300000);
                const showMenu = selectedMessage === msg.id;
                
                if (msg.isDeleted) {
                    return (
                        <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} my-1`}>
                            <div className="text-xs text-gray-600 italic border border-dashed border-gray-700 px-3 py-1 rounded-full flex items-center gap-1">
                                <Ban size={10} /> Message deleted
                            </div>
                        </div>
                    );
                }

                return (
                    <div 
                        key={msg.id} 
                        id={`msg-${msg.id}`}
                        className={`group relative flex flex-col ${isMe ? 'items-end' : 'items-start'} ${isGrouped ? 'mt-0.5' : 'mt-4'}`}
                        onTouchStart={(e) => handleTouchStart(e, msg.id)}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                    >
                        <div 
                           className="relative max-w-[85%] md:max-w-[70%] transition-transform duration-200 ease-out"
                           style={{ transform: `translateX(${swipeOffset[msg.id] || 0}px)` }}
                        >
                            {/* Swipe Indicator */}
                            {(swipeOffset[msg.id] || 0) > 30 && (
                                <div className="absolute -left-10 top-1/2 -translate-y-1/2 text-blue-500">
                                    <Reply size={24} className="animate-pulse" />
                                </div>
                            )}

                             {/* Context Info (Reply/Forward) */}
                             {msg.replyToMessage && (
                                <div className={`text-xs mb-1 mx-1 flex items-center gap-2 opacity-75 cursor-pointer hover:opacity-100 ${isMe ? 'flex-row-reverse' : ''}`}
                                     onClick={() => document.getElementById(`msg-${msg.replyToId}`)?.scrollIntoView({behavior: 'smooth'})}
                                >
                                    <div className={`h-8 w-1 rounded-full ${isMe ? 'bg-blue-300' : 'bg-purple-400'}`}></div>
                                    <div className="bg-black/20 p-1 px-2 rounded-lg max-w-[200px] truncate">
                                        <span className="font-bold block text-[10px]">{msg.replyToMessage.senderId === currentUser.id ? 'You' : otherUser.username}</span>
                                        {msg.replyToMessage.content || 'Media'}
                                    </div>
                                </div>
                             )}
                             {msg.forwardedFrom && (
                                 <div className="text-[10px] text-gray-400 flex items-center gap-1 mb-1 mx-2">
                                     <Forward size={10} /> Forwarded
                                 </div>
                             )}

                            {/* Bubble */}
                            <div 
                                onContextMenu={(e) => { e.preventDefault(); setSelectedMessage(msg.id); }}
                                className={`
                                    relative px-3 py-2 shadow-sm text-[15px] leading-relaxed break-words
                                    ${isMe ? 'bg-chat-bubbleSelf text-white rounded-2xl rounded-tr-none' : 'bg-chat-bubbleOther text-chat-text rounded-2xl rounded-tl-none'}
                                    ${(msg.attachments?.length??0) > 0 ? 'min-w-[200px]' : ''}
                                    ${showMenu ? 'ring-2 ring-yellow-400/50' : ''}
                                `}
                            >
                                {/* Text Content */}
                                {msg.content && <p className="whitespace-pre-wrap">{renderContentWithGIFs(msg.content)}</p>}
                                
                                {/* Attachments */}
                                {renderAttachments(msg)}

                                {/* Audio Player */}
                                {msg.type === 'audio' && msg.attachments?.[0] && (
                                    <div className="flex items-center gap-3 py-1 pr-2 min-w-[200px]">
                                        <button onClick={() => toggleAudio(msg.id, msg.attachments![0].url)} className={`p-2 rounded-full transition-transform active:scale-95 ${isMe?'bg-white/20 hover:bg-white/30':'bg-black/20 hover:bg-black/30'}`}>
                                            {playingAudioId === msg.id ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}
                                        </button>
                                        <div className="flex flex-col flex-1 gap-1">
                                            <div className="h-1 bg-black/20 rounded-full overflow-hidden w-full">
                                                <div className={`h-full ${isMe?'bg-white':'bg-blue-400'} ${playingAudioId===msg.id ? 'animate-[width_10s_linear_infinite] w-full' : 'w-0'}`}></div>
                                            </div>
                                            <span className="text-[10px] opacity-70 font-mono">Voice Message</span>
                                        </div>
                                    </div>
                                )}

                                {/* Metadata Footer */}
                                <div className={`flex items-center justify-end gap-1 mt-1 select-none ${isMe?'text-blue-200':'text-gray-400'}`}>
                                    {msg.isStarred && <Star size={10} className="fill-yellow-400 text-yellow-400" />}
                                    {msg.isEdited && <span className="text-[10px]">(edited)</span>}
                                    <span className="text-[10px]">{new Date(msg.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                                    {isMe && (
                                        <div className="flex">
                                           <CheckCheck size={14} className={msg.readBy.includes(otherUser.id) ? 'text-blue-300' : 'opacity-50'} />
                                        </div>
                                    )}
                                </div>

                                {/* Reactions */}
                                {Object.keys(msg.reactions).length > 0 && (
                                    <div className={`absolute -bottom-2 z-10 ${isMe?'left-0 -translate-x-full pr-2':'right-0 translate-x-full pl-2'} flex items-center`}>
                                        <div className="bg-chat-sidebar/90 backdrop-blur border border-gray-700 rounded-full px-1.5 py-0.5 shadow-lg flex gap-0.5 scale-90">
                                            {Object.entries(msg.reactions).map(([uid, r], idx) => (
                                                <span key={idx} className="text-sm hover:scale-150 transition-transform cursor-pointer" title={uid === currentUser.id ? 'You' : otherUser.username}>{r}</span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Context Menu Overlay */}
                            {showMenu && (
                                <>
                                <div className="fixed inset-0 z-20" onClick={() => setSelectedMessage(null)}></div>
                                <div className={`absolute z-30 ${isMe ? 'right-0 origin-top-right' : 'left-0 origin-top-left'} top-full mt-2 bg-chat-sidebar/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl p-1 animate-slide-up min-w-[220px] flex flex-col gap-1 overflow-hidden`}>
                                    {/* Quick Reactions */}
                                    <div className="flex justify-between p-2 bg-black/20 rounded-lg mb-1">
                                        {DEFAULT_REACTIONS.slice(0, 5).map(r => (
                                            <button key={r} onClick={() => handleReaction(msg.id, r)} className="text-xl hover:scale-125 transition-transform active:scale-90">{r}</button>
                                        ))}
                                        <button onClick={() => setShowEmojiPicker(true)} className="bg-white/10 rounded-full w-6 h-6 flex items-center justify-center text-xs text-white hover:bg-white/20">+</button>
                                    </div>
                                    
                                    {/* Actions */}
                                    <button onClick={() => { setReplyTo(msg); setSelectedMessage(null); }} className="flex items-center gap-3 p-2.5 hover:bg-white/10 rounded-lg text-sm text-gray-200 transition-colors w-full text-left"><Reply size={16}/> Reply</button>
                                    {isMe && msg.type === 'text' && <button onClick={() => { setEditingMessage(msg); setInputText(msg.content); setSelectedMessage(null); }} className="flex items-center gap-3 p-2.5 hover:bg-white/10 rounded-lg text-sm text-gray-200 transition-colors w-full text-left"><Edit3 size={16}/> Edit</button>}
                                    <button onClick={() => { navigator.clipboard.writeText(msg.content); setSelectedMessage(null); }} className="flex items-center gap-3 p-2.5 hover:bg-white/10 rounded-lg text-sm text-gray-200 transition-colors w-full text-left"><Copy size={16}/> Copy Text</button>
                                    <button onClick={() => handlePin(msg)} className="flex items-center gap-3 p-2.5 hover:bg-white/10 rounded-lg text-sm text-gray-200 transition-colors w-full text-left"><Pin size={16}/> {msg.isPinned ? 'Unpin' : 'Pin'}</button>
                                    <button onClick={() => { /* Forward logic */ setSelectedMessage(null); }} className="flex items-center gap-3 p-2.5 hover:bg-white/10 rounded-lg text-sm text-gray-200 transition-colors w-full text-left"><Forward size={16}/> Forward</button>
                                    
                                    <div className="h-px bg-white/10 my-1"></div>
                                    
                                    {isMe && <button onClick={() => handleDelete(msg.id, 'me')} className="flex items-center gap-3 p-2.5 hover:bg-white/10 rounded-lg text-sm text-red-400 transition-colors w-full text-left"><Trash2 size={16}/> Delete for me</button>}
                                    {isMe && <button onClick={() => handleDelete(msg.id, 'everyone')} className="flex items-center gap-3 p-2.5 hover:bg-white/10 rounded-lg text-sm text-red-400 transition-colors w-full text-left"><Trash2 size={16}/> Delete for everyone</button>}
                                </div>
                                </>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>

        {/* Typing Indicator */}
        {otherUserTyping && (
             <div className="px-4 py-2 text-xs text-gray-500 italic flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce delay-75"></span>
                <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce delay-150"></span>
                {otherUser.username} is typing...
             </div>
        )}

        {/* Input Area */}
        <div className="bg-chat-bg p-2 md:p-3 border-t border-chat-sidebar z-20">
             {/* Reply/Edit Context */}
            {(replyTo || editingMessage) && (
                <div className="flex items-center justify-between bg-chat-sidebar/50 backdrop-blur p-2 rounded-lg mb-2 border-l-4 border-blue-500 animate-slide-up">
                    <div className="flex-1 min-w-0 mr-2">
                        <span className="font-bold text-blue-400 text-xs block mb-0.5">
                            {editingMessage ? 'Editing Message' : `Replying to ${replyTo?.senderId === currentUser.id ? 'You' : otherUser.username}`}
                        </span>
                        <div className="text-gray-300 text-sm truncate opacity-80">
                            {editingMessage?.content || replyTo?.content || (replyTo?.attachments?.length ? '📷 Attachment' : '')}
                        </div>
                    </div>
                    <button onClick={() => { setReplyTo(null); setEditingMessage(null); setInputText(''); }} className="p-1 hover:bg-white/10 rounded"><X size={16} className="text-gray-400"/></button>
                </div>
            )}
            
            <input type="file" multiple ref={mediaInputRef} hidden accept="image/*,video/*" onChange={e => handleFileUpload(e, true)} />
            <input type="file" multiple ref={fileInputRef} hidden accept="*" onChange={e => handleFileUpload(e, false)} />

            {/* Emoji Picker */}
            {showEmojiPicker && (
                <div className="absolute bottom-20 right-4 w-80 h-72 bg-chat-sidebar border border-gray-700 rounded-2xl shadow-2xl p-2 flex flex-col animate-slide-up z-40">
                    <div className="flex gap-2 pb-2 mb-2 border-b border-gray-700 overflow-x-auto no-scrollbar">
                         <span className="text-xs text-gray-500 uppercase font-bold px-2">Smileys & People</span>
                    </div>
                    <div className="flex-1 overflow-y-auto grid grid-cols-8 content-start gap-1 custom-scrollbar">
                        {ALL_EMOJIS.map(e => (
                            <button key={e} onClick={() => setInputText(p => p+e)} className="hover:bg-white/10 rounded text-xl p-1.5 transition-colors">{e}</button>
                        ))}
                    </div>
                </div>
            )}

            {/* Main Input Bar */}
            <div className="flex items-end gap-2">
                {isRecording ? (
                    <div className="flex-1 flex items-center gap-4 bg-chat-sidebar p-3 rounded-2xl animate-fade-in border border-red-500/30">
                        <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-[0_0_10px_red]" />
                        <span className="font-mono text-white flex-1">{Math.floor(recordingTime/60)}:{String(recordingTime%60).padStart(2,'0')}</span>
                        <span className="text-xs text-gray-500 uppercase tracking-wider animate-pulse">Recording...</span>
                        <button onClick={() => { stopRecording(); setIsRecording(false); }} className="p-2 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-full"><Trash2 size={20}/></button>
                        <button onClick={stopRecording} className="bg-blue-600 text-white p-2 rounded-full hover:bg-blue-500 shadow-lg transition-transform active:scale-90"><Send size={18} className="ml-0.5"/></button>
                    </div>
                ) : (
                    <>
                        {/* New Upload Buttons */}
                        <div className="flex gap-1">
                            <button onClick={() => mediaInputRef.current?.click()} className="p-3 rounded-full text-chat-muted hover:text-blue-400 hover:bg-chat-sidebar transition-all active:scale-95" title="Images & Video">
                                <ImageIcon size={24}/>
                            </button>
                            <button onClick={() => fileInputRef.current?.click()} className="p-3 rounded-full text-chat-muted hover:text-green-400 hover:bg-chat-sidebar transition-all active:scale-95" title="File">
                                <Paperclip size={24}/>
                            </button>
                        </div>
                        
                        <div className="flex-1 bg-chat-sidebar rounded-2xl flex items-end min-h-[48px] px-1 relative border border-transparent focus-within:border-blue-500/50 transition-colors">
                            <textarea
                                ref={inputRef}
                                value={inputText}
                                onChange={e => { 
                                    setInputText(e.target.value); 
                                    setIsTyping(true); 
                                    // Auto-grow
                                    e.target.style.height = 'auto';
                                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                                }}
                                onKeyDown={e => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                                placeholder="Message..."
                                className="flex-1 bg-transparent border-none focus:outline-none text-white py-3 px-3 max-h-32 resize-none leading-relaxed custom-scrollbar"
                                rows={1}
                            />
                            <button onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="text-gray-400 hover:text-yellow-400 p-3 rounded-full hover:bg-white/5 transition-colors mb-0.5">
                                <Smile size={20} />
                            </button>
                        </div>

                        {inputText.trim() || lightboxMedia ? (
                            <button onClick={() => handleSend()} className="p-3 bg-blue-600 text-white rounded-full hover:bg-blue-500 transition-all shadow-lg active:scale-90 flex items-center justify-center">
                                {editingMessage ? <CheckCheck size={20} /> : <Send size={20} className="ml-0.5" />}
                            </button>
                        ) : (
                            <button onClick={startRecording} className="p-3 bg-chat-sidebar text-chat-muted rounded-full hover:bg-gray-700 hover:text-white transition-all active:scale-95">
                                <Mic size={20} />
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
        
        <style>{`
            /* Custom Scrollbar for Emoji & Textarea */
            .custom-scrollbar::-webkit-scrollbar { width: 4px; }
            .custom-scrollbar::-webkit-scrollbar-thumb { background: #4b5563; border-radius: 4px; }
            .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        `}</style>
    </div>
  );
};

export default ChatRoom;
