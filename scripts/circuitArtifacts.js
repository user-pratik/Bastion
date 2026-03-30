const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.join(__dirname, "..");
const BUILD_DIR = path.join(ROOT_DIR, "build");
const BUILD_WASM_DIR = path.join(BUILD_DIR, "whistleblower_js");
const BUILD_WASM_PATH = path.join(BUILD_WASM_DIR, "whistleblower.wasm");
const BUILD_ZKEY_PATH = path.join(BUILD_DIR, "circuit_final.zkey");
const BUILD_VKEY_PATH = path.join(BUILD_DIR, "verification_key.json");

const PUBLIC_DIR = path.join(ROOT_DIR, "web", "client", "public");
const PUBLIC_WASM_PATH = path.join(PUBLIC_DIR, "whistleblower.wasm");
const PUBLIC_ZKEY_PATH = path.join(PUBLIC_DIR, "circuit_final.zkey");
const SERVER_VKEY_PATH = path.join(ROOT_DIR, "web", "server", "verification_key.json");

function ensureDir(dirPath) {
    fs.mkdirSync(dirPath, { recursive: true });
}

function copyIfMissing(sourcePath, destinationPath) {
    if (!fs.existsSync(sourcePath) || fs.existsSync(destinationPath)) {
        return false;
    }

    ensureDir(path.dirname(destinationPath));
    fs.copyFileSync(sourcePath, destinationPath);
    return true;
}

function resolveCircuitArtifacts() {
    const restored = [];

    if (copyIfMissing(PUBLIC_WASM_PATH, BUILD_WASM_PATH)) {
        restored.push(BUILD_WASM_PATH);
    }
    if (copyIfMissing(PUBLIC_ZKEY_PATH, BUILD_ZKEY_PATH)) {
        restored.push(BUILD_ZKEY_PATH);
    }
    if (copyIfMissing(SERVER_VKEY_PATH, BUILD_VKEY_PATH)) {
        restored.push(BUILD_VKEY_PATH);
    }

    return {
        wasmPath: fs.existsSync(BUILD_WASM_PATH) ? BUILD_WASM_PATH : PUBLIC_WASM_PATH,
        zkeyPath: fs.existsSync(BUILD_ZKEY_PATH) ? BUILD_ZKEY_PATH : PUBLIC_ZKEY_PATH,
        verificationKeyPath: fs.existsSync(BUILD_VKEY_PATH) ? BUILD_VKEY_PATH : SERVER_VKEY_PATH,
        restored
    };
}

module.exports = {
    BUILD_WASM_PATH,
    BUILD_ZKEY_PATH,
    BUILD_VKEY_PATH,
    resolveCircuitArtifacts
};
