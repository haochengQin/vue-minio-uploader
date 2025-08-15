# 🚀 Vue 3 + MinIO 大文件分片上传示例

这是一个基于 **Vue 3** 和 **MinIO** 的完整大文件分片上传解决方案，支持断点续传、实时进度显示和错误重试等高级功能。

## ✨ 功能特性

- 🔥 **大文件分片上传** - 自动将大文件分割成小块并行上传
- 🔄 **断点续传** - 支持暂停/继续，网络中断后可恢复上传
- 📊 **实时进度显示** - 详细的上传统计和可视化进度
- ⚡ **并发控制** - 可配置的并发上传数量和分片大小
- 🛡️ **错误重试** - 自动重试失败的分片上传
- 📱 **响应式设计** - 完美适配桌面和移动设备
- 🎨 **现代 UI** - 美观的用户界面和流畅的交互体验

## 🏗️ 技术栈

- **Vue 3** - 组合式 API + 响应式系统
- **AWS SDK for JavaScript v3** - S3 兼容的对象存储客户端（更好的浏览器支持）
- **CryptoJS** - 文件哈希计算，支持断点续传
- **Vite** - 现代前端构建工具

## 📦 安装和运行

### 1. 克隆项目

```bash
git clone <your-repo-url>
cd vue-s3-uploader
```

### 2. 安装依赖

```bash
npm install
```

### 3. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000 查看应用。

### 4. 构建生产版本

```bash
npm run build
```

## ⚠️ 重要变更说明

由于浏览器兼容性问题，本项目已从 MinIO JavaScript SDK 迁移到 **AWS SDK for JavaScript v3**。这个变更：

- ✅ 解决了 `process is not defined` 错误
- ✅ 提供更好的浏览器环境支持
- ✅ 保持与 MinIO S3 API 的完全兼容性
- ⚠️ 文件合并现在需要在服务端进行（提供了示例脚本）

## 🔧 MinIO 服务器配置

在使用本应用之前，需要正确配置 MinIO 服务器。详细配置说明请参考 [MINIO_SETUP.md](./MINIO_SETUP.md)。

### 快速启动 MinIO（Docker）

```bash
# 启动 MinIO 服务
docker run -d \
  --name minio \
  -p 9000:9000 \
  -p 9001:9001 \
  -e "MINIO_ROOT_USER=minioadmin" \
  -e "MINIO_ROOT_PASSWORD=minioadmin" \
  -e "MINIO_API_CORS_ALLOW_ORIGIN=*" \
  -v ~/minio/data:/data \
  minio/minio server /data --console-address ":9001"
```

### 创建存储桶

```bash
# 安装 MinIO 客户端
wget https://dl.min.io/client/mc/release/linux-amd64/mc
chmod +x mc

# 配置连接
./mc alias set local http://localhost:9000 minioadmin minioadmin

# 创建存储桶
./mc mb local/uploads

# 设置公开访问（可选）
./mc anonymous set public local/uploads
```

## 🎯 使用说明

### 1. 配置连接信息

在应用界面中填写正确的 MinIO 连接信息：

- **服务器地址**: localhost（或您的 MinIO 服务器地址）
- **端口**: 9000
- **Access Key**: minioadmin（或您的访问密钥）
- **Secret Key**: minioadmin（或您的密钥）
- **存储桶**: uploads（或您的存储桶名称）

### 2. 调整上传参数

根据您的网络环境调整：

- **分片大小**: 1MB - 20MB（推荐 5-10MB）
- **并发数**: 1-10（推荐 3-5）

### 3. 选择文件

- 点击上传区域选择文件
- 或者直接拖拽文件到上传区域

### 4. 开始上传

- 点击"开始上传"按钮
- 可随时暂停和继续上传
- 支持页面刷新后恢复上传

### 5. 服务端文件合并

前端上传完成后，文件会以分片形式存储在 MinIO 中，需要通过服务端脚本进行合并：

```bash
# 安装服务端依赖（如果是第一次使用）
npm install minio

# 合并单个文件
node server-merge-example.js <metadata-file-name>

# 批量合并所有待处理文件
node server-merge-example.js --batch
```

合并后的文件将保存在 `merged/` 目录下。

## 🏗️ 项目结构

```
vue-s3-uploader/
├── src/
│   ├── components/
│   │   ├── FileUploader.vue      # 主上传组件
│   │   └── UploadProgress.vue    # 进度显示组件
│   ├── composables/
│   │   └── useMinioUploader.js   # 上传逻辑 Composable
│   ├── App.vue                   # 主应用组件
│   ├── main.js                   # 应用入口
│   └── style.css                 # 全局样式
├── MINIO_SETUP.md               # MinIO 配置指南
├── README.md                    # 项目说明
├── package.json                 # 依赖配置
├── vite.config.js              # Vite 配置
├── index.html                  # HTML 模板
├── install.sh                  # 一键安装脚本
└── server-merge-example.js     # 服务端文件合并脚本示例
```

## 🧠 核心实现原理

### 1. 文件分片算法

