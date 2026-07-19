const JWT_SECRET = process.env.JWT_SECRET;

// Ensures the server is properly configured before handling requests
async function validateServerToken() {
  if (!JWT_SECRET) {
    throw new Error("Server configuration error: JWT_SECRET is not set.");
  }
}

export default validateServerToken;