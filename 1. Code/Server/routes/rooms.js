
const express = require("express");
const mongoose = require("mongoose");

const Room = require("../models/Room");
const Booking = require("../models/Booking");

const { verifyToken, verifyAdmin } = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

// Parse room numbers safely
const parseRoomNumbers = (value) => {
  if (Array.isArray(value)) {
    return value.map(Number);
  }

  if (!value) return [];

  let parsed;

  try {
    parsed = JSON.parse(value);
  } catch {
    parsed = String(value).split(",");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Room numbers must be an array");
  }

  const numbers = parsed.map(Number);

  if (
    numbers.some(number => !Number.isInteger(number) || number <= 0)
  ) {
    throw new Error("Invalid room numbers");
  }

  if (new Set(numbers).size !== numbers.length) {
    throw new Error("Duplicate room numbers are not allowed");
  }

  return numbers;
};

// Get all rooms
router.get("/", async (req, res) => {
  try {
    const rooms = await Room.find().sort({ createdAt: -1 });

    res.status(200).json(
      rooms.map(room => {
        const data = room.toObject();

        // Backward compatibility for old single-image rooms
        if (!data.images?.length && data.image) {
          data.images = [{ url: data.image, caption: "Room" }];
        }

        return data;
      })
    );
  } catch (error) {
    res.status(500).json({
      message: "Could not fetch rooms",
      error: error.message
    });
  }
});

// Get one room
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    const room = await Room.findById(req.params.id);

    if (!room) {
      return res.status(404).json({ message: "Room not found" });
    }

    const data = room.toObject();

    if (!data.images?.length && data.image) {
      data.images = [{ url: data.image, caption: "Room" }];
    }

    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({
      message: "Could not fetch room",
      error: error.message
    });
  }
});

// Create room
router.post(
  "/",
  verifyToken,
  verifyAdmin,
  upload.fields([
    { name: "images", maxCount: 10 },
    { name: "image", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const {
        title,
        type,
        option,
        description,
        price,
        maxPeople,
        roomNumbers,
        imageCaptions
      } = req.body;

      if (
        !title || !type || !option || !description ||
        price === undefined || maxPeople === undefined
      ) {
        return res.status(400).json({
          message: "Please provide all required room details"
        });
      }

      if (!["Single", "Double", "Family Suite"].includes(type)) {
        return res.status(400).json({ message: "Invalid room type" });
      }

      const numbers = parseRoomNumbers(roomNumbers);

      if (!numbers.length) {
        return res.status(400).json({
          message: "At least one room number is required"
        });
      }

      const parsedPrice = Number(price);
      const parsedMaxPeople = Number(maxPeople);

      if (!Number.isFinite(parsedPrice) || parsedPrice < 0 ||
          !Number.isInteger(parsedMaxPeople) || parsedMaxPeople < 1) {
        return res.status(400).json({ message: "Invalid price or guest count" });
      }

      // Prevent duplicate physical room numbers in another listing
      const duplicateRoom = await Room.findOne({
        roomNumbers: { $in: numbers }
      });

      if (duplicateRoom) {
        return res.status(409).json({
          message: "One or more room numbers already exist"
        });
      }

      const files = req.files?.images || [];
      const legacyFile = req.files?.image?.[0];

      if (!files.length && !legacyFile) {
        return res.status(400).json({
          message: "Please upload at least one room image"
        });
      }

      const captions = imageCaptions
        ? JSON.parse(imageCaptions)
        : [];

      const images = files.map((file, index) => ({
        url: `/uploads/${file.filename}`,
        caption: captions[index] || "Room"
      }));

      if (legacyFile) {
        images.push({
          url: `/uploads/${legacyFile.filename}`,
          caption: "Room"
        });
      }

      const newRoom = await Room.create({
        title,
        type,
        option,
        description,
        price: parsedPrice,
        maxPeople: parsedMaxPeople,
        roomNumbers: numbers,
        images,
        image: images[0]?.url || ""
      });

      res.status(201).json({
        message: "Room created successfully",
        room: newRoom
      });
    } catch (error) {
      res.status(400).json({
        message: "Could not create room",
        error: error.message
      });
    }
  }
);

// Update room
router.put(
  "/:id",
  verifyToken,
  verifyAdmin,
  upload.fields([
    { name: "images", maxCount: 10 },
    { name: "image", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid room ID" });
      }

      const room = await Room.findById(req.params.id);

      if (!room) {
        return res.status(404).json({ message: "Room not found" });
      }

      const {
        title,
        type,
        option,
        description,
        price,
        maxPeople,
        roomNumbers,
        imageCaptions
      } = req.body;

      if (title !== undefined) room.title = title;
      if (type !== undefined) room.type = type;
      if (option !== undefined) room.option = option;
      if (description !== undefined) room.description = description;

      if (price !== undefined) room.price = Number(price);
      if (maxPeople !== undefined) room.maxPeople = Number(maxPeople);

      if (roomNumbers !== undefined) {
        const numbers = parseRoomNumbers(roomNumbers);

        const duplicateRoom = await Room.findOne({
          _id: { $ne: room._id },
          roomNumbers: { $in: numbers }
        });

        if (duplicateRoom) {
          return res.status(409).json({
            message: "One or more room numbers already exist"
          });
        }

        room.roomNumbers = numbers;
      }

      const files = req.files?.images || [];
      const legacyFile = req.files?.image?.[0];

      if (files.length || legacyFile) {
        const captions = imageCaptions
          ? JSON.parse(imageCaptions)
          : [];

        const newImages = files.map((file, index) => ({
          url: `/uploads/${file.filename}`,
          caption: captions[index] || "Room"
        }));

        if (legacyFile) {
          newImages.push({
            url: `/uploads/${legacyFile.filename}`,
            caption: "Room"
          });
        }

        // New upload replaces the gallery
        room.images = newImages;
        room.image = newImages[0]?.url || "";
      }

      await room.save();

      res.status(200).json({
        message: "Room updated successfully",
        room
      });
    } catch (error) {
      res.status(400).json({
        message: "Could not update room",
        error: error.message
      });
    }
  }
);

// Delete room
router.delete("/:id", verifyToken, verifyAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid room ID" });
    }

    const room = await Room.findById(req.params.id);

    if (!room) {
      return res.status(404).json({ message: "Room not found" });
    }

    const activeBooking = await Booking.findOne({
      roomId: room._id,
      status: "Booked"
    });

    if (activeBooking) {
      return res.status(409).json({
        message: "Cannot delete a room with active bookings"
      });
    }

    await room.deleteOne();

    res.status(200).json({ message: "Room deleted successfully" });
  } catch (error) {
    res.status(500).json({
      message: "Could not delete room",
      error: error.message
    });
  }
});

module.exports = router;
