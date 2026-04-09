/**
 * @orbpro/plugin-sensor-shaders
 * OrbPro Sensor Shaders Plugin
 *
 * Accepts pre-decrypted module bytes delivered via the SDN plugin-delivery system
 * (ecies-x25519-hkdf-sha256-aes-256-gcm), or loads the raw module from dist/ directly.
 */

import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Load the raw module bytes from the package dist/ directory.
 * @param {string} filename
 * @returns {Uint8Array}
 */
function loadPackageModuleBytes(filename) {
  const modulePath = path.join(__dirname, "dist", filename);
  return readFileSync(modulePath);
}

/**
 * Load the Sensor Shaders plugin.
 *
 * @param {object} options
 * @param {Uint8Array} [options.wasmBytes]  Pre-decrypted module bytes (from ecies delivery).
 *                                           If omitted, loads from package dist/.
 * @param {Function}  [options.decryptFn]   Legacy AES-256-GCM decrypt function (protection-runtime).
 * @param {boolean}   [options.lowMemory]   Use reduced memory configuration.
 * @returns {Promise<object>} Plugin instance
 */
export async function loadSensorShaders(options = {}) {
  // Resolve module bytes: ecies-delivered > decryptFn > raw from dist
  let wasmBytes = options.wasmBytes;

  if (!wasmBytes && typeof options.decryptFn === "function") {
    // Legacy path: use protection-runtime decryptFn
    const { encryptedData } = await import("./dist/sensor-shaders-data.js").catch(() => ({}));
    if (encryptedData) {
      const result = await options.decryptFn(encryptedData);
      wasmBytes = result?.data ?? result;
    }
  }

  if (!wasmBytes) {
    // Development/direct path: load raw module from dist
    wasmBytes = loadPackageModuleBytes("sensor-shaders.mjs");
  }

  // Delegate to OrbPro's internal loader (when installed in OrbPro monorepo)
  // This import is resolved via the OrbPro workspace during development
  const loader = await import("./loader.js").catch(() => null);
  if (loader?.loadSensorShaders) {
    return loader.loadSensorShaders({ ...options, wasmBytes });
  }

  // Standalone mode: return minimal plugin interface
  throw new Error(
    "loadSensorShaders requires the OrbPro engine for full functionality. Install via the OrbPro workspace."
  );
}
