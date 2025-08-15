# Form Submission Backend

A Node.js Express backend application for handling form submissions with image upload capabilities.

## Features

- RESTful API endpoints for form submissions
- Image upload and processing with Multer
- SQLite database for data storage
- CORS enabled for cross-origin requests
- Image optimization with Sharp
- UUID generation for unique identifiers

## Prerequisites

- Node.js >= 18.0.0
- npm or yarn package manager

## Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd form-submission-backend
```

2. Install dependencies:
```bash
npm install
```

3. Initialize the database:
```bash
npm run init-db
```

## Usage

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The server will start on port 3000 by default.

## API Endpoints

### POST /api/submit
Submit a form with image upload.

**Request Body:**
- `name` (string): User's name
- `email` (string): User's email
- `message` (string): User's message
- `image` (file): Image file (optional)

**Response:**
```json
{
  "success": true,
  "message": "Form submitted successfully",
  "data": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "message": "Hello world",
    "imagePath": "/uploads/images/filename.jpg",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### GET /api/submissions
Get all form submissions.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "John Doe",
      "email": "john@example.com",
      "message": "Hello world",
      "imagePath": "/uploads/images/filename.jpg",
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

## Project Structure

```
form-submission-backend/
├── database/
│   └── users.db (auto-generated)
├── uploads/
│   └── images/ (auto-generated)
├── server.js
├── init-db.js
├── package.json
└── README.md
```

## Environment Variables

Create a `.env` file in the root directory:

```env
PORT=3000
NODE_ENV=development
```

## Database Schema

The application uses SQLite with the following table structure:

```sql
CREATE TABLE submissions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  imagePath TEXT,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Dependencies

- **express**: Web framework
- **sqlite3**: SQLite database driver
- **multer**: File upload middleware
- **cors**: Cross-origin resource sharing
- **uuid**: Unique identifier generation
- **dotenv**: Environment variable management
- **sharp**: Image processing and optimization

## Development Dependencies

- **nodemon**: Development server with auto-restart

## License

This project is private and proprietary.

## Contributing

This is a private repository. Please contact the repository owner for contribution guidelines.
