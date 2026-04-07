import { useState } from "react";
import { ethers } from "ethers";
import axios from "axios";

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

const CONTRACT_ABI = [
  "function submitReport(bytes32 reportHash, string ipfsCID, uint8 severity) external",
  "function revealReport(bytes32 reportHash, string plainText) external",
  "function getReport(bytes32 reportHash) external view returns (address researcher, string ipfsCID, uint8 severity, uint256 timestamp, bool revealed, bool exists)",
  "function reputation(address user) external view returns (uint256)",
  "event ReportSubmitted(address indexed researcher, bytes32 indexed reportHash, string ipfsCID, uint8 severity, uint256 timestamp)",
  "event ReportRevealed(address indexed researcher, bytes32 indexed reportHash, uint256 reputationGained)"
];

function toHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(text) {
  const encoded = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  return "0x" + toHex(new Uint8Array(hashBuffer));
}

export default function App() {
  const [account, setAccount] = useState("");
  const [reportText, setReportText] = useState("");
  const [severity, setSeverity] = useState(2);
  const [status, setStatus] = useState("");
  const [revealText, setRevealText] = useState("");
  const [lookupHash, setLookupHash] = useState("");
  const [reportData, setReportData] = useState(null);
  const [reputation, setReputation] = useState("0");

  const connectWallet = async () => {
    if (!window.ethereum) {
      setStatus("MetaMask not found");
      return;
    }

    const provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    const signer = await provider.getSigner();
    const addr = await signer.getAddress();

    setAccount(addr);
    const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
    const rep = await contract.reputation(addr);
    setReputation(rep.toString());
    setStatus("Wallet connected");
  };

 const submitReport = async () => {
  try {
    console.log("STEP 1: Starting submit");

    if (!account) return setStatus("Connect wallet first");

    console.log("STEP 2: Sending to backend");

    const uploadRes = await axios.post(`${BACKEND_URL}/upload`, {
      reportText,
      researcher: account,
      severity: Number(severity),
    });

    console.log("STEP 3: Backend response", uploadRes.data);

    const cid = uploadRes.data.cid;

    const reportHash = await sha256Hex(reportText);
    console.log("STEP 4: Hash generated", reportHash);

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

    console.log("STEP 5: Sending transaction");

    const tx = await contract.submitReport(reportHash, cid, Number(severity));

    console.log("STEP 6: Waiting for tx");

    await tx.wait();

    console.log("STEP 7: DONE");

    setStatus(`Submitted! Hash: ${reportHash}`);
  } catch (error) {
    console.error("ERROR:", error);
    setStatus(error.message);
  }
};

  const revealReport = async () => {
    try {
      if (!account) return setStatus("Connect wallet first");
      if (!revealText.trim()) return setStatus("Enter the original report text");

      const reportHash = await sha256Hex(revealText);

      setStatus("Revealing report...");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

      const tx = await contract.revealReport(reportHash, revealText);
      await tx.wait();

      const rep = await contract.reputation(account);
      setReputation(rep.toString());
      setStatus("Reveal successful. Reputation updated.");
    } catch (error) {
      console.error(error);
      setStatus(error.reason || error.message || "Reveal failed");
    }
  };

  const fetchReport = async () => {
    try {
      if (!lookupHash.startsWith("0x") || lookupHash.length !== 66) {
        return setStatus("Enter a valid 32-byte hash");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
      const data = await contract.getReport(lookupHash);

      setReportData({
        researcher: data.researcher,
        ipfsCID: data.ipfsCID,
        severity: Number(data.severity),
        timestamp: new Date(Number(data.timestamp) * 1000).toLocaleString(),
        revealed: data.revealed,
        exists: data.exists,
      });

      setStatus("Report loaded");
    } catch (error) {
      console.error(error);
      setStatus("Report not found");
      setReportData(null);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24, fontFamily: "Arial" }}>
      <h1>Decentralized Bug Bounty Reputation Layer</h1>

      <div style={{ marginBottom: 20 }}>
        <button onClick={connectWallet}>Connect MetaMask</button>
        <p>Wallet: {account || "Not connected"}</p>
        <p>Reputation: {reputation}</p>
      </div>

      <hr />

      <h2>Submit Report</h2>
      <textarea
        rows={8}
        style={{ width: "100%" }}
        value={reportText}
        onChange={(e) => setReportText(e.target.value)}
        placeholder="Write the full vulnerability report here"
      />
      <div style={{ marginTop: 10 }}>
        <label>Severity: </label>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value={0}>Info</option>
          <option value={1}>Low</option>
          <option value={2}>Medium</option>
          <option value={3}>High</option>
          <option value={4}>Critical</option>
        </select>
      </div>
      <button onClick={submitReport} style={{ marginTop: 10 }}>
        Upload to IPFS + Submit Hash
      </button>

      <hr />

      <h2>Reveal Report</h2>
      <textarea
        rows={8}
        style={{ width: "100%" }}
        value={revealText}
        onChange={(e) => setRevealText(e.target.value)}
        placeholder="Paste the exact original report text"
      />
      <button onClick={revealReport} style={{ marginTop: 10 }}>
        Reveal and Verify
      </button>

      <hr />

      <h2>Lookup Report by Hash</h2>
      <input
        style={{ width: "100%" }}
        value={lookupHash}
        onChange={(e) => setLookupHash(e.target.value)}
        placeholder="0x..."
      />
      <button onClick={fetchReport} style={{ marginTop: 10 }}>
        Fetch Report
      </button>

      {reportData && (
        <div style={{ marginTop: 20, padding: 12, border: "1px solid #ccc" }}>
          <p><b>Researcher:</b> {reportData.researcher}</p>
          <p><b>IPFS CID:</b> {reportData.ipfsCID}</p>
          <p><b>Severity:</b> {reportData.severity}</p>
          <p><b>Timestamp:</b> {reportData.timestamp}</p>
          <p><b>Revealed:</b> {String(reportData.revealed)}</p>
        </div>
      )}

      <p style={{ marginTop: 20 }}><b>Status:</b> {status}</p>
    </div>
  );
}