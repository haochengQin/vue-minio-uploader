# MinIO 服务器配置指南

本文档详细介绍如何配置 MinIO 服务器以支持 Vue 3 大文件分片上传应用。

## 📋 目录

1. [MinIO 安装与启动](#1-minio-安装与启动)
2. [基础配置](#2-基础配置)
3. [跨域配置（CORS）](#3-跨域配置cors)
4. [存储桶策略配置](#4-存储桶策略配置)
5. [安全配置建议](#5-安全配置建议)
6. [故障排除](#6-故障排除)

## 1. MinIO 安装与启动

### 1.1 Docker 方式（推荐）

```bash
# 创建数据目录
mkdir -p ~/minio/data

# 启动 MinIO 服务
docker run -d \
  --name minio \
  -p 9000:9000 \
  -p 9001:9001 \
  -e "MINIO_ROOT_USER=minioadmin" \
  -e "MINIO_ROOT_PASSWORD=minioadmin" \
  -v ~/minio/data:/data \
  minio/minio server /data --console-address ":9001"
```

### 1.2 二进制安装

**Linux/macOS:**
```bash
# 下载 MinIO
wget https://dl.min.io/server/minio/release/linux-amd64/minio
chmod +x minio

# 启动服务
export MINIO_ROOT_USER=minioadmin
export MINIO_ROOT_PASSWORD=minioadmin
./minio server ~/minio-data --console-address ":9001"
```

**Windows:**
```powershell
# 下载并运行
Invoke-WebRequest -Uri "https://dl.min.io/server/minio/release/windows-amd64/minio.exe" -OutFile "minio.exe"
$env:MINIO_ROOT_USER="minioadmin"
$env:MINIO_ROOT_PASSWORD="minioadmin"
.\minio.exe server C:\minio-data --console-address ":9001"
```

### 1.3 验证安装

访问 MinIO 控制台：
- 控制台地址：http://localhost:9001
- API 地址：http://localhost:9000
- 用户名：minioadmin
- 密码：minioadmin

## 2. 基础配置

### 2.1 创建存储桶

通过控制台创建：
1. 登录 MinIO 控制台 (http://localhost:9001)
2. 点击 "Buckets" → "Create Bucket"
3. 输入存储桶名称：`uploads`
4. 点击 "Create Bucket"

通过命令行创建：
```bash
# 安装 MinIO 客户端
wget https://dl.min.io/client/mc/release/linux-amd64/mc
chmod +x mc

# 配置连接
./mc alias set local http://localhost:9000 minioadmin minioadmin

# 创建存储桶
./mc mb local/uploads
```

### 2.2 基础访问策略

为存储桶设置公开读取权限（可选）：
```bash
# 设置存储桶为公开读取
./mc anonymous set public local/uploads
```

## 3. 跨域配置（CORS）

### 3.1 重要性说明

由于前端应用直接访问 MinIO API，必须正确配置 CORS 策略，否则浏览器会阻止请求。

### 3.2 配置方法

**方法一：通过 MinIO 客户端**

创建 CORS 配置文件 `cors.json`：
```json
{
  "CORSRules": [
    {
      "AllowedOrigins": ["*"],
      "AllowedMethods": [
        "GET",
        "PUT",
        "POST",
        "DELETE",
        "HEAD"
      ],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": [
        "ETag",
        "x-amz-meta-*"
      ]
    }
  ]
}
```

应用配置：
```bash
./mc cors set local/uploads < cors.json
```

**方法二：通过环境变量**

```bash
# 设置环境变量
export MINIO_API_CORS_ALLOW_ORIGIN="*"
export MINIO_BROWSER_REDIRECT_URL="http://localhost:9001"

# 重启 MinIO 服务
```

**方法三：通过 Docker 环境变量**

```bash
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

### 3.3 验证 CORS 配置

```bash
# 查看当前 CORS 配置
./mc cors show local/uploads

# 测试 CORS 请求
curl -X OPTIONS \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: PUT" \
  -H "Access-Control-Request-Headers: Content-Type" \
  http://localhost:9000/uploads/
```

## 4. 存储桶策略配置

### 4.1 基础策略示例

创建策略文件 `bucket-policy.json`：
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": ["*"]
      },
      "Action": [
        "s3:GetObject"
      ],
      "Resource": [
        "arn:aws:s3:::uploads/*"
      ]
    },
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": ["*"]
      },
      "Action": [
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::uploads/*"
      ]
    }
  ]
}
```

应用策略：
```bash
./mc policy set-json local/uploads < bucket-policy.json
```

### 4.2 限制上传文件大小

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {"AWS": ["*"]},
      "Action": ["s3:PutObject"],
      "Resource": ["arn:aws:s3:::uploads/*"],
      "Condition": {
        "NumericLessThanEquals": {
          "s3:content-length": 1073741824
        }
      }
    }
  ]
}
```

## 5. 安全配置建议

### 5.1 生产环境安全配置

**修改默认凭证：**
```bash
export MINIO_ROOT_USER="your-admin-user"
export MINIO_ROOT_PASSWORD="your-strong-password"
```

**启用 HTTPS：**
```bash
# 生成自签名证书（开发环境）
openssl req -new -x509 -days 365 -nodes -out cert.crt -keyout private.key

# 创建证书目录
mkdir -p ~/.minio/certs
cp cert.crt private.key ~/.minio/certs/

# 重启 MinIO（自动启用 HTTPS）
```

**网络安全：**
```bash
# 限制访问 IP
iptables -A INPUT -p tcp --dport 9000 -s 192.168.1.0/24 -j ACCEPT
iptables -A INPUT -p tcp --dport 9000 -j DROP
```

### 5.2 前端安全建议

⚠️ **重要提醒：**

本示例将 MinIO 凭证直接保存在前端代码中，这种做法**仅适用于开发和测试环境**。

**生产环境建议：**

1. **使用临时凭证：** 通过后端 API 获取 STS 临时凭证
2. **实现预签名 URL：** 后端生成预签名上传 URL
3. **添加身份验证：** 前端用户登录后才能上传
4. **设置上传限制：** 文件类型、大小、数量限制

**示例：STS 临时凭证方案**

后端 API 示例：
```javascript
// 后端：生成临时凭证
app.post('/api/upload-credentials', authenticate, async (req, res) => {
  const stsCredentials = await generateSTSCredentials(req.user.id);
  res.json(stsCredentials);
});
```

前端使用：
```javascript
// 前端：获取临时凭证
const credentials = await fetch('/api/upload-credentials').then(r => r.json());
const minioClient = new Minio.Client({
  endPoint: 'your-minio-server.com',
  accessKey: credentials.accessKey,
  secretKey: credentials.secretKey,
  sessionToken: credentials.sessionToken
});
```

## 6. 故障排除

### 6.1 常见问题

**问题：CORS 错误**
```
Access to fetch at 'http://localhost:9000' from origin 'http://localhost:3000' has been blocked by CORS policy
```

解决方案：
1. 检查 CORS 配置是否正确
2. 确认 MinIO 服务已重启
3. 清除浏览器缓存

**问题：连接被拒绝**
```
Error: connect ECONNREFUSED 127.0.0.1:9000
```

解决方案：
1. 确认 MinIO 服务正在运行
2. 检查端口是否被占用
3. 确认防火墙设置

**问题：权限被拒绝**
```
The bucket policy doesn't allow this operation
```

解决方案：
1. 检查存储桶策略配置
2. 确认访问密钥权限
3. 验证存储桶名称正确

### 6.2 调试工具

**查看 MinIO 日志：**
```bash
# Docker 方式
docker logs minio

# 系统服务方式
journalctl -u minio -f
```

**测试 API 连接：**
```bash
# 测试基础连接
curl http://localhost:9000/minio/health/live

# 测试存储桶访问
curl -X HEAD http://localhost:9000/uploads/
```

**网络诊断：**
```bash
# 检查端口状态
netstat -tlnp | grep :9000

# 测试网络连通性
telnet localhost 9000
```

### 6.3 性能优化

**调整并发限制：**
```bash
# 设置环境变量
export MINIO_API_REQUESTS_MAX=1000
export MINIO_API_REQUESTS_DEADLINE=10s
```

**优化存储性能：**
```bash
# 使用 XFS 文件系统
mkfs.xfs /dev/sdb1
mount /dev/sdb1 /mnt/minio-data

# 调整内核参数
echo 'vm.swappiness=1' >> /etc/sysctl.conf
echo 'vm.dirty_background_ratio=1' >> /etc/sysctl.conf
```

## 📞 技术支持

如果遇到问题，可以参考以下资源：

- [MinIO 官方文档](https://docs.min.io/)
- [MinIO JavaScript SDK](https://docs.min.io/docs/javascript-client-api-reference.html)
- [MinIO GitHub](https://github.com/minio/minio)
- [MinIO 社区论坛](https://forum.min.io/)

---

**注意：** 本配置指南基于 MinIO 最新版本编写，具体配置可能因版本差异而略有不同。建议查阅官方文档获取最新信息。
