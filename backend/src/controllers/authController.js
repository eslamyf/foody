const crypto = require('crypto');
const User = require('../models/User');
const logger = require('../utils/logger');
const {
  BadRequestError,
  UnauthorizedError,
  NotFoundError,
  ForbiddenError,
  ConflictError
} = require('../utils/errorResponse');
const {
  generateAccessToken,
  generateRefreshToken,
  sendRefreshTokenCookie
} = require('../utils/token');
const { sendSMS, sendEmail } = require('../utils/notification');

/**
 * Register User
 * @route POST /api/auth/register
 */
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone, role, addresses } = req.body;

    // Check if user already exists
    const emailExists = await User.findOne({ email });
    if (emailExists) {
      return next(new ConflictError('Email address is already registered'));
    }

    const phoneExists = await User.findOne({ phone });
    if (phoneExists) {
      return next(new ConflictError('Phone number is already registered'));
    }

    // Generate 6-digit numeric OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Create user in verified state (auto-verify in development)
    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: ['customer','restaurant','delivery'].includes(role) ? role : 'customer',
      addresses: addresses || [],
      isVerified: true,
      verificationOTP: otp,
      verificationOTPExpires: otpExpires
    });

    // Send verification OTP
    await sendSMS(user.phone, `Your Foody verification OTP is: ${otp}. Valid for 10 minutes.`);
    await sendEmail({
      email: user.email,
      subject: 'Verify your Foody Account',
      message: `Your verification OTP code is: ${otp}`,
      html: `<h3>Your Foody verification code is: <strong>${otp}</strong></h3><p>Valid for 10 minutes.</p>`
    });

    logger.info(`Security Alert: New user registered. OTP sent. UserID: ${user._id}`);

    res.status(201).json({
      success: true,
      message: 'Registration successful. OTP sent to your phone and email.',
      email: user.email
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Verify OTP & Activate Account
 * @route POST /api/auth/verify-otp
 */
exports.verifyOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return next(new NotFoundError('User not found'));
    }

    // Validate OTP match & expiration
    if (user.verificationOTP !== otp || new Date() > user.verificationOTPExpires) {
      logger.warn(`Security Warning: Failed OTP verification attempt for email: ${email}`);
      return next(new BadRequestError('Invalid or expired OTP code'));
    }

    // Clear verification states & activate
    user.isVerified = true;
    user.verificationOTP = undefined;
    user.verificationOTPExpires = undefined;

    // Generate JWT access & refresh tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save();

    // Set HttpOnly secure cookie
    sendRefreshTokenCookie(res, refreshToken);

    logger.info(`Security Alert: Account verified and activated. UserID: ${user._id}`);

    res.status(200).json({
      success: true,
      token: accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Resend Verification OTP
 * @route POST /api/auth/resend-otp
 */
exports.resendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return next(new NotFoundError('User not found'));
    }

    if (user.isVerified) {
      return next(new BadRequestError('Account is already verified'));
    }

    // Generate new OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    user.verificationOTP = otp;
    user.verificationOTPExpires = otpExpires;
    await user.save();

    await sendSMS(user.phone, `Your new Foody verification OTP is: ${otp}. Valid for 10 minutes.`);
    await sendEmail({
      email: user.email,
      subject: 'Verify your Foody Account (New OTP)',
      message: `Your new verification OTP code is: ${otp}`
    });

    logger.info(`Security Alert: Verification OTP resent to ${email}`);

    res.status(200).json({
      success: true,
      message: 'New OTP sent to your phone and email.'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Login User
 * @route POST /api/auth/login
 */
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Check user exists (include password)
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      logger.warn(`Security Warning: Login failed (User not found) for email: ${email}`);
      return next(new UnauthorizedError('Invalid credentials'));
    }

    // Match password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      logger.warn(`Security Warning: Login failed (Password mismatch) for UserID: ${user._id}`);
      return next(new UnauthorizedError('Invalid credentials'));
    }

    // Check status
    if (user.status === 'suspended') {
      logger.warn(`Security Event: Suspended user tried to login. UserID: ${user._id}`);
      return next(new ForbiddenError('Your account has been suspended'));
    }

    // Check verification state
    if (!user.isVerified) {
      logger.warn(`Security Event: Unverified user tried to login. UserID: ${user._id}`);
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_NOT_VERIFIED',
        message: 'Please verify your account first.',
        email: user.email
      });
    }

    // Access and Refresh Tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();

    // Rotate Refresh Token
    user.refreshToken = refreshToken;
    await user.save();

    // Set refresh token in HttpOnly secure cookie
    sendRefreshTokenCookie(res, refreshToken);

    logger.info(`Security Alert: User logged in. UserID: ${user._id}`);

    res.status(200).json({
      success: true,
      token: accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Refresh Access Token (Refresh Token Rotation)
 * @route POST /api/auth/refresh
 */
exports.refresh = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) {
      return next(new UnauthorizedError('Session expired. Please log in again.'));
    }

    // Find user with current refresh token
    const user = await User.findOne({ refreshToken: token });
    if (!user) {
      // Security warning: Token reuse detected or token hijacked!
      logger.warn(`Security Warning: Stale/invalid Refresh Token presented. Invalidating cookie.`);
      res.clearCookie('refreshToken');
      return next(new UnauthorizedError('Session expired. Please log in again.'));
    }

    // Generate new Access and Refresh tokens (Rotation)
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken();

    user.refreshToken = newRefreshToken;
    await user.save();

    // Update Cookie
    sendRefreshTokenCookie(res, newRefreshToken);

    res.status(200).json({
      success: true,
      token: newAccessToken
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Logout User
 * @route POST /api/auth/logout
 */
exports.logout = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;

    if (token) {
      const user = await User.findOne({ refreshToken: token });
      if (user) {
        // Clear refresh token in DB
        user.refreshToken = undefined;
        await user.save();
        logger.info(`Security Alert: User logged out. UserID: ${user._id}`);
      }
    }

    // Clear response cookies
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Forgot Password (Request reset token)
 * @route POST /api/auth/forgot-password
 */
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      // Return 200 to prevent email enumeration attacks
      return res.status(200).json({
        success: true,
        message: 'If the email exists, a password reset link has been sent.'
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(20).toString('hex');

    // Hash token and set expiry
    user.passwordResetToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await user.save();

    // In a real production setup, link points to the frontend client app route
    const resetUrl = `${req.protocol}://${req.get('host')}/api/auth/reset-password/${resetToken}`;

    await sendEmail({
      email: user.email,
      subject: 'Foody Password Reset Request',
      message: `You requested a password reset. Please click on this link or paste it into your browser:\n\n${resetUrl}\n\nValid for 30 minutes.`
    });

    logger.info(`Security Alert: Password reset link generated for user email: ${email}`);

    res.status(200).json({
      success: true,
      message: 'Password reset link sent successfully.'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Reset Password
 * @route PUT /api/auth/reset-password/:token
 */
exports.resetPassword = async (req, res, next) => {
  try {
    const resetToken = req.params.token;

    // Hash request token to match DB stored hash
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Find user with matching token and active expiry
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      logger.warn(`Security Warning: Invalid or expired password reset token presented.`);
      return next(new BadRequestError('Invalid or expired reset token'));
    }

    // Set new password
    user.password = req.body.password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshToken = undefined; // Force logout all other sessions on password change
    await user.save();

    logger.info(`Security Alert: Password successfully reset for UserID: ${user._id}`);

    res.status(200).json({
      success: true,
      message: 'Password reset successful. Please log in with your new password.'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Change Password (Authenticated user)
 * @route PUT /api/auth/change-password
 */
exports.changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id).select('+password');
    if (!user) {
      return next(new NotFoundError('User not found'));
    }

    const isMatch = await user.matchPassword(oldPassword);
    if (!isMatch) {
      logger.warn(`Security Warning: Change password failed (old password mismatch) for UserID: ${user._id}`);
      return next(new BadRequestError('Incorrect current password'));
    }

    // Save new password
    user.password = newPassword;
    user.refreshToken = undefined; // Invalidate current session tokens
    await user.save();

    logger.info(`Security Alert: Password changed successfully by user. UserID: ${user._id}`);

    res.status(200).json({
      success: true,
      message: 'Password updated successfully. Please log in again.'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get current authenticated user profile
 * @route GET /api/auth/me
 */
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-refreshToken -verificationOTP -verificationOTPExpires -passwordResetToken -passwordResetExpires');
    res.status(200).json({
      success: true,
      user
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update user profile
 * @route PUT /api/auth/me
 */
exports.updateProfile = async (req, res, next) => {
  try {
    const fieldsToUpdate = {
      name: req.body.name || req.user.name,
      phone: req.body.phone || req.user.phone,
      addresses: req.body.addresses || req.user.addresses
    };

    const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
      new: true,
      runValidators: true
    }).select('-refreshToken -verificationOTP -verificationOTPExpires -passwordResetToken -passwordResetExpires');

    res.status(200).json({
      success: true,
      user
    });
  } catch (err) {
    next(err);
  }
};
