const mongoose = require("mongoose");
const AccountDeletionRequest = require("../models/accountDeletionRequest");
const User = require("../models/User");
const asyncHandler = require("express-async-handler");

exports.createAccountDeletionRequest = asyncHandler(async (req, res) => {

    const {
        fullName,
        mobileNumber,
        email,
        reason,
        description,
        isConfirmed,
    } = req.body;

    // =========================================
    // VALIDATE REQUIRED FIELDS
    // =========================================

    if (
        !fullName ||
        !mobileNumber ||
        !reason ||
        !description
    ) {
        return res.status(400).json({
            success: false,
            message: "Please provide all required fields.",
        });
    }

    if (isConfirmed !== true) {
        return res.status(400).json({
            success: false,
            message: "Please confirm the account deletion request.",
        });
    }

    // =========================================
    // FIND USER USING MOBILE NUMBER
    // =========================================

    // Remove +91 prefix if frontend sends country code
    const normalizedMobile = mobileNumber
        .trim()
        .replace(/^\+91/, "")
        .replace(/\s+/g, "");

    const user = await User.findOne({
        mobileNumber: normalizedMobile,
    }).select("_id name mobileNumber");

    if (!user) {
        return res.status(404).json({
            success: false,
            message: "No account found with this mobile number.",
        });
    }

    // =========================================
    // CHECK EXISTING DELETION REQUEST
    // =========================================

    const existingRequest = await AccountDeletionRequest.findOne({
        userId: user._id,
        status: {
            $in: ["pending", "processing"],
        },
    });

    if (existingRequest) {
        return res.status(409).json({
            success: false,
            message: "An account deletion request already exists.",
        });
    }

    // =========================================
    // CREATE ACCOUNT DELETION REQUEST
    // =========================================

    const deletionRequest = await AccountDeletionRequest.create({
        userId: user._id,
        fullName: fullName.trim(),
        mobileNumber: user.mobileNumber,
        email: email?.trim() || null,
        reason: reason.trim(),
        description: description.trim(),
        isConfirmed: true,
    });

    // =========================================
    // RESPONSE
    // =========================================

    return res.status(201).json({
        success: true,
        message: "Your account deletion request has been submitted successfully.",
        data: deletionRequest,
    });

});

exports.getAdminAccountDeletionRequests = asyncHandler(async (req, res) => {
    const { status, page = 1, limit = 10 } = req.query;

    const query = {};
    if (status) {
        query.status = status;
    }

    const requests = await AccountDeletionRequest.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(parseInt(limit));

    const totalRequests = await AccountDeletionRequest.countDocuments(query);

    return res.status(200).json({
        success: true,
        data: requests,
        pagination: {
            total: totalRequests,
            page: parseInt(page),
            limit: parseInt(limit),
            totalPages: Math.ceil(totalRequests / limit),
        },
    });

});


exports.updateAccountDeletionRequest = asyncHandler(async (req, res) => {

    const { requestId, action, adminRemarks } = req.body;

    // =========================================
    // VALIDATION
    // =========================================

    if (!requestId || !mongoose.Types.ObjectId.isValid(requestId)) {
        return res.status(400).json({
            success: false,
            message: "Valid account deletion request ID is required.",
        });
    }

    if (!["approve", "reject"].includes(action)) {
        return res.status(400).json({
            success: false,
            message: "Action must be either approve or reject.",
        });
    }

    if (action === "reject" && !adminRemarks?.trim()) {
        return res.status(400).json({
            success: false,
            message: "Admin remarks are required when rejecting a request.",
        });
    }

    // =========================================
    // FIND DELETION REQUEST
    // =========================================

    const deletionRequest = await AccountDeletionRequest.findById(requestId);

    if (!deletionRequest) {
        return res.status(404).json({
            success: false,
            message: "Account deletion request not found.",
        });
    }

    if (deletionRequest.status !== "pending") {
        return res.status(400).json({
            success: false,
            message: `This request is already ${deletionRequest.status}.`,
        });
    }

    // =========================================
    // REJECT REQUEST
    // =========================================

    if (action === "reject") {

        const rejectedRequest = await AccountDeletionRequest.findOneAndUpdate(
            {
                _id: requestId,
                status: "pending",
            },
            {
                $set: {
                    status: "rejected",
                    adminRemarks: adminRemarks.trim(),
                },
            },
            {
                new: true,
            }
        );

        if (!rejectedRequest) {
            return res.status(409).json({
                success: false,
                message: "Request has already been processed.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Account deletion request rejected successfully.",
            data: rejectedRequest,
        });
    }

    // =========================================
    // APPROVE REQUEST
    // =========================================

    // First mark request as processing to prevent
    // multiple admins from processing it simultaneously.

    const processingRequest = await AccountDeletionRequest.findOneAndUpdate(
        {
            _id: requestId,
            status: "pending",
        },
        {
            $set: {
                status: "processing",
            },
        },
        {
            new: true,
        }
    );

    if (!processingRequest) {
        return res.status(409).json({
            success: false,
            message: "Request has already been processed.",
        });
    }

    try {

        // =========================================
        // FIND USER
        // =========================================

        const user = await User.findById(processingRequest.userId);

        if (!user) {

            await AccountDeletionRequest.findByIdAndUpdate(
                requestId,
                {
                    $set: {
                        status: "pending",
                    },
                }
            );

            return res.status(404).json({
                success: false,
                message: "User associated with this request was not found.",
            });
        }

        // =========================================
        // DELETE USER ACCOUNT
        // =========================================

        await User.findByIdAndDelete(processingRequest.userId);

        // =========================================
        // MARK REQUEST AS COMPLETED
        // =========================================

        const completedRequest = await AccountDeletionRequest.findByIdAndUpdate(
            requestId,
            {
                $set: {
                    status: "completed",
                    completedAt: new Date(),
                    adminRemarks: adminRemarks?.trim() || null,
                },
            },
            {
                new: true,
            }
        );

        return res.status(200).json({
            success: true,
            message: "Account deleted successfully.",
            data: completedRequest,
        });

    } catch (error) {

        // Restore pending status if processing fails
        // before successful account deletion.

        const remainingUser = await User.exists({
            _id: processingRequest.userId,
        });

        if (remainingUser) {
            await AccountDeletionRequest.findByIdAndUpdate(
                requestId,
                {
                    $set: {
                        status: "pending",
                    },
                }
            );
        }

        throw error;
    }

});


