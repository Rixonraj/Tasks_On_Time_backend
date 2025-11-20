# ToT Backend API

A robust, serverless-ready Express.js API backend for the **Tasks on Time (ToT)** application. This single-file API provides authentication, task management, and data persistence using AWS DynamoDB. It can run locally with Express or be deployed to AWS Lambda via the Serverless Framework.

## 🚀 Features

- **JWT Authentication**: Secure user signup and login with JSON Web Tokens
- **Task Management**: Full CRUD operations for tasks
  - Create tasks with title, description, priority, due dates, tags, and status
  - Read all tasks for authenticated users
  - Update task status and other fields (Pending ↔ Completed)
  - Delete tasks
- **DynamoDB Integration**: Scalable NoSQL database for users and tasks
- **Serverless Ready**: Deploy to AWS Lambda with zero configuration changes
- **CORS Enabled**: Configured for cross-origin requests
- **Error Handling**: Comprehensive error handling with proper HTTP status codes

## 🛠 Technology Stack

- **Node.js** 20.x
- **Express.js** 5.x - Web framework
- **AWS SDK v3** - DynamoDB client
- **JWT** - JSON Web Token authentication
- **bcrypt** - Password hashing
- **serverless-http** - Lambda adapter
- **dotenv** - Environment variable management

## 📋 Prerequisites

- Node.js 20+ installed
- AWS Account with DynamoDB access
- AWS CLI configured (for deployment)
- Two DynamoDB tables created:
  - **Users Table**: Partition key `email` (String)
  - **Tasks Table**: Partition key `userId` (String), Sort key `taskId` (String)

## 📦 Installation

1. **Clone the repository** (if not already done):
   ```bash
   cd tot-app/backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Create environment file**:
   ```bash
   cp .env.example .env
   # Or create .env manually
   ```

4. **Configure environment variables** (see Configuration section below)

## ⚙️ Configuration

Create a `.env` file in the `backend` directory with the following variables:

| Variable | Description | Example | Required |
|----------|-------------|---------|----------|
| `JWT_SECRET` | Secret key for signing JWT tokens | `your-super-secret-key-here` | Yes |
| `DYNAMODB_REGION` | AWS region for DynamoDB | `us-east-1` | Yes |
| `USERS_TABLE` | DynamoDB table name for users | `ToTUsers` | Yes |
| `TASKS_TABLE` | DynamoDB table name for tasks | `ToTTasks` | Yes |
| `LOCAL` | Set to `1` or `true` for local Express mode | `1` | Yes (for local dev) |
| `PORT` | Port number for local server (optional) | `4000` | No |

### Example `.env` file:

```env
JWT_SECRET=your-super-secret-jwt-key-change-in-production
DYNAMODB_REGION=us-east-1
USERS_TABLE=ToTUsers
TASKS_TABLE=ToTTasks
LOCAL=1
PORT=4000
```

## 🏃 Local Development

1. **Start the development server**:
   ```bash
   npm run dev
   ```
   This uses `nodemon` for auto-reloading on file changes.

2. **Or start without auto-reload**:
   ```bash
   npm start
   ```

3. **Server will run on**: `http://localhost:4000` (or the port specified in `PORT`)

4. **Health check**: Visit `http://localhost:4000/` to verify the server is running

## 📡 API Endpoints

### Authentication

#### `POST /auth/signup`
Create a new user account.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response (201):**
```json
{
  "user": {
    "userId": "uuid",
    "email": "john@example.com",
    "name": "John Doe",
    "createdAt": "2024-01-01T00:00:00.000Z"
  },
  "token": "jwt-token-here"
}
```

#### `POST /auth/login`
Authenticate and get JWT token.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response (200):**
```json
{
  "user": {
    "userId": "uuid",
    "email": "john@example.com",
    "name": "John Doe",
    "createdAt": "2024-01-01T00:00:00.000Z"
  },
  "token": "jwt-token-here"
}
```

### Tasks

All task endpoints require authentication. Include the JWT token in the `Authorization` header:
```
Authorization: Bearer <your-jwt-token>
```

#### `GET /tasks`
Get all tasks for the authenticated user.

**Response (200):**
```json
{
  "tasks": [
    {
      "userId": "uuid",
      "taskId": "uuid",
      "title": "Complete project",
      "description": "Finish the ToT application",
      "priority": "High",
      "status": "Pending",
      "dueDate": "2024-12-31",
      "dueTime": "23:59",
      "tags": ["work", "urgent"],
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z",
      "reminderConfig": {
        "enabled": false,
        "leadMinutes": null
      }
    }
  ]
}
```

