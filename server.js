
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'reo_secret_key_change_this';

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '500mb' })); 
app.use(bodyParser.urlencoded({ limit: '500mb', extended: true }));

// MongoDB
mongoose.connect('mongodb://localhost:27017/reosudoku', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('MongoDB Connected')).catch(err => console.log(err));

// Schemas
const UserSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  avatarUrl: String,
  lastSeen: { type: Number, default: Date.now },
  status: { type: String, default: 'offline' },
  customStatus: String,
  bio: String,
  pronouns: String,
  blockedUsers: [String],
  starredMessages: [String]
});

const AttachmentSchema = new mongoose.Schema({
    id: String,
    type: { type: String, enum: ['image', 'video', 'file', 'audio'] },
    url: String,
    name: String,
    size: String
});

const MessageSchema = new mongoose.Schema({
  conversationId: String,
  senderId: String,
  receiverId: String,
  content: String,
  attachments: [AttachmentSchema],
  type: { type: String, enum: ['text', 'image', 'audio', 'video', 'file', 'system'] },
  timestamp: Number,
  reactions: { type: Map, of: String, default: {} },
  replyToId: String,
  isDeleted: { type: Boolean, default: false },
  isEdited: { type: Boolean, default: false },
  isPinned: { type: Boolean, default: false },
  readBy: [String],
  forwardedFrom: String
});

const CallSchema = new mongoose.Schema({
  callerId: String,
  receiverId: String,
  type: { type: String, default: 'video' },
  status: { type: String, default: 'offering' }, // offering, active, ended, rejected
  startTime: Number,
  signals: [{
    type: { type: String }, // offer, answer, candidate
    data: Object, 
    senderId: String,
    timestamp: Number
  }]
});

const User = mongoose.model('User', UserSchema);
const Message = mongoose.model('Message', MessageSchema);
const Call = mongoose.model('Call', CallSchema);

// Auth Middleware
const authenticate = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid Token' });
  }
};

// --- Routes ---

// Auth & User
app.post('/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      username,
      password: hashedPassword,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
      status: 'online',
      bio: 'New to ReoSudoku',
      pronouns: ''
    });
    await user.save();
    const token = jwt.sign({ id: user._id, username: user.username }, SECRET_KEY);
    res.json({ user: user.toObject(), token });
  } catch (err) {
    res.status(400).json({ message: 'Username taken' });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!(await bcrypt.compare(password, user.password))) return res.status(400).json({ message: 'Invalid credentials' });
    user.status = 'online';
    user.lastSeen = Date.now();
    await user.save();
    const token = jwt.sign({ id: user._id, username: user.username }, SECRET_KEY);
    res.json({ user: user.toObject(), token });
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

app.get('/users/search', authenticate, async (req, res) => {
  const query = req.query.q;
  if (!query) return res.json([]);
  const users = await User.find({ username: new RegExp(query, 'i') }).limit(10);
  res.json(users);
});

app.put('/users/me', authenticate, async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user.id, req.body, { new: true });
  res.json(user);
});

app.post('/users/block', authenticate, async (req, res) => {
    const { userId } = req.body;
    await User.findByIdAndUpdate(req.user.id, { $addToSet: { blockedUsers: userId }});
    res.json({ success: true });
});

app.post('/users/status', authenticate, async (req, res) => {
    const { status } = req.body;
    await User.findByIdAndUpdate(req.user.id, { status, lastSeen: Date.now() });
    res.json({ success: true });
});

app.get('/users/:id', authenticate, async (req, res) => {
  const user = await User.findById(req.params.id);
  res.json(user);
});

// Conversations
app.get('/conversations', authenticate, async (req, res) => {
  const userId = req.user.id;
  const messages = await Message.find({ 
    $or: [{ senderId: userId }, { receiverId: userId }],
    isDeleted: false
  }).sort({ timestamp: -1 });
  
  const conversationMap = new Map();
  for (const msg of messages) {
    if (!conversationMap.has(msg.conversationId)) {
      conversationMap.set(msg.conversationId, {
        id: msg.conversationId,
        participants: [msg.senderId, msg.receiverId],
        lastMessage: msg,
        unreadCount: 0,
        otherUserId: msg.senderId === userId ? msg.receiverId : msg.senderId
      });
    }
    const conv = conversationMap.get(msg.conversationId);
    if (msg.senderId !== userId && !msg.readBy.includes(userId)) conv.unreadCount++;
  }

  const conversations = Array.from(conversationMap.values());
  const populated = await Promise.all(conversations.map(async (conv) => {
    let otherUser = await User.findById(conv.otherUserId);
    if (!otherUser) otherUser = { id: conv.otherUserId, username: 'Unknown', avatarUrl: '', status: 'offline' };
    const pinnedMsg = await Message.findOne({ conversationId: conv.id, isPinned: true });

    return {
      id: conv.id,
      participants: conv.participants,
      lastMessage: conv.lastMessage,
      unreadCount: conv.unreadCount,
      otherUser,
      pinnedMessageId: pinnedMsg ? pinnedMsg._id : null
    };
  }));
  res.json(populated);
});

