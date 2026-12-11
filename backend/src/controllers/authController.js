const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Note = require('../models/Note');
const Task = require('../models/Task');
const List = require('../models/List');
const Link = require('../models/Link');
const NotificationPreference = require('../models/NotificationPreference');
const NotificationLog = require('../models/NotificationLog');
const { registrationMode, checkRegistration } = require('../config/registration');

// Public shape of a user in API responses — never includes passwordHash or
// reset tokens.
const toUserResponse = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
  displayName: user.displayName,
  themePalette: user.themePalette,
  createdAt: user.createdAt,
});

// Reset tokens are stored hashed, so a database leak doesn't hand out
// working password-reset links. The raw token only ever lives in the email.
const hashResetToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { username, email, password, displayName, inviteCode } = req.body;

    // Invite-only / closed sign-up (config/registration.js). Checked first so
    // nothing about existing accounts is revealed to an uninvited caller.
    const registration = checkRegistration(inviteCode);
    if (!registration.allowed) {
      return res.status(403).json({
        error: { code: registration.code, message: registration.message },
      });
    }

    // Check account limit
    const maxAccounts = parseInt(process.env.MAX_ACCOUNTS) || 10;
    const userCount = await User.countDocuments();
    
    if (userCount >= maxAccounts) {
      return res.status(403).json({
        error: {
          code: 'ACCOUNT_LIMIT_REACHED',
          message: 'Maximum number of accounts reached. No new registrations are allowed at this time.',
        },
      });
    }

    // Check if user exists
    const userExists = await User.findOne({ $or: [{ username }, { email }] });

    if (userExists) {
      if (userExists.username === username) {
        return res.status(409).json({
          error: {
            code: 'DUPLICATE_ERROR',
            message: 'Username already exists',
            details: [{ field: 'username', message: 'This username is already taken' }],
          },
        });
      }
      return res.status(409).json({
        error: {
          code: 'DUPLICATE_ERROR',
          message: 'Email already exists',
          details: [{ field: 'email', message: 'This email is already registered' }],
        },
      });
    }

    // Hash password
    const passwordHash = await User.hashPassword(password);

    // Create user
    const user = await User.create({
      username,
      email,
      passwordHash,
      displayName: displayName || username,
    });

    // Generate token
    const token = generateToken(user._id);

    // Send welcome email (non-blocking, don't wait for it)
    const emailService = require('../services/emailService');
    emailService.sendWelcomeEmail({
      email: user.email,
      displayName: user.displayName
    }).catch(error => {
      // Log error but don't fail registration
      console.error('Failed to send welcome email:', error.message);
    });

    res.status(201).json({
      token,
      user: toUserResponse(user),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    // Find user
    const user = await User.findOne({ username });

    if (!user) {
      return res.status(401).json({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid username or password',
        },
      });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      return res.status(401).json({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid username or password',
        },
      });
    }

    // Generate token
    const token = generateToken(user._id);

    res.json({
      token,
      user: toUserResponse(user),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Whether sign-up is open, invite-only or closed (drives the sign-up UI)
// @route   GET /api/auth/registration-status
// @access  Public
const getRegistrationStatus = (req, res) => {
  res.json({ mode: registrationMode() });
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    res.json({
      user: toUserResponse(req.user),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update the account's color theme
// @route   PUT /api/auth/theme
// @access  Private
const updateTheme = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { themePalette: req.body.themePalette },
      { returnDocument: 'after', runValidators: true }
    );

    res.json({ user: toUserResponse(user) });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password
// @route   PUT /api/auth/password
// @access  Private
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);

    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword);

    if (!isPasswordValid) {
      return res.status(401).json({
        error: {
          code: 'INVALID_PASSWORD',
          message: 'Current password is incorrect',
        },
      });
    }

    // Hash and update new password. Bumping passwordChangedAt revokes every
    // token issued before now; this session gets a fresh one so it stays in.
    user.passwordHash = await User.hashPassword(newPassword);
    user.passwordChangedAt = new Date();
    await user.save();

    res.json({
      message: 'Password updated successfully',
      token: generateToken(user._id),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete account and all associated data
// @route   DELETE /api/auth/account
// @access  Private
const deleteAccount = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Delete everything keyed by this user (content, push subscription and
    // email prefs, delivery logs) before the account itself.
    await Promise.all([
      Note.deleteMany({ userId }),
      Task.deleteMany({ userId }),
      List.deleteMany({ userId }),
      Link.deleteMany({ userId }),
      NotificationPreference.deleteMany({ userId }),
      NotificationLog.deleteMany({ userId }),
    ]);

    // Delete the user account
    await User.findByIdAndDelete(userId);

    res.json({
      message: 'Account and all associated data deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      // Don't reveal that user doesn't exist
      return res.json({ message: 'If a user with that email exists, a password reset link has been sent.' });
    }

    // Generate token
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = hashResetToken(resetToken);
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour

    await user.save();

    // Send email
    const emailService = require('../services/emailService');
    try {
      await emailService.sendPasswordResetEmail({
        email: user.email,
        displayName: user.displayName,
        resetToken
      });
    } catch (err) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();
      console.error('Failed to send password reset email:', err);
      return res.status(500).json({
        error: {
          code: 'EMAIL_SEND_ERROR',
          message: 'Email could not be sent'
        }
      });
    }

    res.json({ message: 'If a user with that email exists, a password reset link has been sent.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    const user = await User.findOne({
      resetPasswordToken: hashResetToken(token),
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Password reset token is invalid or has expired'
        }
      });
    }

    // Set new password
    user.passwordHash = await User.hashPassword(newPassword);
    user.passwordChangedAt = new Date(); // log out every existing session
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    res.json({ message: 'Password has been reset successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  getRegistrationStatus,
  login,
  getMe,
  updateTheme,
  changePassword,
  deleteAccount,
  forgotPassword,
  resetPassword,
};
