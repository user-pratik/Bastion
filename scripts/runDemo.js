/**
 * runDemo.js - Full End-to-End Demo Pipeline
 *
 * Chains all scripts together to demonstrate the complete flow:
 *   1. Chunk the sample document
 *   2. Generate Company-X keypair (if not exists)
 *   3. Sign the Merkle root
 *   4. Generate the whistleblower's ZK proof
 *   5. Verify the proof
 *
 * Usage: node scripts/runDemo.js
 *
 * Authors: Abhilash Purohit, Suchet Kumbar, Pratik Anand
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { BUILD_WASM_PATH, BUILD_ZKEY_PATH, resolveCircuitArtifacts } = require("./circuitArtifacts");

const SCRIPTS_DIR = __dirname;
const ROOT_DIR = path.join(SCRIPTS_DIR, "..");

function run(description, command) {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`  ${description}`);
    console.log(`${"=".repeat(60)}\n`);

    try {
        execSync(command, {
            stdio: "inherit",
            cwd: ROOT_DIR
        });
    } catch (err) {
        console.error(`\nFailed at step: ${description}`);
        process.exit(1);
    }
}

function main() {
    console.log("=".repeat(60));
    console.log("  Privacy-Preserving Whistleblower System - Full Demo");
    console.log("  Using ZK-SNARKs (Groth16 + Poseidon + EdDSA)");
    console.log("=".repeat(60));

    const { wasmPath, zkeyPath, restored } = resolveCircuitArtifacts();
    if (restored.length > 0) {
        console.log("\nRecovered circuit artifacts into build/:");
        restored.forEach((artifactPath) => console.log(`  - ${artifactPath}`));
    }

    if (!fs.existsSync(wasmPath) || !fs.existsSync(zkeyPath)) {
        console.error("\nCircuit build artifacts not found.");
        console.error("  Please run 'npm run build:circuit' first, or add the prebuilt browser artifacts.");
        console.error(`  Missing: ${!fs.existsSync(wasmPath) ? BUILD_WASM_PATH : ""} ${!fs.existsSync(zkeyPath) ? BUILD_ZKEY_PATH : ""}`);
        process.exit(1);
    }

    run(
        "STEP 1/5: Chunking sample document & building Merkle tree",
        "node scripts/chunkFile.js sample_doc.txt"
    );

    const keyPath = path.join(ROOT_DIR, "keys", "company_x.private.json");
    if (!fs.existsSync(keyPath)) {
        run(
            "STEP 2/5: Generating Company-X EdDSA keypair",
            "node scripts/generateKeypair.js"
        );
    } else {
        console.log(`\n${"=".repeat(60)}`);
        console.log("  STEP 2/5: Company-X keypair already exists, skipping.");
        console.log(`${"=".repeat(60)}`);
    }

    run(
        "STEP 3/5: Company-X signs the document's Merkle root (EdDSA)",
        "node scripts/signRoot.js"
    );

    run(
        "STEP 4/5: Whistleblower generates ZK proof",
        "node scripts/proveWhistleblower.js"
    );

    run(
        "STEP 5/5: Public verification of the proof",
        "node scripts/verifyProof.js"
    );

    console.log(`\n${"=".repeat(60)}`);
    console.log("  DEMO COMPLETE - All steps passed.");
    console.log(`${"=".repeat(60)}\n`);
    console.log("  Summary:");
    console.log("  - The whistleblower proved the document contains the phrase");
    console.log("  - The document content was never revealed to the verifier");
    console.log("  - The whistleblower's identity was not disclosed");
    console.log("  - The proof is cryptographically unforgeable\n");
}

main();
