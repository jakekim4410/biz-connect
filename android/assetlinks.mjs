// Pass only public SHA-256 signing certificate fingerprints, never a keystore.
import { mkdir, writeFile } from "node:fs/promises";
const fingerprints = [...new Set(process.argv.slice(2).map(x => x.trim().toUpperCase()))];
if (!fingerprints.length || fingerprints.some(x => !/^([A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(x))) {
  throw Error("Provide colon-separated SHA-256 certificate fingerprints.");
}
const statements = [{
  relation: ["delegate_permission/common.handle_all_urls"],
  target: {
    namespace: "android_app",
    package_name: "com.bearplane.bizconnect",
    sha256_cert_fingerprints: fingerprints
  }
}];
const folder = new URL("../public/.well-known/", import.meta.url);
await mkdir(folder, {recursive:true});
await writeFile(new URL("assetlinks.json", folder), JSON.stringify(statements,null,2)+"\n",{flag:"wx"});