#### `POST /tasks`
Create a new task.

**Request Body:**
```json
{
  "title": "Complete project",
  "description": "Finish the ToT application",
  "priority": "High",
  "status": "Pending",
  "dueDate": "2024-12-31",
  "dueTime": "23:59",
  "tags": ["work", "urgent"]
}
```

**Fields:**
- `title` (required): Task title
- `description` (optional): Task description, defaults to empty string
- `priority` (optional): One of `"Low"`, `"Medium"`, `"High"`, defaults to `"Medium"`
- `status` (optional): One of `"Pending"`, `"Completed"`, defaults to `"Pending"`
- `dueDate` (optional): Due date in YYYY-MM-DD format
- `dueTime` (optional): Due time in HH:MM format
- `tags` (optional): Array of tag strings, defaults to empty array

**Response (201):**
```json
{
  "task": {
    "userId": "uuid",
    "taskId": "uuid",
    "title": "Complete project",
    "description": "Finish the ToT application",
    "priority": "High",
    "status": "Pending",
    "dueDate": "2024-12-31",
    "dueTime": "23:59",
    "tags": ["work", "urgent"],
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z",
    "reminderConfig": {
      "enabled": false,
      "leadMinutes": null
    }
  }
}
```

#### `PUT /tasks/:id`
Update an existing task. You can update any combination of fields.

**Request Body** (all fields optional):
```json
{
  "status": "Completed",
  "title": "Updated title",
  "description": "Updated description",
  "priority": "Low",
  "dueDate": "2025-01-01",
  "dueTime": "12:00",
  "tags": ["updated", "tags"]
}
```

**Response (200):**
```json
{
  "task": {
    // Updated task object
  }
}
```

#### `DELETE /tasks/:id`
Delete a task.

**Response (200):**
```json
{
  "message": "Task deleted"
}
```

### Health Check

#### `GET /`
Check if the API is running and list available DynamoDB tables.

**Response (200):**
```json
{
  "status": "ToT backend running",
  "tables": ["ToTUsers", "ToTTasks"]
}
```

## 🚢 Deployment

### Deploy to AWS Lambda using Serverless Framework

1. **Install Serverless Framework globally** (if not already installed):
   ```bash
   npm install -g serverless
   ```

2. **Configure AWS credentials**:
   ```bash
   aws configure
   ```

3. **Deploy**:
   ```bash
   cd backend
   sls deploy
   ```

4. **The deployment will:**
   - Create a Lambda function
   - Set up API Gateway HTTP API
   - Configure environment variables from your `.env` file
   - Return the API Gateway URL

5. **Update frontend** with the API Gateway URL in `VITE_API_URL`

### Serverless Configuration

The `serverless.yml` file configures:
- Runtime: Node.js 20.x
- Region: From `DYNAMODB_REGION` environment variable
- Handler: `index.handler`
- Events: HTTP API Gateway with catch-all route `/{proxy+}`

## 📁 Project Structure

```
backend/
├── index.js           # Main API file (all routes and logic)
├── serverless.yml     # Serverless Framework configuration
├── package.json       # Dependencies and scripts
├── package-lock.json  # Locked dependency versions
├── .env               # Environment variables (not in git)
└── README.md          # This file
```

## 🔒 Security Considerations

- **JWT Secret**: Use a strong, random secret in production
- **CORS**: Update CORS origin from `*` to your frontend domain in production
- **Password Hashing**: Passwords are hashed using bcrypt with 10 salt rounds
- **Token Expiration**: JWT tokens expire after 7 days
- **Authentication**: All task endpoints require valid JWT tokens

## 🐛 Error Handling

The API returns standard HTTP status codes:

- `200` - Success
- `201` - Created
- `400` - Bad Request (missing/invalid data)
- `401` - Unauthorized (missing/invalid token)
- `409` - Conflict (user already exists)
- `500` - Internal Server Error

Error responses follow this format:
```json
{
  "message": "Error description"
}
```

## 🔮 Future Enhancements

- [ ] Reminder/notification system using AWS EventBridge or CloudWatch
- [ ] Task attachments support
- [ ] Task comments/notes
- [ ] Task sharing between users
- [ ] Advanced filtering and sorting
- [ ] Pagination for large task lists
- [ ] Rate limiting
- [ ] Request validation middleware
- [ ] API documentation with Swagger/OpenAPI

## 📝 License

ISC

## 👥 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request
