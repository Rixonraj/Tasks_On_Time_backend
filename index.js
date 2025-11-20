// index.js
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const serverless = require('serverless-http');
const { randomUUID } = require('crypto');
const { DynamoDBClient, ListTablesCommand } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  DeleteCommand,
  UpdateCommand,
} = require('@aws-sdk/lib-dynamodb');
require('dotenv').config();

const app = express();

// ------------------ CORS ------------------
// CORS middleware - must be before routes
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
});

// Also use cors package for additional support
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: false,
}));

// ------------------ JSON Parsing ------------------
app.use(express.json());

// ------------------ Environment Variables ------------------
const REGION = process.env.DYNAMODB_REGION || 'ap-south-1';
const USERS_TABLE = process.env.USERS_TABLE || 'todousers';
const TASKS_TABLE = process.env.TASKS_TABLE || 'todo';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

// ------------------ DynamoDB Client ------------------
const dynamoClient = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

// ------------------ JWT Helper ------------------
const buildToken = (payload) =>
  jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

// ------------------ Auth Middleware ------------------
const auth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.replace('Bearer ', '') : null;

  if (!token) {
    return res.status(401).json({ message: 'Missing token' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

// ------------------ Error Handler ------------------
const errorHandler = (res, error) => {
  console.error(error);
  return res.status(500).json({ message: 'Internal server error' });
};

// ------------------ Health Check ------------------
app.get('/', async (_req, res) => {
  try {
    const tables = await dynamoClient.send(new ListTablesCommand({}));
    return res.json({ status: 'ToT backend running', tables: tables.TableNames });
  } catch (err) {
    console.error('Health check error:', err);
    return res.status(500).json({ message: 'Internal server error' });
  }
});

// ------------------ Signup ------------------
app.post('/auth/signup', async (req, res) => {
  console.log('USERS_TABLE:', USERS_TABLE);
  console.log('Request body:', req.body);

  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const existingUser = await docClient.send(
      new GetCommand({ TableName: USERS_TABLE, Key: { email } })
    );

    if (existingUser.Item) {
      return res.status(409).json({ message: 'User already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userId = randomUUID();
    const createdAt = new Date().toISOString();

    await docClient.send(
      new PutCommand({
        TableName: USERS_TABLE,
        Item: { email, userId, name, passwordHash, createdAt },
      })
    );

    const token = buildToken({ userId, email, name });

    return res.status(201).json({
      user: { userId, email, name, createdAt },
      token,
    });
  } catch (error) {
    console.error('Signup error:', error);
    return errorHandler(res, error);
  }
});

// ------------------ Login ------------------
app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const userResult = await docClient.send(new GetCommand({ TableName: USERS_TABLE, Key: { email } }));
    const user = userResult.Item;

    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) return res.status(401).json({ message: 'Invalid credentials' });

    const token = buildToken({ userId: user.userId, email: user.email, name: user.name });
    return res.json({
      user: { userId: user.userId, email: user.email, name: user.name, createdAt: user.createdAt },
      token,
    });
  } catch (error) {
    return errorHandler(res, error);
  }
});

// ------------------ Tasks CRUD ------------------
app.get('/tasks', auth, async (req, res) => {
  try {
    const { userId } = req.user;
    const tasksResult = await docClient.send(
      new QueryCommand({
        TableName: TASKS_TABLE,
        KeyConditionExpression: 'userId = :uid',
        ExpressionAttributeValues: { ':uid': userId },
      })
    );
    return res.json({ tasks: tasksResult.Items || [] });
  } catch (error) {
    return errorHandler(res, error);
  }
});

app.post('/tasks', auth, async (req, res) => {
  try {
    const { userId } = req.user;
    const { title, description = '', priority = 'Medium', dueDate = null, dueTime = null, tags = [], status = 'Pending' } = req.body;

    if (!title) return res.status(400).json({ message: 'Title is required' });

    const taskId = randomUUID();
    const timestamp = new Date().toISOString();
    const task = { userId, taskId, title, description, priority, dueDate, dueTime, tags, status, createdAt: timestamp, updatedAt: timestamp, reminderConfig: { enabled: false, leadMinutes: null } };

    await docClient.send(new PutCommand({ TableName: TASKS_TABLE, Item: task }));

    return res.status(201).json({ task });
  } catch (error) {
    return errorHandler(res, error);
  }
});

app.put('/tasks/:id', auth, async (req, res) => {
  try {
    const { userId } = req.user;
    const { id: taskId } = req.params;
    const { status, title, description, priority, dueDate, dueTime, tags } = req.body;

    // Build update expression dynamically
    const updateExpressions = [];
    const expressionAttributeNames = {};
    const expressionAttributeValues = {};

    if (status !== undefined) {
      updateExpressions.push('#status = :status');
      expressionAttributeNames['#status'] = 'status';
      expressionAttributeValues[':status'] = status;
    }
    if (title !== undefined) {
      updateExpressions.push('#title = :title');
      expressionAttributeNames['#title'] = 'title';
      expressionAttributeValues[':title'] = title;
    }
    if (description !== undefined) {
      updateExpressions.push('#description = :description');
      expressionAttributeNames['#description'] = 'description';
      expressionAttributeValues[':description'] = description;
    }
    if (priority !== undefined) {
      updateExpressions.push('#priority = :priority');
      expressionAttributeNames['#priority'] = 'priority';
      expressionAttributeValues[':priority'] = priority;
    }
    if (dueDate !== undefined) {
      updateExpressions.push('dueDate = :dueDate');
      expressionAttributeValues[':dueDate'] = dueDate;
    }
    if (dueTime !== undefined) {
      updateExpressions.push('dueTime = :dueTime');
      expressionAttributeValues[':dueTime'] = dueTime;
    }
    if (tags !== undefined) {
      updateExpressions.push('#tags = :tags');
      expressionAttributeNames['#tags'] = 'tags';
      expressionAttributeValues[':tags'] = tags;
    }

    if (updateExpressions.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    // Always update the updatedAt timestamp
    updateExpressions.push('updatedAt = :updatedAt');
    expressionAttributeValues[':updatedAt'] = new Date().toISOString();

    const result = await docClient.send(
      new UpdateCommand({
        TableName: TASKS_TABLE,
        Key: { userId, taskId },
        UpdateExpression: `SET ${updateExpressions.join(', ')}`,
        ExpressionAttributeNames: Object.keys(expressionAttributeNames).length > 0 ? expressionAttributeNames : undefined,
        ExpressionAttributeValues: expressionAttributeValues,
        ReturnValues: 'ALL_NEW',
      })
    );

    return res.json({ task: result.Attributes });
  } catch (error) {
    return errorHandler(res, error);
  }
});

app.delete('/tasks/:id', auth, async (req, res) => {
  try {
    const { userId } = req.user;
    const { id: taskId } = req.params;

    await docClient.send(new DeleteCommand({ TableName: TASKS_TABLE, Key: { userId, taskId } }));
    return res.json({ message: 'Task deleted' });
  } catch (error) {
    return errorHandler(res, error);
  }
});

// ------------------ Serverless Handler ------------------
const handler = serverless(app, { basePath: '/totapp' });

if (process.env.LOCAL === '1' || process.env.LOCAL === 'true') {
  const port = process.env.PORT || 4000;
  app.listen(port, () => console.log(`ToT backend running locally on port ${port}`));
}

module.exports.handler = handler;
module.exports.app = app;
