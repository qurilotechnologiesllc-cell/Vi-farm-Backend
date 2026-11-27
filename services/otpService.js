const axios = require("axios");
require("dotenv").config();

/**
 * Generate OTP (4-digit)
 */
exports.generateOTP = () => Math.floor(1000 + Math.random() * 9000).toString();


// 1. SEND OTP (Fast2SMS khud OTP generate aur store karega)
exports.sendOtpViaFast2Sms = async (mobile, otp, type = "LOGIN") => {
  try {
    let phone = mobile.toString().trim().replace(/^\+?91/, "");

    let messageId = process.env.FAST2SMS_LOGIN_MSG_ID;
    if (type === "SIGNUP") messageId = process.env.FAST2SMS_SIGNUP_MSG_ID;
    if (type === "FORGOT_PASSWORD") messageId = process.env.FAST2SMS_FORGOT_MSG_ID;

    const response = await axios.get("https://www.fast2sms.com/dev/bulkV2", {
      params: {
        authorization: process.env.FAST2SMS_API_KEY,
        route: "dlt",
        sender_id: process.env.FAST2SMS_SENDER_ID,
        message: messageId,
        variables_values: otp,
        flash: 0,
        numbers: phone,
      },
    });

    return response.data;
  } catch (error) {
    console.error("Send OTP Error:", error.response?.data || error.message);
    throw error;
  }
};
