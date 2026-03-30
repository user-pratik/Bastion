/**
 * proveWhistleblower.js - ZK Proof Generator (Whistleblower Side)
 *
 * This script simulates the whistleblower:
 *   1. Reads the document file locally
 *   2. Finds the chunk containing the target phrase
 *   3. Builds a Merkle inclusion proof for that chunk
 *   4. Prepares the private witness (chunk + path + optional signature)
 *   5. Generates a Groth16 ZK proof using snarkjs
 *
 * The proof and public signals are saved for verification.
 *
 * Usage: node scripts/proveWhistleblower.js [phrase]
 * Requires: input/merkle_data.json, input/signature.json, build/whistleblower_js/whistleblower.wasm, build/circuit_final.zkey
 * Output: input/proof.json, input/public.json
 *
 * Authors: Abhilash Purohit, Suchet Kumbar, Pratik Anand
 */

const fs = require("fs");
const path = require("path");
const snarkjs = require("snarkjs");
const { BUILD_WASM_PATH, BUILD_ZKEY_PATH, resolveCircuitArtifacts } = require("./circuitArtifacts");

const DEFAULT_PHRASE = "Confidential: Toxic Waste";
const CIRCUIT_DEPTH = 5;

async function main() {
    const phrase = process.argv[2] || DEFAULT_PHRASE;
    console.log("Whistleblower Proof Generator\n");
    console.log(`  Target phrase: "${phrase}" (${phrase.length} chars)`);

    const inputDir = path.join(__dirname, "..", "input");
    const merkleData = JSON.parse(fs.readFileSync(path.join(inputDir, "merkle_data.json")));
    const chunks = merkleData.chunks;
    const tree = merkleData.tree;
    const treeDepth = merkleData.treeDepth;

    console.log(`  Document: ${merkleData.totalChunks} chunks, tree depth ${treeDepth}`);

    let phraseChunkIndex = -1;
    for (let i = 0; i < chunks.length; i++) {
        const chunkStr = chunks[i].map((b) => String.fromCharCode(b)).join("");
        if (chunkStr.includes(phrase)) {
            phraseChunkIndex = i;
            break;
        }
    }

    if (phraseChunkIndex === -1) {
        console.error("Phrase not found in any chunk. Cannot generate proof.");
        console.error("  Tip: The phrase must fit entirely within a single chunk.");
        console.error(`  Chunk size: ${merkleData.chunkSize} bytes, Phrase size: ${phrase.length} bytes`);
        process.exit(1);
    }

    console.log(`  Phrase found in chunk ${phraseChunkIndex}`);

    const pathElements = [];
    const pathIndices = [];
    let currentIndex = phraseChunkIndex;

    for (let level = 0; level < treeDepth; level++) {
        const isRight = currentIndex % 2;
        const siblingIndex = isRight ? currentIndex - 1 : currentIndex + 1;

        pathElements.push(tree[level][siblingIndex] || "0");
        pathIndices.push(isRight);
        currentIndex = Math.floor(currentIndex / 2);
    }

    console.log(`  Merkle proof: ${pathElements.length} path elements`);

    while (pathElements.length < CIRCUIT_DEPTH) {
        pathElements.push("0");
        pathIndices.push(0);
    }

    const phraseAscii = [];
    for (let i = 0; i < phrase.length; i++) {
        phraseAscii.push(phrase.charCodeAt(i));
    }

    let sigData;
    try {
        sigData = JSON.parse(fs.readFileSync(path.join(inputDir, "signature.json")));
    } catch (e) {
        sigData = { Ax: "0", Ay: "0", R8x: "0", R8y: "0", S: "0" };
    }

    const circuitInput = {
        root: merkleData.merkleRoot,
        targetPhrase: phraseAscii,
        documentChunk: chunks[phraseChunkIndex],
        pathElements: pathElements.map(String),
        pathIndices: pathIndices.map(String),
        Ax: sigData.Ax,
        Ay: sigData.Ay,
        R8x: sigData.R8x,
        R8y: sigData.R8y,
        S: sigData.S
    };

    const inputPath = path.join(inputDir, "input.json");
    fs.writeFileSync(inputPath, JSON.stringify(circuitInput, null, 2));
    console.log(`\n  Circuit input saved to: ${inputPath}`);

    console.log("\nGenerating Groth16 proof...\n");

    const { wasmPath, zkeyPath, restored } = resolveCircuitArtifacts();
    if (restored.length > 0) {
        console.log("  Recovered prebuilt circuit artifacts into build/.");
    }

    if (!fs.existsSync(wasmPath)) {
        console.error(`Circuit WASM not found at: ${BUILD_WASM_PATH}`);
        console.error("  Run 'npm run build:circuit' first, or add web/client/public/whistleblower.wasm.");
        process.exit(1);
    }
    if (!fs.existsSync(zkeyPath)) {
        console.error(`Circuit zkey not found at: ${BUILD_ZKEY_PATH}`);
        console.error("  Run 'npm run build:circuit' first, or add web/client/public/circuit_final.zkey.");
        process.exit(1);
    }

    const { proof, publicSignals } = await snarkjs.groth16.fullProve(
        circuitInput,
        wasmPath,
        zkeyPath
    );

    console.log("Proof generated successfully.\n");
    console.log("  Public Signals:");
    console.log(`    [0] root: ${publicSignals[0].substring(0, 30)}...`);
    for (let i = 1; i <= phraseAscii.length && i < publicSignals.length; i++) {
        if (i <= 3 || i === phraseAscii.length) {
            const char = String.fromCharCode(parseInt(publicSignals[i], 10));
            console.log(`    [${i}] targetPhrase[${i - 1}]: ${publicSignals[i]} ('${char}')`);
        } else if (i === 4) {
            console.log("    ...");
        }
    }

    const chunkHashIdx = publicSignals.length - 1;
    console.log(`    [${chunkHashIdx}] chunkHash: ${publicSignals[chunkHashIdx].substring(0, 30)}...`);

    const proofPath = path.join(inputDir, "proof.json");
    const publicPath = path.join(inputDir, "public.json");

    fs.writeFileSync(proofPath, JSON.stringify(proof, null, 2));
    fs.writeFileSync(publicPath, JSON.stringify(publicSignals, null, 2));

    console.log(`\nProof saved to: ${proofPath}`);
    console.log(`Public signals saved to: ${publicPath}`);
    console.log("\nNothing about the document content was revealed.");
    console.log("  Only the Merkle root, target phrase, and chunk hash are public.");
}

main().catch((err) => {
    console.error("Error during proof generation:", err.message);
    if (err.message.includes("Assert Failed")) {
        console.error("\nDebugging tips:");
        console.error("  1. Check that the phrase exists in exactly one chunk");
        console.error("  2. Verify the Merkle root matches between input.json and the tree");
        console.error("  3. Check pathElements and pathIndices match the tree structure");
        console.error("  4. Run: snarkjs wtns debug build/whistleblower.r1cs input/input.json build/whistleblower.sym");
    }
    process.exit(1);
});
