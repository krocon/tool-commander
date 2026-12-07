use std::collections::HashMap;
use std::io::Read;
use std::path::Path;

use sha2::{Digest, Sha256};

use crate::error::{AppError, AppResult};

/// Parses standard `SHA256SUMS.txt` files (`<64-hex>  <filename>` or `<64-hex> *<filename>`).
/// Returns a map from bare filename to lowercase SHA-256 hex digest.
pub fn parse_sha256sums(content: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let mut parts = line.splitn(2, |c: char| c.is_whitespace());
        let Some(hash_part) = parts.next() else {
            continue;
        };
        let Some(rest) = parts.next() else {
            continue;
        };
        if hash_part.len() != 64 || !hash_part.bytes().all(|b| b.is_ascii_hexdigit()) {
            continue;
        }
        let cleaned_name = rest.trim().trim_start_matches('*').trim_start_matches("./");
        if let Some(file_name) = Path::new(cleaned_name).file_name().and_then(|n| n.to_str())
            && !file_name.is_empty()
        {
            map.insert(file_name.to_string(), hash_part.to_ascii_lowercase());
        }
    }
    map
}

pub fn compute_file_sha256(path: &Path) -> AppResult<String> {
    let mut file = std::fs::File::open(path)
        .map_err(|e| AppError::internal("Datei zum Hashen konnte nicht geöffnet werden", e))?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file
            .read(&mut buf)
            .map_err(|e| AppError::internal("Lesefehler beim SHA-256-Hashing", e))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_standard_and_binary_sha256sums() {
        let digest = "a".repeat(64);
        let digest2 = "B".repeat(64);
        let input = format!(
            "# comment\n{digest}  editlicious_universal.app.tar.gz\n{digest2} *./dist/Dev.Commander_1.0.0_universal.dmg\ninvalid line\n"
        );
        let map = parse_sha256sums(&input);
        assert_eq!(map.get("editlicious_universal.app.tar.gz"), Some(&digest));
        assert_eq!(
            map.get("Dev.Commander_1.0.0_universal.dmg"),
            Some(&"b".repeat(64))
        );
        assert_eq!(map.len(), 2);
    }
}
