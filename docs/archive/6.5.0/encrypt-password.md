# 加密配置文件中的密码

默认情况下，作业配置文件中的密码是明文存储的，存在一定的安全隐患。从 `4.0.9` 版本起，Addax 支持在配置文件中使用加密密码，并提供了 `bin/encrypt_password.sh` 脚本来生成密文。

假定原始密码为 `123456`，执行以下命令生成密文：

```shell
$ bin/encrypt_password.sh 123456
The encrypt string is : '${enc:tFd05jnm1mSq+PEK9t/Rgg==}', you can paste it to json file.
```

其中 `tFd05jnm1mSq+PEK9t/Rgg==` 为 `123456` 对应的密文，`${enc:...}` 前后缀用于标识这是一段加密字符串。

将结果 `${enc:tFd05jnm1mSq+PEK9t/Rgg==}` 直接填入作业 JSON 的 `password` 字段即可：

```json
{
  "username": "root",
  "password": "${enc:tFd05jnm1mSq+PEK9t/Rgg==}"
}
```

::: tip
使用 [`bin/addax.sh gen`](gen) 生成作业配置时，密码会自动按相同机制加密为 `${enc:...}`，不会在输出文件中留下明文。
:::
