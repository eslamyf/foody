const logger = require('./logger');

/**
 * Send SMS Notification (OTP)
 * @param {string} phone - Target phone number
 * @param {string} message - Message text
 */
const sendSMS = async (phone, message) => {
  // In production, integrate Twilio/Cequens/VictoryLink here
  logger.info(`[SMS Notification] To: ${phone} | Content: ${message}`);
  return true;
};

/**
 * Send Email Notification
 * @param {object} options - { email, subject, message, html }
 */
const sendEmail = async (options) => {
  // In production, integrate Nodemailer/SendGrid/AWS SES here
  logger.info(`[Email Notification] To: ${options.email} | Subject: ${options.subject} | Content: ${options.message}`);
  return true;
};

module.exports = {
  sendSMS,
  sendEmail
};
