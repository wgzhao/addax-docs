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
