// Find a version of the add-on on AMO (all channels) and, when it is signed, download it.
//
//   node .github/amo-version.js <add-on id> <version> <signed xpi path>
//
// Env: AMO_JWT_ISSUER, AMO_JWT_SECRET. Prints the state (new, public, unreviewed, ...),
// and writes AMO_STATE to GITHUB_ENV when it is set.
const crypto = require("crypto");
const fs = require("fs");

/** AMO API v5 root */
const API_ROOT = "https://addons.mozilla.org/api/v5";

/**
 * Encode a buffer or a string as base64url.
 * @param {Buffer|string} data
 * @returns {string}
 */
const base64url = (data) => Buffer.from(data).toString("base64url");

/**
 * Make the AMO API auth header: a JWT signed with the API secret, valid for 60 s.
 * @returns {string}
 */
const authHeader = () => {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({
    iss: process.env.AMO_JWT_ISSUER,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + 60,
  }));
  const signature = crypto.createHmac("sha256", process.env.AMO_JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `JWT ${header}.${payload}.${signature}`;
};

/**
 * Fetch a URL with the AMO auth header.
 * @param {string} url
 * @returns {Promise<Response>}
 */
const amoFetch = async (url) => {
  const response = await fetch(url, { headers: { Authorization: authHeader() } });
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status} ${await response.text()}`);
  }
  return response;
};

/**
 * Find the version on AMO, listed or unlisted.
 * @param {string} addonId
 * @param {string} version
 * @returns {Promise<object|undefined>} the AMO version object, undefined when not uploaded
 */
const findVersion = async (addonId, version) => {
  const url = `${API_ROOT}/addons/addon/${encodeURIComponent(addonId)}/versions/?filter=all_with_unlisted&page_size=50`;
  let response;
  try {
    response = await amoFetch(url);
  } catch (error) {
    // No add-on yet: the first upload creates it
    if (error.message.includes("HTTP 404")) {
      return undefined;
    }
    throw error;
  }
  const { results } = await response.json();
  return results.find((item) => item.version === version);
};

/**
 * Print the state, and save it for the next workflow steps.
 * @param {string} state
 */
const setState = (state) => {
  console.log(state);
  if (process.env.GITHUB_ENV) {
    fs.appendFileSync(process.env.GITHUB_ENV, `AMO_STATE=${state}\n`);
  }
};

const main = async () => {
  const [addonId, version, outFile] = process.argv.slice(2);
  const found = await findVersion(addonId, version);
  if (!found) {
    setState("new");
    return;
  }
  const { status, url } = found.file;
  if (status !== "public") {
    setState(status);
    return;
  }
  const response = await amoFetch(url);
  fs.writeFileSync(outFile, Buffer.from(await response.arrayBuffer()));
  setState("public");
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
