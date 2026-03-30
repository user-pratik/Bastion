/**
 * verifyProof.js - ZK Proof Verifier
 *
 * Verifies a Groth16 proof locally using snarkjs and displays
 * all public signals in human-readable format.
 *
 * Usage: node scripts/verifyProof.js
 * Requires: build/verification_key.json, input/proof.json, input/public.json
 *
 * Authors: Abhilash Purohit, Suchet Kumbar, Pratik Anand
 */

const fs = require("fs");
const path = require("path");
const snarkjs = require("snarkjs");
const { BUILD_VKEY_PATH, resolveCircuitArtifacts } = require("./circuitArtifacts");

async function main() {
    console.log("ZK Proof Verifier\n");

    const inputDir = path.join(__dirname, "..", "input");
    const { verificationKeyPath, restored } = resolveCircuitArtifacts();
    if (restored.length > 0) {
        console.log("  Recovered prebuilt circuit artifacts into build/.");
    }

    if (!fs.existsSync(verificationKeyPath)) {
        console.error(`Verification key not found at: ${BUILD_VKEY_PATH}`);
        console.error("  Run 'npm run build:circuit' first, or add web/server/verification_key.json.");
        process.exit(1);
    }

    const vKey = JSON.parse(fs.readFileSync(verificationKeyPath));
    const proof = JSON.parse(fs.readFileSync(path.join(inputDir, "proof.json")));
    const publicSignals = JSON.parse(fs.readFileSync(path.join(inputDir, "public.json")));

    console.log("  Public Signals Analysis:");
    console.log("  ------------------------------");

    const chunkHash = publicSignals[0];
    const root = publicSignals[1];
    const phraseLength = 25;

    let phraseStr = "";
    for (let i = 2; i < 2 + phraseLength; i++) {
        phraseStr += String.fromCharCode(parseInt(publicSignals[i], 10));
    }

    console.log(`  Merkle Root:   ${root}`);
    console.log(`  Target Phrase: "${phraseStr}"`);
    console.log(`  Chunk Hash:    ${chunkHash}`);
    console.log("  ------------------------------\n");

    console.log("Verifying Groth16 proof...\n");
    const verified = await snarkjs.groth16.verify(vKey, publicSignals, proof);

    if (verified) {
        console.log("PROOF VERIFICATION: PASSED\n");
        console.log("The proof cryptographically guarantees:");
        console.log("1. The prover knows a document chunk containing the phrase");
        console.log("2. The chunk is correctly hashed via Poseidon");
        console.log("3. The chunk hash is a leaf in the Merkle tree with the given root");
        console.log("4. The prover did not reveal the document content");
    } else {
        console.log("PROOF VERIFICATION: FAILED\n");
        console.log("The proof is invalid. Possible causes:");
        console.log("- Proof was tampered with");
        console.log("- Public signals do not match the proof");
        console.log("- Wrong verification key");
    }

    return verified;
}

main()
    .then((result) => {
        process.exit(result ? 0 : 1);
    })
    .catch((err) => {
        console.error("Error:", err.message);
        process.exit(1);
    });
