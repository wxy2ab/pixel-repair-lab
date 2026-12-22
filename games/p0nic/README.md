# P0NIC station integration

The game is based on P0NIC v1.4.0, commit `d610234784b5aad3053ed026eb68746f2fbe4454` (MIT, W-Mai). Apply `station-locale.patch` to that exact source revision. It exposes a host locale setter and read-only diagnostic state; it updates the live game model and preserves the current run. The host may override the original in-game language selector while embedded.

To rebuild, install the Rust wasm32-unknown-unknown target and wasm-bindgen-cli 0.2.130, then from the patched upstream checkout run:

```sh
CARGO_PROFILE_RELEASE_STRIP=none cargo build --locked --release --lib --target wasm32-unknown-unknown --no-default-features
wasm-bindgen --target web --out-dir web-dist target/wasm32-unknown-unknown/release/p0nic.wasm
```

Copy `web-dist/p0nic.js` and `web-dist/p0nic_bg.wasm` to `public/open-games/p0nic/`. The project-maintained HTML there is adapted for embedding and must not be replaced by upstream's PWA page. Change its `BUILD_VER` when updating the pair. Notices and the dependency inventory are in `public/licenses/p0nic/`.
