const mongoose = require('mongoose');
require('dotenv').config();

const connectMongo = async () => {
  try {
    const connStr = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/elevator_audit_db';
    await mongoose.connect(connStr, { serverSelectionTimeoutMS: 5000 });
    console.log(`[MongoDB] Connected successfully to ${connStr}`);
  } catch (error) {
    console.error('[MongoDB Error] Connection failed:', error.message);
  }
};

module.exports = connectMongo;
