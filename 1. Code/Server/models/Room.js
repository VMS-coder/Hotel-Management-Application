
const mongoose = require("mongoose");

const roomImageSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true
  },
  caption: {
    type: String,
    default: "Room"
  }
});

const roomSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },

    type: {
      type: String,
      enum: ["Single", "Double", "Family Suite"],
      required: true
    },

    option: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      required: true
    },

    price: {
      type: Number,
      required: true,
      min: 0
    },

    maxPeople: {
      type: Number,
      required: true,
      min: 1
    },

    roomNumbers: {
      type: [Number],
      default: []
    },

    // New multiple-image gallery
    images: {
      type: [roomImageSchema],
      default: []
    },

    // Old field retained for existing rooms
    image: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Room", roomSchema);
