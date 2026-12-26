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
