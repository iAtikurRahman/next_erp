import mysql from 'mysql2/promise';  // Import mysql2 with promise support

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: process.env.MYSQL_PORT,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 50, // Increased from 10 to 50
  queueLimit: 0,
  dateStrings: true, // Return DATETIME/DATE as strings to avoid timezone conversion issues

  // ✅ use connectTimeout instead of timeout
  connectTimeout: 60000, // 60s timeout for initial connection

  enableKeepAlive: true,
  keepAliveInitialDelay: 0,

  // Pool configuration
  idleTimeout: 60000, // Close connections after 60s of inactivity
  maxIdle: 10, // Maintain at most 10 idle connections
});

export default pool;

