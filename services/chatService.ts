
import { User, Message, Conversation, BACKEND_IP, API_URL, USE_MOCK_BACKEND, Call, CallSignal, CallType } from '../types';

// =========================================================
// MOCK BACKEND (Local Storage Simulation)
// =========================================================

const DELAY_MS = 300; 

const getStored = <T>(key: string, defaultVal: T): T => {
  const item = localStorage.getItem(key);
  try {
    return item ? JSON.parse(item) : defaultVal;
  } catch (e) {
    return defaultVal;
  }
};

const setStored = (key: string, val: any) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e: any) {
    if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      console.warn('Storage quota exceeded. Attempting cleanup...');
      if (key === 'reo_messages') {
        const msgs = getStored<Message[]>('reo_messages', []);
        const kept = msgs.slice(-30); 
        try {
          localStorage.setItem(key, JSON.stringify(kept));
          return;
        } catch (retry) {}
      }
    }
  }
};

export const MockBackend = {
  // AUTH
  async register(username: string, password: string): Promise<User> {
    await new Promise(r => setTimeout(r, DELAY_MS));
    const users = getStored<User[]>('reo_users', []);
    if (users.find(u => u.username === username)) {
      throw new Error('Username taken');
    }
    const newUser: User = {
      id: `user_${Date.now()}`,
      username,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
      status: 'online',
      lastSeen: Date.now(),
      bio: 'New to ReoSudoku',
      pronouns: '',
      blockedUsers: []
    };
    const creds = getStored<Record<string, string>>('reo_creds', {});
    creds[username] = password; 
    setStored('reo_creds', creds);
    users.push(newUser);
    setStored('reo_users', users);
    return newUser;
  },

  async login(username: string, password: string): Promise<User> {
    await new Promise(r => setTimeout(r, DELAY_MS));
    const creds = getStored<Record<string, string>>('reo_creds', {});
    if (creds[username] !== password) {
      throw new Error('Invalid credentials');
    }
    const users = getStored<User[]>('reo_users', []);
    const user = users.find(u => u.username === username);
    if (!user) throw new Error('User not found');
    user.status = 'online';
    setStored('reo_users', users.map(u => u.id === user.id ? user : u));
    return user;
  },

  async updateUser(userId: string, updates: Partial<User>): Promise<User> {
    await new Promise(r => setTimeout(r, DELAY_MS));
    const users = getStored<User[]>('reo_users', []);
    const index = users.findIndex(u => u.id === userId);
    if (index === -1) throw new Error('User not found');
    const updatedUser = { ...users[index], ...updates };
    users[index] = updatedUser;
    setStored('reo_users', users);
    return updatedUser;
  },

  async blockUser(currentUserId: string, userIdToBlock: string): Promise<void> {
      await new Promise(r => setTimeout(r, DELAY_MS));
      const users = getStored<User[]>('reo_users', []);
      const index = users.findIndex(u => u.id === currentUserId);
      if (index !== -1) {
          const user = users[index];
          if (!user.blockedUsers) user.blockedUsers = [];
          if (!user.blockedUsers.includes(userIdToBlock)) {
              user.blockedUsers.push(userIdToBlock);
              users[index] = user;
              setStored('reo_users', users);
          }
      }
  },

  async searchUsers(query: string): Promise<User[]> {
    await new Promise(r => setTimeout(r, DELAY_MS));
    const users = getStored<User[]>('reo_users', []);
    if (!query) return users;
    return users.filter(u => u.username.toLowerCase().includes(query.toLowerCase()));
  },

  getConversationId(userId1: string, userId2: string): string {
    return [userId1, userId2].sort().join('_');
  },

  async getConversations(currentUserId: string): Promise<Conversation[]> {
    const allMessages = getStored<Message[]>('reo_messages', []);
    const users = getStored<User[]>('reo_users', []);
    const conversationMap = new Map<string, Conversation>();
    const sortedMessages = [...allMessages].sort((a, b) => b.timestamp - a.timestamp);

    for (const msg of sortedMessages) {
        if (msg.senderId === currentUserId || msg.receiverId === currentUserId) {
            const convId = msg.conversationId;
            if (!conversationMap.has(convId)) {
                const otherUserId = msg.senderId === currentUserId ? msg.receiverId : msg.senderId;
                const otherUser = users.find(u => u.id === otherUserId) || {
                    id: otherUserId,
                    username: 'Unknown',
                    avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherUserId}`,
                    status: 'offline',
                    lastSeen: 0
                } as User;

                conversationMap.set(convId, {
                    id: convId,
                    participants: [msg.senderId, msg.receiverId],
                    lastMessage: msg,
                    unreadCount: 0,
                    otherUser: otherUser
                });
            }
            const conv = conversationMap.get(convId)!;
            if (msg.senderId !== currentUserId && !msg.readBy.includes(currentUserId)) {
                conv.unreadCount++;
            }
        }
    }
    return Array.from(conversationMap.values());
  },

  async getMessages(conversationId: string, limit = 50): Promise<Message[]> {
    const all = getStored<Message[]>('reo_messages', []);
    return all
      .filter(m => m.conversationId === conversationId && !m.isDeleted)
      .sort((a, b) => a.timestamp - b.timestamp)
      .slice(-limit);
  },

  async sendMessage(msg: Omit<Message, 'id' | 'timestamp' | 'readBy' | 'isDeleted'>): Promise<Message> {
    await new Promise(r => setTimeout(r, 100));
    const all = getStored<Message[]>('reo_messages', []);
    const newMsg: Message = {
      ...msg,
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      readBy: [msg.senderId],
      reactions: {}
    };
    all.push(newMsg);
    setStored('reo_messages', all);
    return newMsg;
  },

  async editMessage(messageId: string, content?: string, isPinned?: boolean): Promise<Message> {
    const all = getStored<Message[]>('reo_messages', []);
    const index = all.findIndex(m => m.id === messageId);
    if (index === -1) throw new Error('Message not found');
    
    const updates: any = {};
    if (content !== undefined) {
        updates.content = content;
        updates.isEdited = true;
    }
    if (isPinned !== undefined) {
        updates.isPinned = isPinned;
    }
    
    all[index] = { ...all[index], ...updates };
    setStored('reo_messages', all);
    return all[index];
  },

  async markRead(conversationId: string, userId: string) {
    const all = getStored<Message[]>('reo_messages', []);
    let changed = false;
    const updated = all.map(m => {
      if (m.conversationId === conversationId && m.senderId !== userId && !m.readBy.includes(userId)) {
        changed = true;
        return { ...m, readBy: [...m.readBy, userId] };
      }
      return m;
    });
    if (changed) setStored('reo_messages', updated);
  },
  
  async reactToMessage(messageId: string, userId: string, emoji: string) {
    const all = getStored<Message[]>('reo_messages', []);
    const updated = all.map(m => {
      if (m.id === messageId) {
        const reactions = { ...m.reactions };
        if (reactions[userId] === emoji) {
             delete reactions[userId];
        } else {
            reactions[userId] = emoji;
        }
        return { ...m, reactions };
      }
      return m;
    });
    setStored('reo_messages', updated);
  },

  async deleteMessage(messageId: string, mode: 'me' | 'everyone' = 'me') {
     const all = getStored<Message[]>('reo_messages', []);
     const updated = all.map(m => m.id === messageId ? { ...m, isDeleted: true } : m);
     setStored('reo_messages', updated);
  },

  async getUser(userId: string): Promise<User | undefined> {
    const users = getStored<User[]>('reo_users', []);
    return users.find(u => u.id === userId);
  },

  async setTyping(isTyping: boolean) { return; },

  // --- Calling (Mock) ---
  async initiateCall(receiverId: string, type: CallType): Promise<Call> {
      const calls = getStored<any[]>('reo_calls', []);
      const user = getStored<User[]>('reo_users', []).find(u => u.id === receiverId); // We assume current user known by caller context
      // Simplified: callerID is not passed here in mock but in real it is from token. 
      // We'll hack for mock:
      const callerId = 'current_user_hack'; 

      const newCall: any = {
          id: `call_${Date.now()}`,
          callerId: callerId, // In Mock context this might fail if we don't have current User ID accessible easily
          receiverId,
          type,
          status: 'offering',
          startTime: Date.now(),
          signals: []
      };
      calls.push(newCall);
      setStored('reo_calls', calls);
      return newCall;
  },
  
  async checkIncomingCalls(userId: string): Promise<Call | null> {
      const calls = getStored<any[]>('reo_calls', []);
      const call = calls.find(c => c.receiverId === userId && c.status === 'offering');
      if (call) {
          // In mock, verify user still exists?
          const caller = await MockBackend.getUser(call.callerId) || { username: 'Unknown', id: call.callerId } as User;
          return { ...call, caller };
      }
      return null;
  },
  
  async sendSignal(callId: string, type: string, data: any, userId: string): Promise<void> {
      const calls = getStored<any[]>('reo_calls', []);
      const call = calls.find(c => c.id === callId);
      if (call) {
          call.signals.push({ type, data, senderId: userId, timestamp: Date.now() });
          if (call.status === 'offering' && userId === call.receiverId) call.status = 'active';
          setStored('reo_calls', calls);
      }
  },
  
  async getSignals(callId: string, lastTimestamp: number): Promise<{ signals: CallSignal[], status: string }> {
       const calls = getStored<any[]>('reo_calls', []);
       const call = calls.find(c => c.id === callId);
       if (!call) return { signals: [], status: 'ended' };
       return { 
           signals: call.signals.filter((s: any) => s.timestamp > lastTimestamp),
           status: call.status
       };
  },

  async endCall(callId: string): Promise<void> {
      const calls = getStored<any[]>('reo_calls', []);
      const call = calls.find(c => c.id === callId);
      if (call) {
          call.status = 'ended';
          setStored('reo_calls', calls);
      }
  }
};

// =========================================================
// REAL BACKEND (Connects to VPS IP)
// =========================================================

let authToken: string | null = null;

const headers = () => ({
  'Content-Type': 'application/json',
  ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {})
});

const handleResponse = async (res: Response) => {
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.message || 'API Error');
  }
  return res.json();
};

export const RealBackend = {
  getConversationId: MockBackend.getConversationId, 

  async register(username: string, password: string): Promise<User> {
    const data = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ username, password })
    }).then(handleResponse);
    authToken = data.token;
    return data.user;
  },

  async login(username: string, password: string): Promise<User> {
    const data = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ username, password })
    }).then(handleResponse);
    authToken = data.token;
    return data.user;
  },

  async updateUser(userId: string, updates: Partial<User>): Promise<User> {
    return fetch(`${API_URL}/users/me`, {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify(updates)
    }).then(handleResponse);
  },
  
  async blockUser(currentUserId: string, userIdToBlock: string): Promise<void> {
    await fetch(`${API_URL}/users/block`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ userId: userIdToBlock })
    }).then(handleResponse);
  },

  async searchUsers(query: string): Promise<User[]> {
    if (!query) return [];
    return fetch(`${API_URL}/users/search?q=${encodeURIComponent(query)}`, {
      headers: headers()
    }).then(handleResponse);
  },

  async getConversations(currentUserId: string): Promise<Conversation[]> {
    return fetch(`${API_URL}/conversations`, { headers: headers() }).then(handleResponse);
  },

  async getMessages(conversationId: string, limit = 50): Promise<Message[]> {
    return fetch(`${API_URL}/messages/${conversationId}?limit=${limit}`, { headers: headers() }).then(handleResponse);
  },

  async sendMessage(msg: any): Promise<Message> {
    return fetch(`${API_URL}/messages`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(msg)
    }).then(handleResponse);
  },

  async editMessage(messageId: string, content?: string, isPinned?: boolean): Promise<Message> {
    return fetch(`${API_URL}/messages/${messageId}`, {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify({ content, isPinned })
    }).then(handleResponse);
  },

  async markRead(conversationId: string, userId: string) {
    return fetch(`${API_URL}/messages/mark-read`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ conversationId })
    });
  },

  async reactToMessage(messageId: string, userId: string, emoji: string) {
    return fetch(`${API_URL}/messages/${messageId}/react`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ emoji })
    });
  },

  async deleteMessage(messageId: string, mode: 'me' | 'everyone' = 'me') {
    return fetch(`${API_URL}/messages/${messageId}`, {
      method: 'DELETE',
      headers: headers(),
      body: JSON.stringify({ mode })
    });
  },

  async getUser(userId: string): Promise<User | undefined> {
    try {
      return await fetch(`${API_URL}/users/${userId}`, { headers: headers() }).then(handleResponse);
    } catch {
      return undefined;
    }
  },

  async setTyping(isTyping: boolean) {
    return fetch(`${API_URL}/users/status`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ status: isTyping ? 'typing' : 'online' })
    });
  },

  // --- Real Calling ---
  async initiateCall(receiverId: string, type: CallType): Promise<Call> {
      return fetch(`${API_URL}/calls/initiate`, {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ receiverId, type })
      }).then(handleResponse);
  },

  async checkIncomingCalls(userId: string): Promise<Call | null> {
      return fetch(`${API_URL}/calls/incoming`, { headers: headers() }).then(handleResponse);
  },

  async sendSignal(callId: string, type: string, data: any, userId: string): Promise<void> {
      await fetch(`${API_URL}/calls/${callId}/signal`, {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ type, data })
      }).then(handleResponse);
  },

  async getSignals(callId: string, lastTimestamp: number): Promise<{ signals: CallSignal[], status: string }> {
      return fetch(`${API_URL}/calls/${callId}/signals?lastTimestamp=${lastTimestamp}`, {
          headers: headers()
      }).then(handleResponse);
  },

  async endCall(callId: string): Promise<void> {
      await fetch(`${API_URL}/calls/${callId}/end`, {
          method: 'POST',
          headers: headers()
      });
  }
};

export const Backend = USE_MOCK_BACKEND ? MockBackend : RealBackend;

export { MockBackend as default };
