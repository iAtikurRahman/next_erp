import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;

// Function to validate the client request token
const isValidRequestFromClient = (req) => {
  const str = req.headers.get('authorization');
  if (!str || !str.startsWith('Bearer ')) {
    return { valid: false, message: 'Token not found.' };
  }

  const token = str.split(' ')[1];
  try {
    jwt.verify(token, JWT_SECRET);
    return { valid: true };
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return { valid: false, message: 'Token expired.' };
    }
    return { valid: false, message: 'Invalid token.' };
  }
};

export default isValidRequestFromClient;