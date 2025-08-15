# 🧪 修复验证测试步骤

## 问题描述
遇到的错误包括：
1. **400错误** - Region配置错误：
   ```
   x-minio-error-code: AuthorizationHeaderMalformed
   x-minio-error-desc: "The authorization header is malformed; the region is wrong; expecting 'cn-southeast-ap-1'."
   ```
2. **NoSuchKey错误** - 在检查chunk是否存在时：
   ```
   x-minio-error-code: NoSuchKey
   x-minio-error-desc: "The specified key does not exist."
   ```

## 🔧 已修复的问题

1. **区域配置错误**: 添加了正确的region配置 `cn-southeast-ap-1`
2. **UI配置选项**: 在界面中添加了region配置字段
3. **错误处理优化**: 正确处理`NotFound`错误（chunk不存在是正常情况）
4. **服务端脚本**: 更新了服务端合并脚本的配置
5. **调试工具**: 添加了连接测试脚本 `debug-minio.js`

## ✅ 验证步骤

### 0. 运行连接测试（推荐）
首先运行调试脚本验证基础连接：
```bash
node debug-minio.js
```

应该看到所有测试通过：
- ✅ S3客户端创建成功
- ✅ 存储桶检查/创建成功
- ✅ 文件上传成功
- ✅ 正确处理不存在的文件

### 1. 检查应用启动
访问应用页面：http://localhost:3001

应该看到：
- ✅ 页面正常显示，没有蓝色背景
- ✅ 控制台没有 "process is not defined" 错误
- ✅ 界面显示完整的上传配置选项

### 2. 验证配置信息
在"MinIO连接配置"区域，确认以下设置：
- 服务器地址: `192.168.0.230`
- 端口: `59000`
- Access Key: `nLYaGutE9MfPpo6scvmK`
- Secret Key: `LEacE0lEv58A1zgDvGc0kEyUSd8u5yo9dtI36DEF`
- 存储桶: `for-test-1`
- **区域: `cn-southeast-ap-1`** ← 新增配置项

### 3. 测试上传功能
1. 选择一个小文件（1-5MB，便于快速测试）
2. 点击"开始上传"
3. 观察控制台输出

**预期结果：**
- ✅ 不再出现400错误
- ✅ 成功创建存储桶（如果不存在）
- ✅ 开始分片上传
- ✅ 显示上传进度

### 4. 检查MinIO服务器
登录MinIO控制台（http://192.168.0.230:59001）查看：
- ✅ `for-test-1` 存储桶已创建
- ✅ 可以看到上传的文件块（格式：`fileHash/chunk_000000`）
- ✅ 可以看到元数据文件（格式：`filename.metadata`）

## 🚨 如果仍有问题

### 常见问题排查

**1. 仍然400错误 - 检查MinIO配置**
```bash
# 检查MinIO服务器的region配置
docker logs minio 2>&1 | grep -i region
```

**2. CORS错误**
确保MinIO服务器正确配置了CORS：
```bash
# 使用mc客户端设置CORS
mc cors set minio/for-test-1 /path/to/cors.json
```

**3. 网络连接问题**
```bash
# 测试连通性
curl -v http://192.168.0.230:59000/
```

**4. 凭证问题**
确认Access Key和Secret Key正确：
```bash
# 使用mc客户端测试
mc alias set test http://192.168.0.230:59000 nLYaGutE9MfPpo6scvmK LEacE0lEv58A1zgDvGc0kEyUSd8u5yo9dtI36DEF
mc ls test/
```

## 📊 成功标志

上传成功后，您应该看到：

1. **控制台输出示例：**
```
S3 客户端初始化成功
存储桶 "for-test-1" 已存在
文件已分割成 2 个块，每块大小: 5 MB
开始上传块 0，大小: 5 MB
块 0 上传成功
开始上传块 1，大小: 3.2 MB
块 1 上传成功
进度: 100% (2/2)
文件块上传完成，跳过合并步骤（建议在服务端实现合并）
上传元数据已保存，文件块可通过服务端进行合并
上传完成! 用时: 12.34秒
```

2. **MinIO存储桶内容：**
```
for-test-1/
├── abc123hash/
│   ├── chunk_000000
│   └── chunk_000001
└── abc123hash_filename.txt.metadata
```

3. **服务端合并（可选）：**
```bash
# 查看待合并文件
node server-merge-example.js --batch

# 合并特定文件
node server-merge-example.js abc123hash_filename.txt.metadata
```

## 🎉 恭喜！

如果以上步骤都成功，说明：
- ✅ 浏览器兼容性问题已解决
- ✅ MinIO区域配置问题已修复
- ✅ 大文件分片上传功能正常工作
- ✅ 断点续传功能可用

您现在拥有一个完全可用的Vue 3 + MinIO大文件分片上传解决方案！
