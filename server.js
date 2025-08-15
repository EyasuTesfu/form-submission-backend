const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const sharp = require('sharp');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (uploaded images)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database connection
const dbPath = path.join(__dirname, 'database', 'users.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads', 'images');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allowed image formats: JPG, PNG, GIF, WebP
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files (JPG, PNG, GIF, WebP) are allowed!'));
    }
  }
});

// Utility function to validate image dimensions
async function validateImageSize(imagePath, maxWidth = 4000, maxHeight = 4000) {
  try {
    const metadata = await sharp(imagePath).metadata();
    
    if (metadata.width > maxWidth || metadata.height > maxHeight) {
      return {
        valid: false,
        message: `Image dimensions too large. Maximum allowed: ${maxWidth}x${maxHeight}px. Your image: ${metadata.width}x${metadata.height}px`
      };
    }
    
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: 'Invalid image file'
    };
  }
}

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'Form Submission Backend'
  });
});

// Get all users (for gallery)
app.get('/api/users', (req, res) => {
  db.all(`
    SELECT 
      id, 
      (first_name || ' ' || last_name) as full_name, 
      image_url,
      created_at
    FROM users 
    ORDER BY created_at DESC
  `, (err, rows) => {
    if (err) {
      console.error('Error fetching users:', err.message);
      res.status(500).json({ 
        success: false,
        error: 'Internal server error' 
      });
    } else {
      res.json({
        success: true,
        data: rows,
        count: rows.length
      });
    }
  });
});

// Get specific user by ID
app.get('/api/users/:id', (req, res) => {
  const { id } = req.params;
  
  db.get(`
    SELECT 
      id, 
      first_name,
      last_name,
      (first_name || ' ' || last_name) as full_name,
      image_url,
      image_path,
      created_at
    FROM users 
    WHERE id = ?
  `, [id], (err, row) => {
    if (err) {
      console.error('Error fetching user:', err.message);
      res.status(500).json({ 
        success: false,
        error: 'Internal server error' 
      });
    } else if (!row) {
      res.status(404).json({ 
        success: false,
        error: 'User not found' 
      });
    } else {
      res.json({
        success: true,
        data: row
      });
    }
  });
});

// Submit form with image upload
app.post('/api/submit', upload.single('image'), async (req, res) => {
  try {
    const { first_name, last_name } = req.body;
    
    // Validation
    if (!first_name || !last_name) {
      return res.status(400).json({
        success: false,
        error: 'First name and last name are required'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Image is required'
      });
    }

    // Validate image dimensions
    const imageValidation = await validateImageSize(req.file.path);
    if (!imageValidation.valid) {
      // Clean up uploaded file
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkErr) {
        console.error('Error cleaning up file:', unlinkErr.message);
      }
      
      return res.status(400).json({
        success: false,
        error: imageValidation.message
      });
    }

    const userId = uuidv4();
    const imagePath = req.file.path;
    const imageUrl = `${req.protocol}://${req.get('host')}/uploads/images/${req.file.filename}`;

    // Insert into database
    const stmt = db.prepare(`
      INSERT INTO users (id, first_name, last_name, image_path, image_url)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run([userId, first_name, last_name, imagePath, imageUrl], function(err) {
      if (err) {
        console.error('Error inserting user:', err.message);
        // Clean up uploaded file on error
        try {
          fs.unlinkSync(imagePath);
        } catch (unlinkErr) {
          console.error('Error cleaning up file:', unlinkErr.message);
        }
        res.status(500).json({ 
          success: false,
          error: 'Internal server error' 
        });
      } else {
        const userData = {
          id: userId,
          first_name,
          last_name,
          full_name: `${first_name} ${last_name}`,
          image_url: imageUrl,
          created_at: new Date().toISOString()
        };

        console.log(`✅ New submission: ${userData.full_name}`);

        res.status(201).json({
          success: true,
          message: 'Form submitted successfully',
          data: userData
        });
      }
    });

    stmt.finalize();
  } catch (error) {
    console.error('Error in form submission:', error.message);
    
    // Clean up uploaded file on error
    if (req.file) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkErr) {
        console.error('Error cleaning up file:', unlinkErr.message);
      }
    }
    
    res.status(500).json({ 
      success: false,
      error: 'Internal server error' 
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        success: false,
        error: 'File too large. Maximum size is 10MB.' 
      });
    }
  }
  
  if (error.message === 'Only image files (JPG, PNG, GIF, WebP) are allowed!') {
    return res.status(400).json({ 
      success: false,
      error: 'Only image files (JPG, PNG, GIF, WebP) are allowed!' 
    });
  }

  console.error('Unhandled error:', error);
  res.status(500).json({ 
    success: false,
    error: 'Internal server error' 
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    success: false,
    error: 'Route not found' 
  });
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed');
    }
    process.exit(0);
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Form Submission Backend running on port ${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
  console.log(`📊 API endpoints:`);
  console.log(`   POST http://localhost:${PORT}/api/submit`);
  console.log(`   GET  http://localhost:${PORT}/api/users`);
});