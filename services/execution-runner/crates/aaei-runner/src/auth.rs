use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::time::{SystemTime, UNIX_EPOCH};
use subtle::ConstantTimeEq;

type HmacSha256 = Hmac<Sha256>;

pub const MAX_CLOCK_SKEW_SECONDS: i64 = 30;

pub fn verify_internal_request(
    secret: &str,
    auth_header: Option<&str>,
    timestamp_header: Option<&str>,
    signature_header: Option<&str>,
    raw_body: &str,
    now_epoch_seconds: Option<i64>,
) -> Result<(), &'static str> {
    if secret.is_empty() {
        return Err("Runner shared secret is not configured");
    }

    let expected_auth = format!("Bearer {secret}");
    let provided_auth = auth_header.ok_or("Missing Authorization header")?;
    if provided_auth.as_bytes().len() != expected_auth.as_bytes().len()
        || !bool::from(provided_auth.as_bytes().ct_eq(expected_auth.as_bytes()))
    {
        return Err("Invalid bearer token");
    }

    let ts_str = timestamp_header.ok_or("Missing X-AAEI-Timestamp")?;
    let ts_sec: i64 = ts_str.parse().map_err(|_| "Invalid timestamp")?;
    let now_sec = now_epoch_seconds.unwrap_or_else(|| {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs() as i64)
            .unwrap_or(0)
    });

    if (now_sec - ts_sec).abs() > MAX_CLOCK_SKEW_SECONDS {
        return Err("Timestamp outside replay window");
    }

    let sig_hex = signature_header.ok_or("Missing X-AAEI-Signature")?;
    let sig_bytes = hex::decode(sig_hex).map_err(|_| "Malformed signature hex")?;

    let mut mac =
        HmacSha256::new_from_slice(secret.as_bytes()).map_err(|_| "Invalid HMAC key")?;
    mac.update(format!("{ts_str}.{raw_body}").as_bytes());
    let expected_bytes = mac.finalize().into_bytes();

    if sig_bytes.len() != expected_bytes.len()
        || !bool::from(sig_bytes.as_slice().ct_eq(expected_bytes.as_slice()))
    {
        return Err("Invalid HMAC signature");
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sign(secret: &str, ts: &str, body: &str) -> String {
        let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).unwrap();
        mac.update(format!("{ts}.{body}").as_bytes());
        hex::encode(mac.finalize().into_bytes())
    }

    #[test]
    fn accepts_valid_signed_request_and_rejects_replay_or_tamper() {
        let secret = "test-shared-secret-value-at-least-32-chars";
        let body = r#"{"executionId":"111"}"#;
        let ts = "1765368000";
        let sig = sign(secret, ts, body);

        assert!(verify_internal_request(
            secret,
            Some(&format!("Bearer {secret}")),
            Some(ts),
            Some(&sig),
            body,
            Some(1765368005),
        )
        .is_ok());

        assert!(verify_internal_request(
            secret,
            Some(&format!("Bearer {secret}")),
            Some(ts),
            Some(&sig),
            r#"{"executionId":"222"}"#,
            Some(1765368005),
        )
        .is_err());

        assert!(verify_internal_request(
            secret,
            Some(&format!("Bearer {secret}")),
            Some(ts),
            Some(&sig),
            body,
            Some(1765368120),
        )
        .is_err());
    }
}