// Messages
app.get('/messages/:conversationId', authenticate, async (req, res) => {
  const { conversationId } = req.params;
  const limit = parseInt(req.query.limit) || 50;
  const before = req.query.before;
  const query = { conversationId, isDeleted: false };
  if (before) query.timestamp = { $lt: parseInt(before) };

  const messages = await Message.find(query)
    .sort({ timestamp: -1 })
    .limit(limit);
  
  const populated = await Promise.all(messages.map(async m => {
      const msgObj = m.toObject();
      if(m.replyToId) {
          const replyMsg = await Message.findById(m.replyToId);
          if(replyMsg) msgObj.replyToMessage = replyMsg;
      }
      return msgObj;
  }));

  res.json(populated.reverse());
});

app.post('/messages', authenticate, async (req, res) => {
  const msg = new Message({
    ...req.body,
    senderId: req.user.id,
    timestamp: Date.now(),
    readBy: [req.user.id]
  });
  await msg.save();
  res.json(msg);
});

app.put('/messages/:id', authenticate, async (req, res) => {
  const msg = await Message.findOne({ _id: req.params.id, senderId: req.user.id });
  if (!msg) return res.status(404).json({ message: 'Error' });
  
  if (req.body.content !== undefined) {
      msg.content = req.body.content;
      msg.isEdited = true;
  }
  if (req.body.isPinned !== undefined) msg.isPinned = req.body.isPinned;
  
  await msg.save();
  res.json(msg);
});

app.post('/messages/mark-read', authenticate, async (req, res) => {
  await Message.updateMany(
    { conversationId: req.body.conversationId, senderId: { $ne: req.user.id } },
    { $addToSet: { readBy: req.user.id } }
  );
  res.json({ success: true });
});

app.post('/messages/:id/react', authenticate, async (req, res) => {
  const msg = await Message.findById(req.params.id);
  const current = msg.reactions.get(req.user.id);
  if (current === req.body.emoji) msg.reactions.delete(req.user.id);
  else msg.reactions.set(req.user.id, req.body.emoji);
  await msg.save();
  res.json(msg);
});

app.delete('/messages/:id', authenticate, async (req, res) => {
  const { mode } = req.body; 
  if (mode === 'everyone') {
    await Message.findByIdAndUpdate(req.params.id, { isDeleted: true });
  }
  res.json({ success: true });
});

// --- Calling Routes ---

app.post('/calls/initiate', authenticate, async (req, res) => {
  const { receiverId, type } = req.body;
  const call = new Call({
    callerId: req.user.id,
    receiverId,
    type: type || 'video',
    startTime: Date.now(),
    status: 'offering',
    signals: []
  });
  await call.save();
  res.json(call);
});

app.get('/calls/incoming', authenticate, async (req, res) => {
  const call = await Call.findOne({ 
    receiverId: req.user.id, 
    status: 'offering' 
  }).sort({ startTime: -1 });
  
  if (!call) return res.json(null);
  
  // Clean old calls
  if (Date.now() - call.startTime > 60000) {
      call.status = 'ended';
      await call.save();
      return res.json(null);
  }
  
  // Fetch caller info
  const caller = await User.findById(call.callerId);
  const callObj = call.toObject();
  callObj.caller = caller;
  res.json(callObj);
});

app.post('/calls/:id/signal', authenticate, async (req, res) => {
  const { type, data } = req.body;
  const call = await Call.findById(req.params.id);
  if (!call) return res.status(404).json({message: 'Call not found'});
  
  call.signals.push({
    type,
    data,
    senderId: req.user.id,
    timestamp: Date.now()
  });
  
  if (call.status === 'offering' && req.user.id === call.receiverId) {
      call.status = 'active';
  }
  
  await call.save();
  res.json({ success: true });
});

app.get('/calls/:id/signals', authenticate, async (req, res) => {
  const { lastTimestamp } = req.query;
  const call = await Call.findById(req.params.id);
  if (!call) return res.status(404).json({message: 'Call not found'});
  
  const signals = call.signals.filter(s => s.timestamp > (parseInt(lastTimestamp) || 0));
  res.json({ signals, status: call.status });
});

app.post('/calls/:id/end', authenticate, async (req, res) => {
  await Call.findByIdAndUpdate(req.params.id, { status: 'ended' });
  res.json({ success: true });
});


app.listen(PORT, '0.0.0.0', () => console.log(`Server running on ${PORT}`));
