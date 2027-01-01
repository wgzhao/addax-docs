# 密码加密

为了避免在作业配置文件中明文存放数据库或对象存储密码，Addax 原生内置了 `${enc:...}` 密文格式，并**完全兼容 Java 6.x 版本生成的 `${enc:...}` 密文**，已有生产作业文件无需重新加密即可直接运行。

## 加密算法

- 密钥派生：`PBKDF2-HMAC-SHA512`
- 对称加密：`AES-128-GCM`
- 编码格式：Base64 封装于 `${enc:<ciphertext>}`

## 1. 生成密文

使用内置 `--encrypt` 参数直接加密明文：

```bash
addax --encrypt 'P@ssw0rd123'
```

输出示例：

```text
${enc:xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx}
```

::: tip 避免明文进入 Shell 历史
在生产终端中，建议在命令前加一个空格（配合 `HISTCONTROL=ignorespace`）或通过环境变量传入，避免明文密码残留在 `~/.bash_history`。
:::

## 2. 在作业配置中使用

将生成的 `${enc:...}` 直接填入任意插件的密码或密钥字段（如 `password`、`secretAccessKey`、`token` 等）：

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

## 3. 日志自动脱敏

Addax 在启动阶段打印解析后的作业配置时，会自动识别并遮蔽敏感字段（`password`、`passwd`、`secret`、`token`、`accessKey`、`secretAccessKey`、`privateKey` 等），控制台与 `log/` 落盘日志中均输出 `******`，不会泄露任何解密后的明文凭据。

## 4. `addax-server` 数据源凭据落库加密（`enc:v2:`）

除了单机作业 JSON 中的 `${enc:...}` 外，控制面 `addax-server` 还支持通过环境变量 `ADDAX_SECRET_KEY`（或启动参数 `--secret-key`）使用 `AES-256-GCM`（`enc:v2:` 格式，对齐 Java `addax-admin`）透明加密数据库中存储的 `datasources.config_json` 与告警通道密钥：

- **不配置 `ADDAX_SECRET_KEY`**：保持 passthrough 模式，不加密，零配置开箱即用。
- **配置 `ADDAX_SECRET_KEY`**：写入时自动加密敏感字段，读取时在存储层透明解密（API 返回保持 `******` 脱敏）；支持通过 `ADDAX_SECRET_KEY_PREVIOUS`（或 `--previous-secret-key`）进行双密钥平滑轮换。
- **状态检查**：管理员可调用 `GET /api/v1/system/encryption-status` 查看是否启用加密、密钥指纹、加密/明文数据源数量与 `decryptErrorCount`。
- **升级存量明文 / 轮换密钥**：

```bash
export ADDAX_SECRET_KEY="<new-secret-key>"
export ADDAX_SECRET_KEY_PREVIOUS="<old-secret-key>" # 轮换时提供旧密钥
addax-server rotate-secrets --dsn ./data/addax-server.db
```

::: warning 注意
一旦数据库写入了 `enc:v2:` 密文，删除或配错 `ADDAX_SECRET_KEY` 会导致读取数据源显式报错（Fail-Fast），请妥善备份密钥。详情亦可参考 [迁移指南](./migration.md#8-addax-server-数据源凭据落库加密addax_secret_key)。
:::
