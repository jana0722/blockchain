/**
 * ethers-assignment.js
 *
 * Ethers.js Assignment — SimpleStorage (modified)
 * ─────────────────────────────────────────────────
 * Contract additions over the original:
 *   • string  public label
 *   • uint256 public counter
 *   • increment()   — increments counter, emits CounterIncremented
 *   • setLabel(str) — updates label,   emits LabelChanged
 *   • getAll()      — reads all state in one call
 *
 * Prerequisites:
 *   npm install ethers           (v6)
 *   Ganache running on 127.0.0.1:8545
 *   truffle compile  → build/contracts/SimpleStorage.json
 *
 * Run:
 *   node ethers-assignment.js
 *
 * Bonus (Sepolia):
 *   RPC_URL=https://sepolia.infura.io/v3/<KEY> \
 *   PRIVATE_KEY=0x<your-metamask-private-key>  \
 *   node ethers-assignment.js
 */

const fs   = require("fs");
const path = require("path");
const { ethers } = require("ethers");

// ── Configuration ─────────────────────────────────────────────────────────────
const RPC_URL      = process.env.RPC_URL     || "http://127.0.0.1:8545";
const PRIVATE_KEY  = process.env.PRIVATE_KEY || null;   // only needed for Sepolia
// جديد
const ARTIFACT_PATH = path.join(
  __dirname, "..", "build", "contracts", "SimpleStorage.json"
);

// ── Helpers ───────────────────────────────────────────────────────────────────
function loadArtifact() {
  if (!fs.existsSync(ARTIFACT_PATH)) {
    throw new Error(
      `Missing ${ARTIFACT_PATH}.\nRun: truffle compile`
    );
  }
  return JSON.parse(fs.readFileSync(ARTIFACT_PATH, "utf8"));
}