```javascript
function createFileChunks(file) {
  const chunks = []
  const chunkSize = uploadConfig.chunkSize
  const totalChunks = Math.ceil(file.size / chunkSize)

  for (let i = 0; i < totalChunks; i++) {
    const start = i * chunkSize
    const end = Math.min(start + chunkSize, file.size)
    
    chunks.push({
      index: i,
      start,
      end,
      size: end - start,
      blob: file.slice(start, end)
    })
  }
  
  return chunks
}
```

### 2. 断点续传机制

```javascript
// 生成文件唯一标识
function generateFileHash(file) {
  const fileInfo = `${file.name}-${file.size}-${file.lastModified}`
  return CryptoJS.MD5(fileInfo).toString()
}

// 保存上传进度
function saveResumeData(fileHash, data) {
  localStorage.setItem(`upload_${fileHash}`, JSON.stringify(data))
}

// 恢复上传进度
function loadResumeData(fileHash) {
  const saved = localStorage.getItem(`upload_${fileHash}`)
  return saved ? JSON.parse(saved) : null
}
```

### 3. 并发控制

```javascript
// 并发上传管理
async function uploadChunksWithConcurrency(chunks, fileHash, objectName) {
  const workers = []
  
  for (let i = 0; i < uploadConfig.maxConcurrent; i++) {
    workers.push(uploadWorker(chunks, fileHash, objectName))
  }
  
  await Promise.all(workers)
}
```

### 4. 文件合并

```javascript
// 使用 MinIO 的 composeObject 合并分片
async function mergeChunks(fileHash, objectName, totalChunks) {
  const chunkSources = []
  
  for (let i = 0; i < totalChunks; i++) {
    chunkSources.push({
      Bucket: config.bucket,
      Key: `${fileHash}/chunk_${i.toString().padStart(6, '0')}`
    })
  }
  
  await minioClient.composeObject(
    config.bucket,
    objectName,
    chunkSources
  )
}
```

## 🔒 安全注意事项

⚠️ **重要提醒：**

本示例将 MinIO 凭证直接保存在前端，这种做法**仅适用于开发和测试环境**。

### 生产环境安全建议：

1. **使用临时凭证**: 通过后端 API 获取 STS 临时凭证
2. **实现预签名 URL**: 后端生成预签名上传 URL
3. **添加身份验证**: 用户登录验证
4. **设置上传限制**: 文件类型、大小、数量限制

### 示例：安全的生产实现

```javascript
// 后端：生成临时凭证
app.post('/api/upload-credentials', authenticate, async (req, res) => {
  const stsCredentials = await minioClient.presignedPostPolicy({
    bucket: 'uploads',
    expires: 3600, // 1小时过期
    conditions: [
      ['content-length-range', 1, 100 * 1024 * 1024] // 限制文件大小
    ]
  })
  
  res.json(stsCredentials)
})

// 前端：使用临时凭证
const credentials = await fetch('/api/upload-credentials')
  .then(r => r.json())
```

## 🐛 故障排除

### 常见问题及解决方案

1. **CORS 错误**
   - 确保 MinIO 服务器正确配置了 CORS 策略
   - 参考 [MINIO_SETUP.md](./MINIO_SETUP.md) 中的 CORS 配置

2. **连接失败**
   - 检查 MinIO 服务是否正常运行
   - 确认端口和地址配置正确

3. **上传失败**
   - 检查存储桶权限配置
   - 确认访问密钥有效

4. **分片合并失败**
   - 确保所有分片都上传成功
   - 检查 MinIO 服务器日志

### 调试技巧

1. **开启浏览器开发者工具**查看网络请求
2. **查看 MinIO 服务器日志**了解服务端错误
3. **使用 MinIO 客户端工具**验证服务器配置

## 🔄 版本更新

### v1.0.0 (当前版本)

- ✅ 基础分片上传功能
- ✅ 断点续传支持
- ✅ 实时进度显示
- ✅ 错误重试机制
- ✅ 响应式用户界面
- ✅ 详细的配置选项

### 未来计划

- 🔲 多文件同时上传
- 🔲 上传队列管理
- 🔲 文件预览功能
- 🔲 上传历史记录
- 🔲 更多存储后端支持

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本项目
2. 创建特性分支: `git checkout -b feature/amazing-feature`
3. 提交更改: `git commit -m 'Add amazing feature'`
4. 推送分支: `git push origin feature/amazing-feature`
5. 提交 Pull Request

## 📄 许可证

本项目采用 MIT 许可证。详情请参阅 [LICENSE](./LICENSE) 文件。

## 🙏 致谢

- [Vue.js](https://vuejs.org/) - 渐进式 JavaScript 框架
- [MinIO](https://min.io/) - 高性能对象存储
- [Vite](https://vitejs.dev/) - 下一代前端构建工具
- [CryptoJS](https://cryptojs.gitbook.io/) - JavaScript 加密库

## 📞 技术支持

如有问题或建议，请通过以下方式联系：

- 📧 Email: your-email@example.com
- 🐛 Issues: [GitHub Issues](https://github.com/your-username/vue-s3-uploader/issues)
- 💬 讨论: [GitHub Discussions](https://github.com/your-username/vue-s3-uploader/discussions)

---

**⭐ 如果这个项目对您有帮助，请给个 Star！**
