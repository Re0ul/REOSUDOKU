
// Sudoku Types
export type CellValue = number | null;
export interface Cell {
  value: CellValue;
  isGiven: boolean; 
  isError?: boolean;
  notes?: number[];
  row: number;
  col: number;
}
export type Grid = Cell[][];
export type Difficulty = 'Practice' | 'Easy' | 'Medium' | 'Hard';

export interface DifficultyConfig {
  name: Difficulty;
  maxMistakes: number; // -1 for unlimited
  maxHints: number; // -1 for unlimited
}

// Chat/Auth Types
export interface Attachment {
  id: string;
  type: 'image' | 'video' | 'audio' | 'file';
  url: string; // Base64 or URL
  name?: string;
  size?: string;
}

export interface User {
  id: string;
  username: string;
  avatarUrl?: string;
  status: 'online' | 'offline' | 'typing' | 'busy' | 'gaming' | 'work';
  customStatus?: string;
  lastSeen: number;
  bio?: string;
  pronouns?: string;
  themePreference?: 'dark' | 'light' | 'amoled';
  bubbleColor?: string;
  blockedUsers?: string[];
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content: string; 
  attachments?: Attachment[];
  type: 'text' | 'image' | 'audio' | 'video' | 'file' | 'system'; 
  timestamp: number;
  reactions: Record<string, string>; // userId -> emoji
  replyToId?: string;
  replyToMessage?: Message; // Hydrated for UI
  isDeleted?: boolean;
  isEdited?: boolean;
  isPinned?: boolean;
  isStarred?: boolean;
  readBy: string[];
  forwardedFrom?: string;
}

export interface Conversation {
  id: string; 
  participants: string[]; 
  lastMessage?: Message;
  unreadCount: number;
  otherUser?: User; 
  pinnedMessageId?: string;
  isMuted?: boolean;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

// WebRTC / Calling
export type CallType = 'video' | 'audio';

export interface CallSignal {
  type: 'offer' | 'answer' | 'candidate';
  data: any; // SDP or ICE candidate
  senderId: string;
  timestamp: number;
}

export interface Call {
  id: string;
  callerId: string;
  receiverId: string;
  type: CallType;
  status: 'offering' | 'active' | 'ended' | 'rejected';
  startTime: number;
}

export const BACKEND_IP = "168.220.234.173";
export const API_URL = `http://${BACKEND_IP}:3000`;
export const USE_MOCK_BACKEND = true;
