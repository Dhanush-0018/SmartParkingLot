const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();
app.use(bodyParser.json());
app.use(cors());

// MongoDB connection (use local MongoDB or MongoDB Atlas)
mongoose.connect("mongodb://127.0.0.1:27017/parkinglot", { 
  useNewUrlParser: true, 
  useUnifiedTopology: true 
});

// Schema
const SlotSchema = new mongoose.Schema({
  slot1: Number,
  slot2: Number,
  slot3: Number,
  slot4: Number,
  time: { type: Date, default: Date.now }
});

const Slot = mongoose.model("Slot", SlotSchema);

// API: Receive ESP32 data
app.post("/api/data", async (req, res) => {
  const { slot1, slot2, slot3, slot4 } = req.body;
  const newData = new Slot({ slot1, slot2, slot3, slot4 });
  await newData.save();
  res.json({ message: "Data saved", data: newData });
});

// API: Fetch latest data
app.get("/api/data", async (req, res) => {
  const latest = await Slot.findOne().sort({ time: -1 });
  res.json(latest);
});

app.listen(5000, () => console.log("Server running on port 5000"));