function separator(title) {
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  ${title}`);
  console.log("═".repeat(60));
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {

  // ══════════════════════════════════════════════════════════════
  // SECTION 1 — Provider & Signer
  // ══════════════════════════════════════════════════════════════
  separator("1. CONNECTION — Provider & Signer");

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const network  = await provider.getNetwork();
  const block    = await provider.getBlockNumber();

  console.log("RPC URL   :", RPC_URL);
  console.log("Chain ID  :", network.chainId.toString());
  console.log("Block #   :", block);

  let signer;
  if (PRIVATE_KEY) {
    // ── Sepolia / MetaMask account via private key ──────────────
    signer = new ethers.Wallet(PRIVATE_KEY, provider);
    console.log("Mode      : Sepolia (MetaMask wallet)");
  } else {
    // ── Ganache — use first unlocked account ────────────────────
    const accounts = await provider.send("eth_accounts", []);
    if (!accounts.length) {
      throw new Error("No accounts from eth_accounts. Start Ganache.");
    }
    signer = await provider.getSigner(accounts[0]);
    console.log("Mode      : Ganache (unlocked account)");
  }

  const signerAddress = await signer.getAddress();
  const balance       = await provider.getBalance(signerAddress);

  console.log("Address   :", signerAddress);
  console.log("Balance   :", ethers.formatEther(balance), "ETH");

  // ══════════════════════════════════════════════════════════════
  // SECTION 2 — Load ABI & Bytecode
  // ══════════════════════════════════════════════════════════════
  separator("2. ARTIFACT — Loading ABI & Bytecode");

  const { abi, bytecode } = loadArtifact();
  console.log("ABI functions:", abi.filter(x => x.type === "function").map(x => x.name).join(", "));

  // ══════════════════════════════════════════════════════════════
  // SECTION 3 — Deploy Contract
  // ══════════════════════════════════════════════════════════════
  separator("3. DEPLOY — ContractFactory");

  const factory  = new ethers.ContractFactory(abi, bytecode, signer);
  const deployed = await factory.deploy();

  const deployTxHash = deployed.deploymentTransaction().hash;
  console.log("Deploy tx hash :", deployTxHash);

  await deployed.waitForDeployment();
  const contractAddress = await deployed.getAddress();
  console.log("Deployed at    :", contractAddress);

  // ══════════════════════════════════════════════════════════════
  // SECTION 4 — Read Initial State (view calls, no gas)
  // ══════════════════════════════════════════════════════════════
  separator("4. READ — view / pure calls (no gas)");

  const contract = new ethers.Contract(contractAddress, abi, signer);

  const initialValue   = await contract.get();
  const initialCounter = await contract.counter();
  const initialLabel   = await contract.label();
  const initialSender  = await contract.lastSender();

  console.log("get()       :", initialValue.toString());
  console.log("counter     :", initialCounter.toString());
  console.log("label       :", initialLabel);
  console.log("lastSender  :", initialSender);

  // getAll() helper
  const all = await contract.getAll();
  console.log("\ngetAll() →", {
    value:      all.value_.toString(),
    counter:    all.counter_.toString(),
    label:      all.label_,
    lastSender: all.lastSender_,
  });

  // ══════════════════════════════════════════════════════════════
  // SECTION 5 — Write: set(42)
  // ══════════════════════════════════════════════════════════════
  separator("5. WRITE — set(42)  [state-changing tx]");

  const txSet = await contract.set(42n);
  console.log("Sent set(42)  tx hash :", txSet.hash);

  const receiptSet = await txSet.wait();
  console.log("Mined in block :", receiptSet.blockNumber);
  console.log("Gas used       :", receiptSet.gasUsed.toString());
  console.log("get() after tx :", (await contract.get()).toString());

  // ══════════════════════════════════════════════════════════════
  // SECTION 6 — increment() — new function
  // ══════════════════════════════════════════════════════════════
  separator("6. WRITE — increment()  [new function]");

  const txInc1 = await contract.increment();
  console.log("increment() #1 tx hash:", txInc1.hash);
  await txInc1.wait();
  console.log("counter after #1 :", (await contract.counter()).toString());

  const txInc2 = await contract.increment();
  console.log("increment() #2 tx hash:", txInc2.hash);
  const receiptInc2 = await txInc2.wait();
  console.log("counter after #2 :", (await contract.counter()).toString());
  console.log("gas used (inc#2) :", receiptInc2.gasUsed.toString());

  // ══════════════════════════════════════════════════════════════
  // SECTION 7 — setLabel() — new function
  // ══════════════════════════════════════════════════════════════
  separator("7. WRITE — setLabel()  [new string function]");

  const txLabel = await contract.setLabel("Hello from Ethers.js!");
  console.log("setLabel() tx hash :", txLabel.hash);
  const receiptLabel = await txLabel.wait();
  console.log("Mined in block     :", receiptLabel.blockNumber);
  console.log("label after tx     :", await contract.label());

  // ══════════════════════════════════════════════════════════════
  // SECTION 8 — Events & Logs
  // ══════════════════════════════════════════════════════════════
  separator("8. EVENTS & LOGS — Parsing receipts");

  const iface = contract.interface;

  // Parse ALL receipts collected so far
  const allReceipts = [receiptSet, receiptInc2, receiptLabel];
  for (const receipt of allReceipts) {
    console.log(`\n── Block ${receipt.blockNumber}  tx ${receipt.hash.slice(0, 18)}…`);
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (!parsed) continue;
        switch (parsed.name) {
          case "ValueChanged":
            console.log("  ✔ ValueChanged →", {
              by:       parsed.args.by,
              oldValue: parsed.args.oldValue.toString(),
              newValue: parsed.args.newValue.toString(),
            });
            break;
          case "CounterIncremented":
            console.log("  ✔ CounterIncremented →", {
              by:         parsed.args.by,
              newCounter: parsed.args.newCounter.toString(),
            });
            break;
          case "LabelChanged":
            console.log("  ✔ LabelChanged →", {
              by:       parsed.args.by,
              newLabel: parsed.args.newLabel,
            });
            break;
        }
      } catch { /* not our event */ }
    }
  }

  // ── Query historical logs via filter ─────────────────────────
  separator("8b. EVENTS — Historical log query via filter");

  const filterValueChanged = contract.filters.ValueChanged();
  const logsVC = await contract.queryFilter(filterValueChanged, 0, "latest");
  console.log(`ValueChanged events found: ${logsVC.length}`);
  logsVC.forEach(e =>
    console.log("  by:", e.args.by, "| old:", e.args.oldValue.toString(), "→ new:", e.args.newValue.toString())
  );

  const filterCounter = contract.filters.CounterIncremented();
  const logsCI = await contract.queryFilter(filterCounter, 0, "latest");
  console.log(`\nCounterIncremented events found: ${logsCI.length}`);
  logsCI.forEach(e =>
    console.log("  by:", e.args.by, "| counter:", e.args.newCounter.toString())
  );

  const filterLabel = contract.filters.LabelChanged();
  const logsL = await contract.queryFilter(filterLabel, 0, "latest");
  console.log(`\nLabelChanged events found: ${logsL.length}`);
  logsL.forEach(e =>
    console.log("  by:", e.args.by, "| label:", e.args.newLabel)
  );

  // ══════════════════════════════════════════════════════════════
  // SECTION 9 — Transaction Details
  // ══════════════════════════════════════════════════════════════
  separator("9. TRANSACTIONS — Fetching tx & receipt details");

  const txDetails = await provider.getTransaction(txSet.hash);
  const rcDetails = await provider.getTransactionReceipt(txSet.hash);

  console.log("Transaction (set):");
  console.log("  hash        :", txDetails.hash);
  console.log("  from        :", txDetails.from);
  console.log("  to          :", txDetails.to);
  console.log("  value (wei) :", txDetails.value.toString());
  console.log("  nonce       :", txDetails.nonce);
  console.log("  gasLimit    :", txDetails.gasLimit.toString());

  console.log("\nReceipt:");
  console.log("  status      :", rcDetails.status === 1 ? "✔ success" : "✘ reverted");
  console.log("  blockNumber :", rcDetails.blockNumber);
  console.log("  gasUsed     :", rcDetails.gasUsed.toString());
  console.log("  logs count  :", rcDetails.logs.length);

  // ══════════════════════════════════════════════════════════════
  // SECTION 10 — Final state summary
  // ══════════════════════════════════════════════════════════════
  separator("10. FINAL STATE — getAll()");

  const final = await contract.getAll();
  console.log({
    storedValue: final.value_.toString(),
    counter:     final.counter_.toString(),
    label:       final.label_,
    lastSender:  final.lastSender_,
  });

  console.log("\n✅  Assignment complete!\n");
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
