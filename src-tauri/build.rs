fn main() {
    for path in [
        "../simulation",
        "../scripts/bundle-simulation.mjs",
        "../package-lock.json",
        "../ui/invasion-engine.js",
        "../ui/invasion-config.js",
        "../ui/mcp-invasion.js",
        "../ui/room-actions.js",
    ] {
        println!("cargo:rerun-if-changed={path}");
    }
    let out = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    let status = std::process::Command::new("node")
        .arg("../scripts/bundle-simulation.mjs")
        .arg(out.join("simulation.js"))
        .status()
        .expect("Install Node and run npm ci before building");
    assert!(status.success(), "Room processor bundle failed");
    tauri_build::build()
}
