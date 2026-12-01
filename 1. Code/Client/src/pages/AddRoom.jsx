
import { useState } from "react";
import API from "../api/axios";
import "./AddRoom.css";

const AddRoom = ({ onRoomAdded }) => {
  const [formData, setFormData] = useState({
    title: "",
    type: "Double",
    option: "Standard",
    description: "",
    price: "",
    maxPeople: "2",
    roomNumbers: "",
  });

  const [images, setImages] = useState([]);
  const [captions, setCaptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleImages = (e) => {
    const files = Array.from(e.target.files);

    if (files.length > 10) {
      setError("You can upload a maximum of 10 images.");
      e.target.value = "";
      return;
    }

    const invalidFile = files.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
    );

    if (invalidFile) {
      setError("Only JPG, PNG, WEBP images up to 5MB are allowed.");
      e.target.value = "";
      return;
    }

    setError("");
    setImages(files);
    setCaptions(files.map(() => ""));
  };

  const handleCaptionChange = (index, value) => {
    setCaptions((prev) =>
      prev.map((caption, i) => (i === index ? value : caption))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const token = localStorage.getItem("token");

    if (!token) {
      setError("Please login as admin first.");
      return;
    }

    const numbers = formData.roomNumbers
      .split(",")
      .map((number) => Number(number.trim()));

    if (
      !numbers.length ||
      numbers.some((number) => !Number.isInteger(number) || number <= 0) ||
      new Set(numbers).size !== numbers.length
    ) {
      setError("Enter valid, unique room numbers separated by commas.");
      return;
    }

    if (images.length === 0) {
      setError("Please upload at least one room image.");
      return;
    }

    const data = new FormData();

    data.append("title", formData.title);
    data.append("type", formData.type);
    data.append("option", formData.option);
    data.append("description", formData.description);
    data.append("price", formData.price);
    data.append("maxPeople", formData.maxPeople);
    data.append("roomNumbers", JSON.stringify(numbers));
    data.append("imageCaptions", JSON.stringify(captions));

    images.forEach((image) => {
      data.append("images", image);
    });

    try {
      setLoading(true);

      await API.post("/rooms", data, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      alert("Room added successfully!");

      setFormData({
        title: "",
        type: "Double",
        option: "Standard",
        description: "",
        price: "",
        maxPeople: "2",
        roomNumbers: "",
      });

      setImages([]);
      setCaptions([]);

      if (onRoomAdded) {
        onRoomAdded();
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Unable to add room. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-room-container">
      <div className="add-room-heading">
        <h2>Add New Room</h2>
        <p>Add room details, pricing, room numbers and images.</p>
      </div>

      <form onSubmit={handleSubmit} className="add-room-form">
        {error && <div className="alert alert-danger">{error}</div>}

        <div className="row">
          <div className="col-md-6 mb-3">
            <label>Room Category</label>
            <select
              className="form-select"
              name="type"
              value={formData.type}
              onChange={handleChange}
              required
            >
              <option value="Single">Single</option>
              <option value="Double">Double</option>
              <option value="Family Suite">Family Suite</option>
            </select>
          </div>

          <div className="col-md-6 mb-3">
            <label>Room Option</label>
            <input
              className="form-control"
              name="option"
              value={formData.option}
              onChange={handleChange}
              placeholder="Standard / Deluxe / Premium"
              required
            />
            <small className="text-muted">
              You can enter a custom option.
            </small>
          </div>

          <div className="col-md-6 mb-3">
            <label>Room Display Name</label>
            <input
              className="form-control"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Example: Deluxe Double Room"
              required
            />
          </div>

          <div className="col-md-6 mb-3">
            <label>Price Per Night (₹)</label>
            <input
              type="number"
              min="0"
              className="form-control"
              name="price"
              value={formData.price}
              onChange={handleChange}
              required
            />
          </div>

          <div className="col-md-6 mb-3">
            <label>Maximum Guests</label>
            <input
              type="number"
              min="1"
              className="form-control"
              name="maxPeople"
              value={formData.maxPeople}
              onChange={handleChange}
              required
            />
          </div>

          <div className="col-md-6 mb-3">
            <label>Room Numbers</label>
            <input
              className="form-control"
              name="roomNumbers"
              value={formData.roomNumbers}
              onChange={handleChange}
              placeholder="101, 102, 103"
              required
            />
            <small className="text-muted">
              Enter unique room numbers separated by commas.
            </small>
          </div>

          <div className="col-12 mb-3">
            <label>Room Description</label>
            <textarea
              className="form-control"
              rows="4"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe the room and its facilities..."
              required
            />
          </div>

          <div className="col-12 mb-3">
            <label>Room Images (Maximum 10)</label>
            <input
              type="file"
              className="form-control"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImages}
            />
            <small className="text-muted">
              Upload bedroom, bathroom, balcony and interior images.
              Each image must be under 5MB.
            </small>
          </div>
        </div>

        {images.length > 0 && (
          <div className="image-preview-section">
            <h5>Image Preview</h5>

            <div className="row">
              {images.map((image, index) => (
                <div className="col-md-4 mb-3" key={`${image.name}-${index}`}>
                  <div className="image-preview-card">
                    <img
                      src={URL.createObjectURL(image)}
                      alt={`Room preview ${index + 1}`}
                    />

                    <input
                      className="form-control mt-2"
                      value={captions[index] || ""}
                      onChange={(e) =>
                        handleCaptionChange(index, e.target.value)
                      }
                      placeholder="Caption (e.g. Bedroom)"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary add-room-submit"
          disabled={loading}
        >
          {loading ? "Adding Room..." : "Add Room"}
        </button>
      </form>
    </div>
  );
};

export default AddRoom;
