#!/bin/bash

# Vue 3 + MinIO 大文件上传项目安装脚本

echo "🚀 开始安装 Vue 3 + MinIO 大文件上传项目..."

# 检查 Node.js 是否安装
if ! command -v node &> /dev/null; then
    echo "❌ Node.js 未安装，请先安装 Node.js (建议版本 >= 16.0.0)"
    echo "📥 下载地址: https://nodejs.org/"
    exit 1
fi

# 检查 npm 是否安装
if ! command -v npm &> /dev/null; then
    echo "❌ npm 未安装，请先安装 npm"
    exit 1
fi

echo "✅ Node.js 版本: $(node --version)"
echo "✅ npm 版本: $(npm --version)"

# 安装项目依赖
echo "📦 安装项目依赖..."
npm install

if [ $? -eq 0 ]; then
    echo "✅ 依赖安装成功！"
else
    echo "❌ 依赖安装失败，请检查网络连接或重试"
    exit 1
fi

# 提示后续步骤
echo ""
echo "🎉 安装完成！"
echo ""
echo "📖 后续步骤："
echo "1. 启动 MinIO 服务器 (参考 MINIO_SETUP.md)"
echo "2. 运行开发服务器: npm run dev"
echo "3. 打开浏览器访问: http://localhost:3000"
echo ""
echo "📚 详细文档请查看 README.md"
echo "⚙️ MinIO 配置指南请查看 MINIO_SETUP.md"
echo ""
echo "🎯 快速启动 MinIO (需要 Docker):"
echo "docker run -d --name minio -p 9000:9000 -p 9001:9001 \\"
echo "  -e \"MINIO_ROOT_USER=minioadmin\" \\"
echo "  -e \"MINIO_ROOT_PASSWORD=minioadmin\" \\"
echo "  -e \"MINIO_API_CORS_ALLOW_ORIGIN=*\" \\"
echo "  -v ~/minio/data:/data \\"
echo "  minio/minio server /data --console-address \":9001\""
echo ""
echo "Happy coding! 🚀"
