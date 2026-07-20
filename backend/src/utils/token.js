const jwt = require('jsonwebtoken');
const crypto = require('crypto');

/**
 * Generate Access Token (short-lived)
 * @param {object} user - User mongoose object
 */
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '15m' }
  );
};

/**
 * Generate cryptographically secure Refresh Token
 */
const generateRefreshToken = () => {
  return crypto.randomBytes(40).toString('hex');
};

/**
 * Set Refresh Token Cookie in response
 * @param {object} res - Express response object
 * @param {string} refreshToken - The refresh token string
 */
const sendRefreshTokenCookie = (res, refreshToken) => {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in milliseconds
  };

  res.cookie('refreshToken', refreshToken, cookieOptions);
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  sendRefreshTokenCookie
};
