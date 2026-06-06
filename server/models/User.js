const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  /**
   * Some existing databases use `firebaseUid` as the unique identifier.
   * Keep both fields for backward compatibility.
   */
  firebaseUid: { type: String, required: true, unique: true, index: true },
  uid: { type: String, index: true },
  name: { type: String, required: true },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    sparse: true,
    unique: true,
    index: true,
  },
  phone: {
    type: String,
    trim: true,
    sparse: true,
    unique: true,
    index: true,
  },
  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },
  createdAt: { type: Date, default: Date.now },
});

userSchema.pre("validate", function syncUidFields(next) {
  if (this.firebaseUid && !this.uid) this.uid = this.firebaseUid;
  if (this.uid && !this.firebaseUid) this.firebaseUid = this.uid;
  next();
});

module.exports = mongoose.model("User", userSchema);
