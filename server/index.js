const express = require("express");
const cors = require("cors");
const axios = require("axios");
const FormData = require("form-data");
require("dotenv").config();

const app = express();
app.use(cors({
  origin: "*"
}));
app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => {
  res.json({ message: "IPFS upload server running" });
});

app.post("/upload", async (req, res) => {
  try {
    const { reportText, researcher, severity } = req.body;

    if (!reportText) {
      return res.status(400).json({ error: "reportText is required" });
    }

    const payload = {
      reportText,
      researcher,
      severity,
      uploadedAt: new Date().toISOString(),
    };

    const form = new FormData();
    form.append(
      "file",
      Buffer.from(JSON.stringify(payload, null, 2)),
      "report.json"
    );

    const response = await axios.post(
      "https://api.pinata.cloud/pinning/pinFileToIPFS",
      form,
      {
        maxBodyLength: Infinity,
        headers: {
          Authorization: `Bearer ${process.env.PINATA_JWT}`,
          ...form.getHeaders(),
        },
      }
    );

    res.json({
      cid: response.data.IpfsHash,
      gatewayUrl: `https://gateway.pinata.cloud/ipfs/${response.data.IpfsHash}`,
    });
  } catch (error) {
    console.error(error.response?.data || error.message);
    res.status(500).json({
      error: "Failed to upload to IPFS",
      details: error.response?.data || error.message,
    });
  }
});

app.listen(process.env.PORT || 5000, () => {
  console.log(`Server running on port ${process.env.PORT || 5000}`);
});