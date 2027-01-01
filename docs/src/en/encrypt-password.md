# Password Encryption

Addax natively supports `${enc:...}` encrypted credentials and is **100% compatible with `${enc:...}` ciphertexts produced by Addax 6.x**, allowing existing production job files to run unchanged.

## Cipher Specification

- Key derivation: `PBKDF2-HMAC-SHA512`
- Authenticated encryption: `AES-128-GCM`
- Format: Base64 payload wrapped in `${enc:<ciphertext>}`

## 1. Encrypt a Secret

```bash
addax --encrypt 'P@ssw0rd123'
# ${enc:xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx}
```

## 2. Use in Job Configurations

Place `${enc:...}` in any credential field (`password`, `secretAccessKey`, `token`, etc.):

```json
{
  "reader": {
    "name": "mysqlreader",
    "parameter": {
      "username": "etl_user",
      "password": "${enc:xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx}",
      "connection": {
        "jdbcUrl": "jdbc:mysql://10.0.0.10:3306/ods",
        "table": ["orders"]
      }
    }
  }
}
```

## 3. Automatic Log Redaction

Before printing the resolved job configuration to stderr and `log/`, Addax automatically masks sensitive keys (`password`, `passwd`, `secret`, `token`, `accessKey`, `secretAccessKey`, `privateKey`, etc.) as `******`.

## 4. `addax-server` Datasource Credential Encryption at Rest (`enc:v2:`)

In addition to `${enc:...}` inside standalone job JSON files, `addax-server` supports optional AES-256-GCM (`enc:v2:`, compatible with Java `addax-admin`) encryption at rest for `datasources.config_json` and alert channel secrets via `ADDAX_SECRET_KEY` (or `--secret-key`):

- **Unset (`ADDAX_SECRET_KEY` empty)**: Operates in passthrough mode (no encryption), keeping zero-config local setups simple.
- **Set**: Automatically encrypts sensitive fields on write and decrypts them on read at the store boundary (API responses remain masked as `******`). Supports seamless dual-key rotation via `ADDAX_SECRET_KEY_PREVIOUS` (or `--previous-secret-key`).
- **Status endpoint**: Admins can query `GET /api/v1/system/encryption-status` for `enabled`, `activeKeyFingerprint`, `encryptedDataSources`, `plaintextDataSources`, and `decryptErrorCount`.
- **Encrypt legacy plaintext rows / rotate keys**:

```bash
export ADDAX_SECRET_KEY="<new-secret-key>"
export ADDAX_SECRET_KEY_PREVIOUS="<old-secret-key>" # required when rotating from an older key
addax-server rotate-secrets --dsn ./data/addax-server.db
```

::: warning Important
Once rows contain `enc:v2:` ciphertext, removing or mismatching `ADDAX_SECRET_KEY` causes datasource reads to fail fast. Back up your secret key safely. See also [Migration Guide](./migration.md#7-addax-server-datasource-credential-encryption-at-rest-addax_secret_key).
:::
