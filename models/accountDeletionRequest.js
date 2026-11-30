
const { Schema, model } = require("mongoose");

const accountDeletionRequestSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        fullName: {
            type: String,
            required: true,
            trim: true,
        },

        mobileNumber: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            trim: true,
            lowercase: true,
            default: null,
        },



        // =========================================
        // DELETION REASON
        // =========================================

        reason: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            required: true,
            trim: true,
        },

        // =========================================
        // USER CONFIRMATION
        // =========================================

        isConfirmed: {
            type: Boolean,
            required: true,
            validate: {
                validator: (value) => value === true,
                message: "User confirmation is required",
            },
        },

        // =========================================
        // REQUEST MANAGEMENT
        // =========================================

        status: {
            type: String,
            enum: [
                "pending",
                "processing",
                "cancelled",
                "completed",
                "rejected",
            ],
            default: "pending",
        },

        adminRemarks: {
            type: String,
            default: null,
            trim: true,
        },

        cancelledAt: {
            type: Date,
            default: null,
        },

        completedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// =========================================
// INDEXES
// =========================================

accountDeletionRequestSchema.index({
    userId: 1,
    status: 1,
});

const AccountDeletionRequest = model(
    "AccountDeletionRequest",
    accountDeletionRequestSchema
);

module.exports = AccountDeletionRequest;
