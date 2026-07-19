import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;

const getAuthToken = async () => {
  const token = jwt.sign(
    {
      type: 'server_token',
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
  return token;
};

export default getAuthToken;
