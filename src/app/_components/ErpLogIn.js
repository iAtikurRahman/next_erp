import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import axios from 'axios';
import ErpSignUp from './ErpSignUp';

const ErpLogIn = () => {
  const [login, setLogIn] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const router = useRouter();

  const showStatus = (type, text) => {
    setStatusMessage({ type, text });
  };

  useEffect(() => {
    // Try to fetch auth token once; login can still proceed with fallback if unavailable.
    const fetchToken = async () => {
      try {
        const { data } = await axios.get('/api/auth/token');
        if (data?.token) {
          setToken(data.token);
        }
      } catch (error) {
        console.warn('Authentication token prefetch failed, fallback will be used:', error);
      }
    };

    fetchToken();
  }, []);

  const handleLogIn = async () => {
    setStatusMessage({ type: '', text: '' });

    if (!email || !password) {
      showStatus('error', 'Email and password are required.');
      return;
    }

    try {
      setIsLoading(true); // Start loading

      // Ensure we have a valid token before proceeding
      let currentToken = token;
      if (!currentToken) {
        const { data } = await axios.get('/api/auth/token');
        if (data?.token) {
          currentToken = data.token;
          setToken(data.token);
        }
      }

      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentToken}`,
        },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (result?.success) {
        setLogIn(true);
        await handleDecodedToken(result.token, currentToken);
      } else {
        showStatus('error', result?.message || 'Login failed. Please check your credentials.');
      }
    } catch (error) {
      console.error('Error during login:', error);
      showStatus('error', 'An unexpected error occurred. Please try again later.');
    } finally {
      setIsLoading(false); // Stop loading
    }
  };

  const handleDecodedToken = async (authToken, currentToken) => {
    try {
      const decodedTokenResponse = await fetch(`/api/auth?token=${authToken}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentToken || token || authToken}`,
        },
      });

      const decodedTokenJson = await decodedTokenResponse.json();
      
      if (decodedTokenJson?.token) {
        // Store sensitive data in HttpOnly cookie on server-side (if possible)
        // For the purpose of this example, we'll still store it in localStorage
        localStorage.setItem('user_id', decodedTokenJson.token.id);
        localStorage.setItem('access_role', decodedTokenJson.token.access_role);
        localStorage.setItem('name', decodedTokenJson.token.name);
        localStorage.setItem('picture', decodedTokenJson.token.picture || '');
        localStorage.setItem('exp', decodedTokenJson.token.exp);
        window.location.href = '/dashboard';
      } else {
        showStatus('error', 'Login failed due to token decoding error. Please try again.');
      }
    } catch (error) {
      console.error('Failed to decode token:', error);
      showStatus('error', 'Failed to decode token. Please check your credentials and try again.');
    }
  };

  return (
    <div
      className="h-screen flex justify-center items-center"
      style={{
        backgroundImage: "url('/asset/background.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {login ? (
        <div
          className="bg-gray-800 bg-opacity-70 p-6 md:p-8 rounded-lg shadow-lg w-[90%] max-w-[400px]"
          style={{ backdropFilter: 'blur(10px)', color: 'white' }}
        >
          <div className="flex justify-center mb-3">
            <img
              src="/asset/nexora1.jpeg"
              alt="Nexora ERP Logo"
              className="w-24 h-auto rounded-lg shadow-lg"
            />
          </div>
          <h1 className="text-3xl font-extrabold text-center text-white mb-1 tracking-wide">Nexora ERP</h1>
          <p className="text-center text-gray-400 text-sm mb-6">Enterprise Resource Planning</p>
          <div className="mb-4">
            <label htmlFor="email" className="block text-sm font-medium">
              Email
            </label>
            <input
              type="email"
              id="email"
              className="mt-1 block w-full px-3 py-2 border border-gray-600 rounded-md bg-gray-900 text-white"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (statusMessage.text) setStatusMessage({ type: '', text: '' });
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') handleLogIn(); }}
              aria-label="Email Address"
            />
          </div>
          <div className="mb-4">
            <label htmlFor="password" className="block text-sm font-medium">
              Password
            </label>
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                className="block w-full px-3 py-2 pr-10 border border-gray-600 rounded-md bg-gray-900 text-white"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (statusMessage.text) setStatusMessage({ type: '', text: '' });
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') handleLogIn(); }}
                aria-label="Password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 text-gray-600 hover:text-gray-500"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  // Eye open — password visible
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  // Eye off — password hidden
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5 0-9.27-3.11-11-8 1-2.83 2.9-5.17 5.31-6.71" />
                    <path d="M1 1l22 22" />
                    <path d="M9.53 9.53a3.5 3.5 0 0 0 4.95 4.95" />
                    <path d="M21 12c-.5 1.4-1.27 2.67-2.24 3.76" />
                    <path d="M6.24 6.24A11.56 11.56 0 0 1 12 4c5 0 9.27 3.11 11 8a11.35 11.35 0 0 1-1.67 3.04" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between mb-4">
            {/* <div className="flex items-center">
              <input
                id="remember-me"
                type="checkbox"
                className="h-4 w-4 text-indigo-600 border-gray-300 rounded"
              />
              <label htmlFor="remember-me" className="ml-2 block text-sm">
                Remember me
              </label>
            </div>
            <div className="text-sm">
              <a href="#" className="font-medium text-indigo-500 hover:text-indigo-400">
                Forgot password?
              </a>
            </div> */}
          </div>
          {statusMessage.type === 'error' && statusMessage.text && (
            <div
              className="mb-4 rounded-md px-3 py-2 text-sm border bg-red-900/40 border-red-500 text-red-200"
              role="alert"
              aria-live="polite"
            >
              <span className="font-semibold mr-1">Error:</span>
              {statusMessage.text}
            </div>
          )}
          <button
            type="button"
            className={`w-full flex justify-center py-2 px-4 border border-transparent rounded-md text-sm font-medium bg-indigo-600 mb-3 ${
              isLoading ? 'cursor-not-allowed bg-indigo-400' : 'hover:bg-indigo-700'
            }`}
            onClick={handleLogIn}
            disabled={isLoading}
          >
            <span>Login</span>
            {isLoading && (
              <svg
                className="ml-2 h-4 w-4 animate-spin text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-90"
                  fill="currentColor"
                  d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z"
                />
              </svg>
            )}
          </button>
          {/* <div className="mt-4 text-center">
            <span className="text-sm text-gray-400">Do not have an account?{' '}</span>
            <button
              onClick={() => setLogIn(!login)}
              className="text-sm text-indigo-500 hover:text-indigo-400"
            >
              Sign up
            </button>
          </div> */}
        </div>
      ) : (
        <ErpSignUp />
      )}
    </div>
  );
};

export default ErpLogIn;
